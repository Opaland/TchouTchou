import { avancer, compter, dejaPoses, echantillonner, emprise, enBiais, tracer, type Catalogue, type Circuit, type Point } from './circuit'
import { placer, type Piece } from './piece'
import { AIGUILLAGE_Y_A_CONFIRMER, type Inventaire } from './pieces'
import { ouPoserLesTunnels } from './decor'

export interface Tolerance {
  distance: number
  angle: number
}

export const TOLERANCE_DEFAUT: Tolerance = { distance: 8, angle: 3 }

/**
 * Les deux bouts se rejoignent-ils ? Le jeu toléré est compris : 8 mm tout rond se referme, quel que soit le dernier
 * chiffre du calcul. La fiche, l'atelier et la réception d'un lien posent la même question, ici.
 */
export function seRejoignent(distance: number, tol: Tolerance = TOLERANCE_DEFAUT): boolean {
  return distance <= tol.distance + 1e-6
}

export interface Espace {
  largeur: number
  profondeur: number
}

export interface OptionsValidation {
  tol: Tolerance
  largeur: number
  espace?: Espace
  /** Le plan de la pièce : le circuit doit y tenir sans toucher un mur ni un meuble. */
  piece?: Piece
}

export type CodeProbleme = 'vide' | 'ouvert' | 'manque' | 'croisement' | 'trop-grand' | 'piliers' | 'hauteur' | 'pilier-gene'

export interface Probleme {
  code: CodeProbleme
  detail: string
}

/** Écart de hauteur à partir duquel une voie passe sous une autre. */
const GARDE_HAUTEUR = 50

/**
 * Les deux Y d'un croisement sont-ils bien posés ? Le chemin y passe deux fois, une dans chaque sens : le second
 * passage doit retomber sur le premier, par l'autre voie du bout large. Vrai aussi quand il n'y a pas de croisement.
 */
export function yBienPoses(c: Circuit, cat: Catalogue, tol: Tolerance = TOLERANCE_DEFAUT): boolean {
  const rangs = c.elements.flatMap((e, i) => (enBiais(e) ? [i] : []))
  if (rangs.length === 0) return true
  const deja = dejaPoses(c.elements)
  if (rangs.length !== 4 || deja.size !== 2) return false
  const { poses } = tracer(c, cat)
  return rangs.filter((i) => !deja.has(i)).every((i) => {
    const encore = rangs.find((j) => deja.has(j) && c.elements[j]!.piece === c.elements[i]!.piece)
    if (encore === undefined) return false
    const bouts = [i, encore].map((k) => [poses[k]!, avancer(poses[k]!, c.elements[k]!, cat)] as const)
    // Le premier passage du Y à un bouton finit au bout étroit, là où le second commence ; l'autre Y, l'inverse.
    const finit = c.elements[i]!.piece === 'aiguillage-y'
    const etroits = [bouts[0]![finit ? 1 : 0], bouts[1]![finit ? 0 : 1]]
    const larges = [bouts[0]![finit ? 0 : 1], bouts[1]![finit ? 1 : 0]]
    const ecart = ([a, b]: Array<{ x: number; y: number }>) => Math.hypot(a!.x - b!.x, a!.y - b!.y)
    const face = Math.abs(((((bouts[0]![0].cap - bouts[1]![0].cap) % 360) + 360) % 360) - 180)
    return seRejoignent(ecart(etroits), tol) && seRejoignent(Math.abs(ecart(larges) - AIGUILLAGE_Y_A_CONFIRMER.entraxe), tol) && face <= tol.angle
  })
}

/**
 * Vrai si deux portions de voie non voisines se chevauchent. Les points sont
 * rangés dans une grille de la largeur d'une voie : chacun n'est comparé qu'à
 * ceux des cases d'à côté, ce qui garde le calcul court pour 300 rails.
 * `mesure`, si on la donne, compte les comparaisons de points : c'est ainsi que les
 * tests vérifient ce travail, sans chronomètre.
 */
export function seCroise(c: Circuit, cat: Catalogue, largeur: number, aPlat = false, mesure?: { comparaisons: number }): boolean {
  const pts = echantillonner(c, cat, largeur * 0.6)
  const n = c.elements.length
  // Devant les Y d'un croisement, deux voies vont côte à côte, à un rail l'une de l'autre et au jeu près. Les Y
  // eux-mêmes portent deux voies qui se coupent : `yBienPoses` les juge.
  const biais = c.elements.map(enBiais)
  const croise = biais.includes(true)
  const voisin = (i: number) => biais[i] || biais[(i + 1) % n] || biais[(i + n - 1) % n]
  const permis = (i: number, j: number) => croise && voisin(i) && voisin(j)
  const seuil = (croise ? Math.min(largeur, AIGUILLAGE_Y_A_CONFIRMER.entraxe - TOLERANCE_DEFAUT.distance) : largeur) ** 2
  const grille = new Map<number, Point[]>()
  const DECALAGE = 1 << 15
  for (const a of pts) {
    const cx = Math.floor(a.x / largeur)
    const cy = Math.floor(a.y / largeur)
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cy - 1; j <= cy + 1; j++) {
        for (const b of grille.get((i + DECALAGE) * 65536 + j + DECALAGE) ?? []) {
          if (mesure) mesure.comparaisons++
          const d = Math.abs(a.element - b.element)
          if (d <= 1 || d >= n - 1 || permis(a.element, b.element)) continue
          const dx = a.x - b.x
          const dy = a.y - b.y
          if (dx * dx + dy * dy < seuil && (aPlat || Math.abs(a.z - b.z) < GARDE_HAUTEUR)) return true
        }
      }
    }
    const cle = (cx + DECALAGE) * 65536 + cy + DECALAGE
    const casier = grille.get(cle)
    if (casier) casier.push(a)
    else grille.set(cle, [a])
  }
  return false
}

/** Demi-largeur d'un pilier, plus un doigt de jeu. */
const DEMI_PILIER = 20

/** Largeur de voie des rails en bois : la même chez tous les fabricants. */
export const LARGEUR_VOIE = 40

/** Écart toléré entre l'axe de la voie du dessous et le milieu du tunnel qui l'enjambe. */
const JEU_TUNNEL = 12

/** Identifiant du tunnel qui porte le pont : la voie du dessous passe dedans. */
export const PILIER_TUNNEL = 'tunnel'

export interface Support {
  /** Rang de la jonction : l'appui tient le début de la pièce de ce rang. */
  rang: number
  x: number
  y: number
  z: number
  /** Cap de la voie portée. */
  cap: number
  /**
   * `pilier` : rien ne passe dessous. `tunnel` : une voie passe dessous, bien
   * au milieu et en travers, seul un tunnel l'enjambe. `gene` : une voie passe
   * dessous de biais ou sur le bord, aucun appui ne tient là.
   */
  genre: 'pilier' | 'tunnel' | 'gene'
  /** Cap de la voie enjambée, pour un tunnel. */
  capDessous?: number
}

/** Les appuis du pont : un sous chaque jonction en hauteur. */
export function supports(c: Circuit, cat: Catalogue, largeur: number): Support[] {
  const hauts = tracer(c, cat).poses.map((p, rang) => ({ ...p, rang })).filter((p) => p.z > 1)
  if (hauts.length === 0) return []
  const pts = echantillonner(c, cat, largeur * 0.3)
  const seuil = (largeur / 2 + DEMI_PILIER) ** 2
  return hauts.map((p) => {
    const base = { rang: p.rang, x: p.x, y: p.y, z: p.z, cap: p.cap }
    const dessous = pts.filter((q) => q.z < p.z - GARDE_HAUTEUR && (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < seuil)
    if (dessous.length === 0) return { ...base, genre: 'pilier' as const }
    const proche = dessous.reduce((m, q) => ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 < (m.x - p.x) ** 2 + (m.y - p.y) ** 2 ? q : m))
    const auMilieu = Math.hypot(proche.x - p.x, proche.y - p.y) <= JEU_TUNNEL
    const auSol = dessous.every((q) => q.z < 1)
    // Une seule voie, à peu près droite sous le tunnel, et qui croise franchement celle du dessus.
    const travers = (a: number, b: number) => Math.abs(Math.sin(((a - b) * Math.PI) / 180))
    const uneSeule = dessous.every((q) => travers(q.cap, proche.cap) < 0.5)
    // À moins de 60°, le tunnel ne laisse plus passer la voie du dessous.
    const croise = travers(proche.cap, p.cap) > 0.86
    if (auMilieu && auSol && uneSeule && croise) return { ...base, genre: 'tunnel' as const, capDessous: proche.cap }
    return { ...base, genre: 'gene' as const }
  })
}

/** Le premier appui du pont qui tomberait sur une voie sans pouvoir l'enjamber ; `null` s'il n'y en a pas. */
export function pilierGene(c: Circuit, cat: Catalogue, largeur: number): { x: number; y: number } | null {
  const gene = supports(c, cat, largeur).find((s) => s.genre === 'gene')
  return gene ? { x: gene.x, y: gene.y } : null
}

/** Vrai si un pilier du pont tomberait sur une voie qui passe en dessous. */
export function pilierSurVoie(c: Circuit, cat: Catalogue, largeur: number): boolean {
  return pilierGene(c, cat, largeur) !== null
}

/** Un appui du pont, et la pièce de la caisse qui le tient. */
export interface Appui extends Support {
  par: 'pilier' | 'tunnel'
  /** Pour un tunnel : l'axe de son passage, celui de la voie du dessous, ou en travers du pont s'il n'y en a pas. */
  axe: number
}

/**
 * Qui tient le pont, jonction par jonction : un tunnel là où une voie passe dessous, un pilier
 * ailleurs, et quand les piliers de la caisse n'y suffisent pas, un tunnel resté libre. La seule
 * répartition : la fiche, le plan, la légende, le guide et le relief la lisent tous ici.
 */
export function appuisPoses(c: Circuit, cat: Catalogue, inv: Inventaire, largeur = LARGEUR_VOIE): Appui[] {
  const tous = supports(c, cat, largeur)
  const croises = tous.filter((s) => s.genre === 'tunnel').length
  let libres = Math.max(0, (inv[PILIER_TUNNEL] ?? 0) - croises)
  let sansPilier = Math.max(0, tous.length - croises - (inv['pilier'] ?? 0))
  return tous.map((s) => {
    if (s.genre === 'tunnel') return { ...s, par: 'tunnel' as const, axe: s.capDessous ?? s.cap + 90 }
    if (libres > 0 && sansPilier > 0) {
      libres--
      sansPilier--
      return { ...s, par: 'tunnel' as const, axe: s.cap + 90 }
    }
    return { ...s, par: 'pilier' as const, axe: s.cap + 90 }
  })
}

/** Ce que le pont demande à la caisse, d'après cette répartition. */
export function appuisRequis(c: Circuit, cat: Catalogue, inv: Inventaire, largeur = LARGEUR_VOIE): Inventaire {
  const besoin: Inventaire = {}
  for (const { par } of appuisPoses(c, cat, inv, largeur)) besoin[par] = (besoin[par] ?? 0) + 1
  return besoin
}

/**
 * Les appuis du pont en toutes lettres : « 1 tunnel et 2 piliers », ou rien s'il n'y a pas de pont.
 * Avec une caisse, ceux qu'elle fournit : un tunnel libre y tient lieu de pilier.
 */
export function direAppuis(c: Circuit, cat: Catalogue, inv: Inventaire = {}, largeur = LARGEUR_VOIE): string {
  const besoin = appuisRequis(c, cat, inv, largeur)
  const dire = (n: number, nom: string) => (n > 0 ? [`${n} ${nom}${n > 1 ? 's' : ''}`] : [])
  return [...dire(besoin[PILIER_TUNNEL] ?? 0, 'tunnel'), ...dire(besoin['pilier'] ?? 0, 'pilier')].join(' et ')
}

function hauteursCorrectes(c: Circuit, cat: Catalogue): boolean {
  const { poses } = tracer(c, cat)
  const haut = cat.get('rampe')?.hauteur ?? 0
  return c.elements.every((e, i) => {
    const z = poses[i]?.z ?? 0
    const p = cat.get(e.piece)
    if (z < -1 || z > haut + 1) return false
    if (p?.genre === 'courbe') return z < 1
    if (p?.genre === 'rampe') return (e.sens ?? 1) === 1 ? z < 1 : Math.abs(z - haut) < 1
    return true
  })
}

export function manquantes(c: Circuit, cat: Catalogue, inv: Inventaire): Inventaire {
  const besoin = { ...compter(c), ...appuisRequis(c, cat, inv) }
  const manque: Inventaire = {}
  for (const [id, q] of Object.entries(besoin)) {
    const dispo = inv[id] ?? 0
    if (q > dispo) manque[id] = q - dispo
  }
  return manque
}

/**
 * Ce qu'il faut sortir de la caisse pour monter le circuit : ses rails, les appuis du pont
 * (piliers, ou tunnel à cheval sur la voie du dessous), et les tunnels restés libres quand une
 * droite peut les porter (le plan les montre alors).
 * `tunnels` : combien on en veut en tout ; un seul tant qu'on n'en demande pas davantage.
 * `aLaMain` : ceux que la famille a posés dans « Décorer » ; ils sortent de la même caisse.
 */
export function aSortir(c: Circuit, cat: Catalogue, inv: Inventaire, tunnels = 1, aLaMain = 0): Inventaire {
  const besoin: Inventaire = { ...compter(c), ...appuisRequis(c, cat, inv) }
  const abris = tunnelsPoses(c, cat, inv, tunnels, aLaMain)
  if (abris > 0) besoin[PILIER_TUNNEL] = (besoin[PILIER_TUNNEL] ?? 0) + abris
  return besoin
}

/** Les tunnels qui ne portent pas le pont et qu'on pose par-dessus une droite : jamais ceux qui servent déjà d'appui. */
export function tunnelsPoses(c: Circuit, cat: Catalogue, inv: Inventaire, tunnels = 1, aLaMain = 0): number {
  const portent = appuisRequis(c, cat, inv)[PILIER_TUNNEL] ?? 0
  const libres = Math.min(inv[PILIER_TUNNEL] ?? 0, Math.max(tunnels, portent + aLaMain)) - portent
  // Ceux posés à la main ont déjà leur droite : ils comptent même là où l'on n'en aurait pas mis de soi-même.
  return libres > 0 ? Math.max(Math.min(libres, aLaMain), ouPoserLesTunnels(c, cat, libres).length) : 0
}

export function restantes(c: Circuit, cat: Catalogue, inv: Inventaire, tunnels = 1, aLaMain = 0): Inventaire {
  const besoin = aSortir(c, cat, inv, tunnels, aLaMain)
  const reste: Inventaire = {}
  for (const [id, q] of Object.entries(inv)) {
    const r = q - (besoin[id] ?? 0)
    if (r > 0) reste[id] = r
  }
  return reste
}

export function valider(c: Circuit, cat: Catalogue, inv: Inventaire, opt: OptionsValidation): { ok: boolean; problemes: Probleme[] } {
  const problemes: Probleme[] = []
  if (c.elements.length === 0) {
    return { ok: false, problemes: [{ code: 'vide', detail: 'Le circuit ne contient aucune pièce.' }] }
  }
  const manque = manquantes(c, cat, inv)
  for (const [id, q] of Object.entries(manque)) {
    const nom = cat.get(id)?.nom ?? id
    problemes.push({ code: id === 'pilier' || id === PILIER_TUNNEL ? 'piliers' : 'manque', detail: `Il manque ${q} × ${nom}.` })
  }
  if (!hauteursCorrectes(c, cat)) {
    problemes.push({ code: 'hauteur', detail: 'Une pièce est posée à une hauteur impossible.' })
  }
  const { ecart } = tracer(c, cat)
  if (!seRejoignent(ecart.distance, opt.tol) || ecart.angle > opt.tol.angle || ecart.hauteur > 1) {
    problemes.push({ code: 'ouvert', detail: `Le circuit ne se referme pas (il reste un trou de ${Math.round(ecart.distance / 10)} cm).` })
  }
  if (opt.espace) {
    const e = emprise(c, cat, opt.largeur)
    const { largeur: L, profondeur: P } = opt.espace
    const tient = (e.largeur <= L && e.profondeur <= P) || (e.largeur <= P && e.profondeur <= L)
    if (!tient) problemes.push({ code: 'trop-grand', detail: 'Le circuit dépasse la place disponible.' })
  }
  if (opt.piece && !placer(c, cat, opt.piece, opt.largeur)) {
    problemes.push({ code: 'trop-grand', detail: 'Le circuit ne tient pas dans la pièce.' })
  }
  if (!yBienPoses(c, cat, opt.tol)) {
    problemes.push({ code: 'croisement', detail: 'Les deux Y ne s’emboîtent pas comme dans un croisement.' })
  } else if (seCroise(c, cat, opt.largeur)) {
    problemes.push({ code: 'croisement', detail: 'Deux voies se chevauchent sans pont.' })
  }
  if (pilierSurVoie(c, cat, opt.largeur)) {
    problemes.push({ code: 'pilier-gene', detail: 'Un pilier du pont tomberait sur la voie du dessous.' })
  }
  return { ok: problemes.length === 0, problemes }
}

/** Ce qui empêche de monter le circuit, quelle que soit la caisse. */
export function defautsDeMontage(c: Circuit, cat: Catalogue, largeur: number): Probleme[] {
  const genants: CodeProbleme[] = ['ouvert', 'hauteur', 'croisement', 'pilier-gene']
  const defauts = valider(c, cat, {}, { tol: TOLERANCE_DEFAUT, largeur }).problemes.filter((p) => genants.includes(p.code))
  // Une mini-droite change le sens des boutons, sa jumelle le rend : seule, la boucle ne s'emboîte pas. Un Y fait de même, on n'en juge pas.
  const { 'droite-54-trous': trous = 0, 'droite-54-tenons': tenons = 0, 'aiguillage-y': y = 0, 'aiguillage-y-boutons': yy = 0 } = compter(c)
  if (trous !== tenons && y + yy === 0 && !defauts.some((d) => d.code === 'ouvert')) defauts.push({ code: 'ouvert', detail: 'Il manque une mini-droite : elles vont par deux, une à deux creux et une à deux boutons.' })
  return defauts
}

/**
 * L'encombrement tel qu'il se lit dans la place saisie : si le circuit n'y
 * tient que tourné d'un quart de tour, on annonce ses mesures tournées.
 */
export function orienter(e: { largeur: number; profondeur: number }, espace: Espace | null | undefined): { largeur: number; profondeur: number } {
  const tel = { largeur: e.largeur, profondeur: e.profondeur }
  if (!espace) return tel
  const tient = e.largeur <= espace.largeur && e.profondeur <= espace.profondeur
  const tientTourne = e.profondeur <= espace.largeur && e.largeur <= espace.profondeur
  return !tient && tientTourne ? { largeur: e.profondeur, profondeur: e.largeur } : tel
}
