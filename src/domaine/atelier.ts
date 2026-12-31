import { degagement, PAIRES } from './equivalences'
import { avancer, avancerPartiel, compter, etage, longueurElement, ORIGINE, piliersRequis, PLAFOND, tracer, type Catalogue, type Circuit, type Element, type Pose } from './circuit'
import type { Inventaire } from './pieces'
import { MAX_PIECES } from './partage'
import { appuisRequis, PILIER_TUNNEL, pilierGene, seRejoignent, supports, TOLERANCE_DEFAUT, valider, type Tolerance } from './validation'

/**
 * L'atelier : construire un circuit pièce par pièce. Ce module dit quels gestes
 * sont permis, où en est la boucle, et sait la terminer tout seul.
 */

export interface Geste {
  /** Lettre du geste, la même que dans un lien partagé. */
  cle: string
  element: Element
  /** La pièce qui se pose toujours avec la première, juste après elle (mini-droites, Y). */
  avec?: Element
  /** Nom complet, lu par les lecteurs d'écran. */
  nom: string
  /** Un ou deux mots sous le dessin, une ligne par mot : aucun bouton ne porte le même texte qu'un autre. */
  court: string
}

/** Les huit gestes de l'atelier, dans l'ordre de la palette. */
export const PALETTE: Geste[] = [
  { cle: 'L', element: { piece: 'droite-longue' }, nom: 'Droite longue', court: 'longue' },
  { cle: 'C', element: { piece: 'droite-courte' }, nom: 'Droite courte', court: 'courte' },
  { cle: 'G', element: { piece: 'courbe-grande', sens: 1 }, nom: 'Grande courbe à gauche', court: 'grande\nà gauche' },
  { cle: 'D', element: { piece: 'courbe-grande', sens: -1 }, nom: 'Grande courbe à droite', court: 'grande\nà droite' },
  { cle: 'g', element: { piece: 'courbe-petite', sens: 1 }, nom: 'Petite courbe à gauche', court: 'petite\nà gauche' },
  { cle: 'd', element: { piece: 'courbe-petite', sens: -1 }, nom: 'Petite courbe à droite', court: 'petite\nà droite' },
  { cle: 'M', element: { piece: 'rampe', sens: 1 }, nom: 'Rampe qui monte', court: 'monte' },
  { cle: 'N', element: { piece: 'rampe', sens: -1 }, nom: 'Rampe qui descend', court: 'descend' },
]

/** Les pièces de la maison : le second tiroir de l'atelier, qui ne montre que ce que la caisse contient. */
export const PALETTE_MAISON: Geste[] = [
  { cle: 'V', element: { piece: 'droite-240' }, nom: 'Très grande droite', court: 'très\ngrande' },
  { cle: 'U', element: { piece: 'droite-108' }, nom: 'Petite droite', court: 'petite\ndroite' },
  { cle: 'T', element: { piece: 'droite-72' }, nom: 'Très petite droite', court: 'très\npetite' },
  { cle: 'eE', element: { piece: 'droite-54-trous' }, avec: { piece: 'droite-54-tenons' }, nom: 'Les deux mini-droites ensemble', court: 'mini\ndroites' },
  { cle: 'Y', element: { piece: 'aiguillage-gauche' }, nom: 'Aiguillage à gauche', court: 'branche\nà gauche' },
  { cle: 'y', element: { piece: 'aiguillage-droit' }, nom: 'Aiguillage à droite', court: 'branche\nà droite' },
  { cle: 'HF', element: { piece: 'aiguillage-y-boutons' }, avec: { piece: 'aiguillage-y' }, nom: 'Les deux Y ensemble', court: 'les deux\nY' },
  { cle: 'P', element: { piece: 'passage-a-niveau' }, nom: 'Passage à niveau', court: 'passage' },
  { cle: 'K', element: { piece: 'clochette-brio' }, nom: 'Rail à clochette', court: 'clochette' },
  { cle: 'A', element: { piece: 'pont-arcs' }, nom: 'Petit pont à arcs', court: 'petit\npont' },
  { cle: 'O', element: { piece: 'grand-pont' }, nom: 'Grand pont à trois arcs', court: 'grand\npont' },
  { cle: 'Q', element: { piece: 'plaque-tournante' }, nom: 'Plaque tournante', court: 'plaque' },
]

const TOUS_LES_GESTES = [...PALETTE, ...PALETTE_MAISON]

/** Les pièces qu'un geste pose, dans l'ordre. */
export function elementsDuGeste(g: Geste): Element[] {
  return g.avec ? [g.element, g.avec] : [g.element]
}

/** Le nom, sans majuscule, du geste qui pose exactement ces pièces ; `null` s'il en faut plusieurs. */
export function nomPose(pieces: Element[]): string | null {
  const g = TOUS_LES_GESTES.find((x) => {
    const siennes = elementsDuGeste(x)
    return siennes.length === pieces.length && siennes.every((e, i) => e.piece === pieces[i]!.piece && (e.sens ?? 1) === (pieces[i]!.sens ?? 1))
  })
  return g ? g.nom.charAt(0).toLowerCase() + g.nom.slice(1) : null
}

/** Les pièces que l'atelier sait poser. */
export const PIECES_ATELIER = new Set(TOUS_LES_GESTES.flatMap(elementsDuGeste).map((e) => e.piece))

/** Combien de pièces « Retirer » enlève : les deux d'une paire partent ensemble. */
export function dernierBloc(elements: Element[]): number {
  const [a, b] = [elements.at(-2)?.piece, elements.at(-1)?.piece]
  return PAIRES.some(([x, y]) => x === a && y === b) ? 2 : 1
}

const enPaire = (a: Element | undefined, b: Element | undefined) => PAIRES.some(([x, y]) => x === a?.piece && y === b?.piece)

/** Le rail de rang `rang` et, s'il est d'une paire, son jumeau : `[début, fin]`, la fin exclue. */
export function blocDe(elements: Element[], rang: number): [number, number] {
  for (let i = 0; i < elements.length; ) {
    const fin = i + (enPaire(elements[i], elements[i + 1]) ? 2 : 1)
    if (rang < fin) return [i, fin]
    i = fin
  }
  return [elements.length, elements.length]
}

/** Le rang que prend ce qu'on pose après le rail `apres` (après son jumeau s'il est d'une paire) ; -1 : avant le premier. */
export const rangApres = (elements: Element[], apres: number) => (apres < 0 ? 0 : blocDe(elements, apres)[1])

/** Pose des pièces après le rail `apres`. */
export function inserer(elements: Element[], apres: number, pieces: Element[]): Element[] {
  const ici = rangApres(elements, apres)
  return [...elements.slice(0, ici), ...pieces.map((e) => ({ ...e })), ...elements.slice(ici)]
}

/**
 * Enlève le rail `rang`, avec son jumeau. `choisi` est le rang du rail d'avant (-1 : le départ) :
 * ce qu'on repose après lui revient exactement à la place.
 */
export function enlever(elements: Element[], rang: number): { elements: Element[]; choisi: number } {
  const [debut, fin] = blocDe(elements, rang)
  return { elements: [...elements.slice(0, debut), ...elements.slice(fin)], choisi: debut - 1 }
}

/**
 * Le rail peint sous le doigt, à `seuil` millimètres près ; `null` au large de la voie. Deux voies au même
 * endroit : la plus haute, qui est peinte par-dessus.
 */
export function railPres(elements: Element[], cat: Catalogue, ou: { x: number; y: number }, seuil: number): number | null {
  const { poses } = tracer(circuit(elements), cat)
  let rang: number | null = null
  let ecart = seuil
  let hauteur = -Infinity
  elements.forEach((e, i) => {
    for (let k = 0; k <= 10; k++) {
      const p = avancerPartiel(poses[i] ?? ORIGINE, e, cat, k / 10)
      const d = Math.hypot(p.x - ou.x, p.y - ou.y)
      // Deux distances à une largeur de rainure près se valent : la hauteur tranche.
      const mieux = rang === null ? d <= ecart : d < ecart - 8 || (d < ecart + 8 && p.z > hauteur)
      if (mieux) [rang, ecart, hauteur] = [i, d, p.z]
    }
  })
  return rang
}

/** Les pièces de la maison que la caisse permet de poser. */
export function gestesMaison(inventaire: Inventaire): Geste[] {
  return PALETTE_MAISON.filter((g) => elementsDuGeste(g).every((e) => (inventaire[e.piece] ?? 0) > 0))
}

/** Nombre de pièces au-delà duquel un circuit ne tient plus dans un lien partagé. */
export const MAX_PIECES_ATELIER = MAX_PIECES
const ILLIMITE = 999
/** Écart de hauteur à partir duquel une voie passe sous une autre (comme la validation). */
const GARDE_HAUTEUR = 50

const circuit = (elements: Element[]): Circuit => ({ id: 'atelier', nom: 'atelier', elements })

/**
 * La caisse vue par l'atelier. Sans aucun rail saisi (lien reçu, caisse pas
 * encore remplie), on ne sait pas ce qui manque : tout est permis.
 */
export function caisseAtelier(inventaire: Inventaire, cat: Catalogue): { inventaire: Inventaire; illimitee: boolean } {
  const connue = Object.entries(inventaire).some(([id, q]) => q > 0 && cat.get(id)?.voie)
  if (connue) return { inventaire, illimitee: false }
  const libre: Inventaire = { pilier: ILLIMITE, [PILIER_TUNNEL]: ILLIMITE }
  for (const id of PIECES_ATELIER) libre[id] = ILLIMITE
  return { inventaire: libre, illimitee: true }
}

/**
 * Les pièces d'un circuit existant, telles que l'atelier les retouche : tous ses rails, à leur place et à leur
 * longueur, pour que la boucle reste fermée. Ce qui n'est pas un rail est écarté.
 */
export function versGestes(elements: Element[]): Element[] {
  return elements
    .flatMap((e) => {
      if (!PIECES_ATELIER.has(e.piece)) return []
      const g = PALETTE.find((x) => x.element.piece === e.piece && (x.element.sens ?? 1) === (e.sens ?? 1))
      return [g ? { ...g.element } : { piece: e.piece }]
    })
    .slice(0, MAX_PIECES_ATELIER)
}

type Hauteur = 'ok' | 'en-l-air' | 'trop-haut' | 'deja-en-bas'

/** Ce qu'on dit quand les rampes qui restent doivent servir à redescendre. */
export const direADescendre = (etages: number) => `Il reste ${etages} étage${etages > 1 ? 's' : ''} à descendre`
const TROP_HAUT = `Pas plus de ${PLAFOND} étages`

/** Règle de hauteur : pas de courbe en l'air, on monte jusqu'au plafond, on descend jusqu'au sol. */
function hauteurPermise(z: number, e: Element, cat: Catalogue): Hauteur {
  const genre = cat.get(e.piece)?.genre
  const enHaut = z > 1
  // En haut du pont, comme dans les idées : seules les deux droites ordinaires, chaque joint sur son pilier.
  if (genre === 'droite') return enHaut && e.piece !== 'droite-longue' && e.piece !== 'droite-courte' ? 'en-l-air' : 'ok'
  if (genre === 'courbe') return enHaut ? 'en-l-air' : 'ok'
  if (genre === 'rampe') {
    if ((e.sens ?? 1) === 1) return etage(z, cat) >= PLAFOND ? 'trop-haut' : 'ok'
    return enHaut ? 'ok' : 'deja-en-bas'
  }
  return 'ok'
}

/**
 * Le milieu de la pièce à retirer quand une autre est à une hauteur impossible ; `null` si toutes vont. Une courbe restée
 * en l'air n'y est pour rien : c'est la rampe d'avant, sans descente, qu'on enlève.
 */
function mauvaiseHauteur(elements: Element[], cat: Catalogue): { x: number; y: number } | null {
  const { poses } = tracer(circuit(elements), cat)
  const i = elements.findIndex((e, k) => hauteurPermise(poses[k]?.z ?? 0, e, cat) !== 'ok')
  if (i < 0) return null
  let fautive = i
  if (cat.get(elements[i]!.piece)?.genre !== 'rampe') {
    const montees = elements.flatMap((e, k) => (k < i && cat.get(e.piece)?.genre === 'rampe' && (e.sens ?? 1) === 1 ? [k] : []))
    fautive = montees.at(-1) ?? i
  }
  const { x, y } = avancerPartiel(poses[fautive] ?? ORIGINE, elements[fautive]!, cat, 0.5)
  return { x, y }
}

/** Une pièce à dessin (route, branche, plaque, arcs) ne se pose pas contre une rampe : la règle des idées. */
const aDessin = (e: Element | undefined, cat: Catalogue) => e !== undefined && cat.get(e.piece)?.habit !== undefined

/**
 * La première pièce à dessin posée contre une rampe, ou qui déborde sur une autre voie ; `null` si tout va.
 * `boucle` : la voie est fermée, la dernière pièce touche la première.
 */
function malPosee(elements: Element[], cat: Catalogue, largeur: number, boucle: boolean): { etat: 'rampe' | 'deborde'; ou: { x: number; y: number } } | null {
  const n = elements.length
  const rangs = elements.map((_, i) => i).filter((i) => aDessin(elements[i], cat))
  if (rangs.length === 0) return null
  const { poses } = tracer(circuit(elements), cat)
  const ou = (i: number) => {
    const p = avancerPartiel(poses[i] ?? ORIGINE, elements[i]!, cat, 0.5)
    return { x: p.x, y: p.y }
  }
  const rampe = (k: number) => (boucle ? elements[(k + n) % n] : elements[k])?.piece === 'rampe'
  const contre = rangs.find((i) => rampe(i - 1) || rampe(i + 1))
  if (contre !== undefined) return { etat: 'rampe', ou: ou(contre) }
  const libre = degagement(elements, cat, largeur, boucle)
  const serre = rangs.find((i) => !libre(i))
  return serre === undefined ? null : { etat: 'deborde', ou: ou(serre) }
}

export interface Possibilite {
  geste: Geste
  element: Element
  /** Les pièces que le geste pose : deux pour une paire. */
  elements: Element[]
  /** Ce qu'il reste dans la caisse ; `null` si la caisse n'est pas connue. */
  reste: number | null
  possible: boolean
  /** Pourquoi le geste est refusé : une courte phrase, sans point, dite quand on touche le bouton éteint. */
  raison: string | null
}

/** Ce qui peut porter un pont : les piliers, et le tunnel des coffrets Ikea. */
const appuis = (inv: Inventaire) => (inv['pilier'] ?? 0) + (inv[PILIER_TUNNEL] ?? 0)

/**
 * Pour chaque geste (ceux de la palette, sauf avis contraire) : combien il en reste, et s'il est permis ici.
 * `apres` : le rail après lequel la pièce se poserait ; le bout de la voie, sauf avis contraire.
 */
export function possibilites(elements: Element[], inventaire: Inventaire, cat: Catalogue, illimitee = false, gestes: Geste[] = PALETTE, apres = elements.length - 1): Possibilite[] {
  const c = circuit(elements)
  const pris = compter(c)
  // La hauteur et la voisine se lisent à l'endroit de la pose ; les comptes, sur le circuit entier.
  const avant = elements.slice(0, apres + 1)
  const { fin } = tracer(circuit(avant), cat)
  const ici = etage(fin.z, cat)
  const piliers = Math.max(0, appuis(inventaire) - piliersRequis(c, cat))
  // Au milieu de la voie, une rampe de plus soulève tout ce qui la suit.
  const entier = tracer(c, cat)
  const sommet = Math.max(ici, ...[...entier.poses.slice(apres + 1), entier.fin].map((p) => etage(p.z, cat)))
  const auRetour = etage(entier.fin.z, cat)
  const aDescendre = Math.max(ici, auRetour)
  const derniere = avant.at(-1)
  return gestes.map((geste) => {
    const e = geste.element
    const suite = elementsDuGeste(geste)
    const reste = Math.max(0, Math.min(...suite.map((x) => (inventaire[x.piece] ?? 0) - (pris[x.piece] ?? 0))))
    const enCaisse = Math.min(...suite.map((x) => inventaire[x.piece] ?? 0))
    const hauteur = hauteurPermise(fin.z, e, cat)
    const monte = e.piece === 'rampe' && (e.sens ?? 1) === 1
    // Les piliers de la jonction qu'on pose, puis ceux de la descente qui reste à faire.
    const apresElle = ici + (e.piece === 'rampe' ? (e.sens ?? 1) : 0)
    // Au milieu d'une voie déjà redescendue, ses piliers sont déjà comptés.
    const redescendu = e.piece !== 'rampe' && apres < elements.length - 1 && auRetour <= 0
    const besoin = ici + (redescendu ? 0 : (apresElle * (apresElle + 1)) / 2)
    let raison: string | null = null
    if (elements.length + suite.length > MAX_PIECES_ATELIER) raison = 'Circuit trop long'
    else if (hauteur === 'en-l-air') raison = cat.get(e.piece)?.genre === 'courbe' ? 'Pas de virage en haut du pont' : 'Pas cette pièce en haut du pont'
    else if (hauteur === 'trop-haut' || (monte && sommet >= PLAFOND)) raison = TROP_HAUT
    else if (hauteur === 'deja-en-bas') raison = 'Il faut d’abord monter'
    else if (reste === 0) raison = enCaisse > 0 ? 'Il n’y en a plus dans la caisse' : 'Il n’y en a pas dans la caisse'
    else if (aDessin(e, cat) && derniere?.piece === 'rampe') raison = 'Pas juste après une rampe'
    else if (e.piece === 'rampe' && aDessin(derniere, cat)) raison = 'Pas de rampe après cette pièce'
    else if (monte && reste < aDescendre + 2) raison = aDescendre > 0 ? direADescendre(aDescendre) : 'Il faut 2 rampes pour faire un pont'
    // En haut, chaque jonction repose sur ses piliers, et il en faut encore pour redescendre.
    else if ((monte || ici > 0) && piliers < besoin) raison = monte ? (besoin === 1 ? 'Il faut un pilier' : 'Il n’y a pas assez de piliers') : 'Il ne reste plus de pilier'
    return { geste, element: e, elements: suite, reste: illimitee ? null : reste, possible: raison === null, raison }
  })
}

export type Bilan =
  | { etat: 'vide' }
  /** Une pièce est à une hauteur impossible : une rampe posée au milieu a soulevé la suite, ou le brouillon est abîmé. */
  | { etat: 'impossible'; ou: { x: number; y: number } }
  | { etat: 'chevauche'; ou: { x: number; y: number } }
  /** Un pilier du pont tomberait sur la voie du dessous : la fiche refuserait ce circuit. */
  | { etat: 'pilier'; ou: { x: number; y: number } }
  /** Le pont enjambe une voie : seul un tunnel le porte là, et la caisse n'en a pas (ou plus). */
  | { etat: 'tunnel'; ou: { x: number; y: number } }
  /** Une pièce à dessin est posée contre une rampe. */
  | { etat: 'rampe'; ou: { x: number; y: number } }
  /** La route, la branche ou les arcs d'une pièce tombent sur une autre voie. */
  | { etat: 'deborde'; ou: { x: number; y: number } }
  /** `auDepart` : le bout est revenu à l'endroit du départ, de travers ou à une autre hauteur. */
  | { etat: 'ouvert'; distance: number; deTravers: boolean; enHaut: boolean; auDepart: boolean }
  | { etat: 'ferme' }

/** Numéro de la case de rang (`cx`, `cy`) d'une grille posée sur le tapis. */
const caseDe = (cx: number, cy: number) => (cx + 50000) * 100000 + cy + 50000

interface Echantillon {
  x: number
  y: number
  z: number
  element: number
}

function echantillons(depart: Pose, e: Element, cat: Catalogue, pas: number, rang: number): Echantillon[] {
  const n = Math.max(1, Math.ceil(longueurElement(e, cat) / pas))
  const pts: Echantillon[] = []
  for (let k = 0; k < n; k++) {
    const p = avancerPartiel(depart, e, cat, k / n)
    pts.push({ x: p.x, y: p.y, z: p.z, element: rang })
  }
  return pts
}

function echantillonsDuDebut(elements: Element[], cat: Catalogue, pas: number): Echantillon[] {
  const { poses } = tracer(circuit(elements), cat)
  return elements.flatMap((e, i) => echantillons(poses[i] ?? ORIGINE, e, cat, pas, i))
}

/**
 * Premier endroit où deux voies se chevauchent, selon la même règle que la validation. Les points sont rangés par
 * cases d'une largeur de voie : chacun ne se compare qu'à ses voisins, et six cents pièces ne ralentissent pas le geste.
 */
function chevauchement(elements: Element[], cat: Catalogue, largeur: number): { x: number; y: number } | null {
  const pts = echantillonsDuDebut(elements, cat, largeur * 0.6)
  const n = elements.length
  const seuil = largeur * largeur
  const colonne = (x: number) => Math.floor(x / largeur)
  const cases = new Map<number, number[]>()
  pts.forEach((p, i) => {
    const k = caseDe(colonne(p.x), colonne(p.y))
    const liste = cases.get(k)
    if (liste) liste.push(i)
    else cases.set(k, [i])
  })
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!
    let premier = Infinity
    for (let cx = -1; cx <= 1; cx++) {
      for (let cy = -1; cy <= 1; cy++) {
        for (const j of cases.get(caseDe(colonne(a.x) + cx, colonne(a.y) + cy)) ?? []) {
          if (j <= i || j >= premier) continue
          const b = pts[j]!
          const d = Math.abs(a.element - b.element)
          if (d <= 1 || d >= n - 1) continue
          if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 < seuil && Math.abs(a.z - b.z) < GARDE_HAUTEUR) premier = j
        }
      }
    }
    const b = pts[premier]
    if (b) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  }
  return null
}

/**
 * Où en est la boucle : vide, ouverte (et de combien), fermée, ou en travers d'elle-même.
 * `tunnels` : ceux de la caisse, qui seuls portent un pont au-dessus d'une voie.
 */
export function bilan(elements: Element[], cat: Catalogue, largeur: number, tol: Tolerance = TOLERANCE_DEFAUT, tunnels = Infinity): Bilan {
  if (elements.length === 0) return { etat: 'vide' }
  const tropHaut = mauvaiseHauteur(elements, cat)
  if (tropHaut) return { etat: 'impossible', ou: tropHaut }
  const ou = chevauchement(elements, cat, largeur)
  if (ou) return { etat: 'chevauche', ou }
  const pilier = pilierGene(circuit(elements), cat, largeur)
  if (pilier) return { etat: 'pilier', ou: pilier }
  const sansTunnel = supports(circuit(elements), cat, largeur).filter((s) => s.genre === 'tunnel')[tunnels]
  if (sansTunnel) return { etat: 'tunnel', ou: { x: sansTunnel.x, y: sansTunnel.y } }
  const { ecart, fin } = tracer(circuit(elements), cat)
  const enHaut = fin.z > 1
  const proche = seRejoignent(ecart.distance, tol)
  const ferme = proche && ecart.angle <= tol.angle && !enHaut && ecart.hauteur <= 1
  const gene = malPosee(elements, cat, largeur, ferme)
  if (gene) return gene
  if (ferme) return { etat: 'ferme' }
  return { etat: 'ouvert', distance: ecart.distance, deTravers: proche && ecart.angle > tol.angle, enHaut, auDepart: proche }
}

/** Ce qui empêche de finir : la caisse n'a plus de quoi tourner, plus de quoi revenir, ou on ne sait pas. */
export type Echec = 'courbes' | 'pieces' | 'autre'

/**
 * Pourquoi « finir tout seul » a renoncé, quand la caisse suffit à l'expliquer.
 * Une boucle fait un tour complet (ou aucun, pour un huit qui passe sur un
 * pont) : il faut de quoi tourner jusque-là, et assez de longueur pour revenir
 * au départ.
 */
export function raisonEchec(elements: Element[], inventaire: Inventaire, cat: Catalogue, tol: Tolerance = TOLERANCE_DEFAUT): Echec {
  const c = circuit(elements)
  const pris = compter(c)
  let tourne = 0
  for (const e of elements) {
    const p = cat.get(e.piece)
    if (p?.genre === 'courbe') tourne += (e.sens ?? 1) * (p.angle ?? 0)
  }
  let rotation = 0
  let longueur = 0
  for (const id of PIECES_ATELIER) {
    const reste = Math.max(0, (inventaire[id] ?? 0) - (pris[id] ?? 0))
    const p = cat.get(id)
    if (p?.genre === 'courbe') rotation += reste * (p.angle ?? 0)
    longueur += reste * longueurElement({ piece: id }, cat)
  }
  // Avec un pont, la voie peut aussi se refermer en huit : autant de virages à droite qu'à gauche, aucun tour net.
  const pont = elements.some((e) => cat.get(e.piece)?.genre === 'rampe')
  const aTourner = Math.min(Math.abs(360 - tourne), Math.abs(360 + tourne), pont ? Math.abs(tourne) : Infinity)
  if (rotation + tol.angle < aTourner) return 'courbes'
  if (longueur + tol.distance < tracer(c, cat).ecart.distance) return 'pieces'
  return 'autre'
}

export interface OptionsCompletion {
  largeur: number
  tol?: Tolerance
  /** Nombre de poses essayées : borne le temps de calcul sur téléphone. */
  essais?: number
  /** Nombre de pièces cherchées de chaque côté (depuis le bout, et depuis le départ). */
  profondeur?: number
}

export const ESSAIS_DEFAUT = 60000
const PROFONDEUR_DEFAUT = 14
/** Nombre de fins complètes vérifiées avant de renoncer. */
const VERIFICATIONS_MAX = 300
/** Nombre de chemins gardés pour une même pose (ils diffèrent par les pièces prises). */
const VARIANTES = 2

interface Noeud {
  x: number
  y: number
  z: number
  cap: number
  parent: number
  geste: number
  prof: number
  /** Pièces prises depuis la racine, par rang dans `ids`. */
  pris: number[]
  piliers: number
  pts: Echantillon[]
  /** Longueur de droites à rattraper sur chaque axe, début compris. */
  axes: number[]
}

function ecartAngle(a: number, b: number): number {
  let r = (a - b) % 360
  if (r > 180) r -= 360
  if (r < -180) r += 360
  return Math.abs(r)
}

/** Le même geste parcouru dans l'autre sens : gauche devient droite, monter devient descendre. */
function retourne(e: Element): Element {
  return e.sens === undefined ? { piece: e.piece } : { piece: e.piece, sens: e.sens === 1 ? -1 : 1 }
}

/**
 * Les caps possibles forment une rose de `2 × axes` directions quand toutes les
 * courbes tournent d'un multiple du même angle. `null` sinon.
 */
function rose(cat: Catalogue): { unite: number; axes: number } | null {
  const angles = [...cat.values()].filter((p) => p.genre === 'courbe' && p.voie).map((p) => p.angle ?? 0)
  const unite = Math.min(...angles)
  if (!(unite > 0)) return null
  const axes = 180 / unite
  const entier = (v: number) => Math.abs(v - Math.round(v)) < 1e-6
  if (!entier(axes) || axes > 12 || !angles.every((a) => entier(a / unite))) return null
  return { unite, axes: Math.round(axes) }
}

/**
 * Termine la boucle : renvoie les pièces à ajouter après `elements` pour que la
 * voie revienne au départ, à plat, sans chevauchement et sans prendre plus que
 * ce qui reste dans la caisse. `[]` si la boucle est déjà fermée, `null` si
 * rien n'a été trouvé dans le budget d'essais.
 *
 * Recherche bornée en profondeur, menée des deux bouts à la fois (depuis le
 * bout de la voie, et à reculons depuis le départ), d'abord avec peu de pièces
 * puis une de plus à chaque tour. On élague par la distance et la rotation
 * qu'il reste à parcourir, et par les droites qu'il reste à rattraper : une
 * droite posée dans une direction ne se rattrape que par une droite dans la
 * direction opposée. Sans hasard : la même entrée donne la même réponse.
 */
export function completer(elements: Element[], inventaire: Inventaire, cat: Catalogue, options: OptionsCompletion): Element[] | null {
  // D'abord avec les huit gestes de base ; les pièces de la maison seulement s'ils n'y suffisent pas.
  const trouve = chercher(elements, inventaire, cat, options, PALETTE)
  if (trouve) return trouve
  const maison = gestesMaison(inventaire)
  if (maison.length > 0) {
    const avec = chercher(elements, inventaire, cat, options, [...PALETTE, ...maison])
    if (avec) return avec
  }
  const etat = bilan(elements, cat, options.largeur, options.tol, inventaire[PILIER_TUNNEL] ?? 0)
  if (etat.etat !== 'ouvert') return null
  const caisse = caisseElargie(elements, inventaire, cat)
  const budget = Math.min(120, Math.floor((options.essais ?? ESSAIS_DEFAUT) / 200))
  return fermerParSymetrie(elements, caisse, cat, options.largeur, options.tol ?? TOLERANCE_DEFAUT, budget)
}

/** Un circuit reçu peut dépasser la caisse : on ne lui reproche pas ses pièces, on ne puise que dans le reste. */
function caisseElargie(elements: Element[], inventaire: Inventaire, cat: Catalogue): Inventaire {
  const debut = circuit(elements)
  const besoin = { ...compter(debut), ...appuisRequis(debut, cat, inventaire) }
  const caisse: Inventaire = { ...inventaire }
  for (const [id, q] of Object.entries(besoin)) caisse[id] = Math.max(caisse[id] ?? 0, q)
  return caisse
}

const chercher = (elements: Element[], inventaire: Inventaire, cat: Catalogue, options: OptionsCompletion, palette: Geste[]): Element[] | null =>
  chercherPlusieurs(elements, inventaire, cat, options, palette, 1)[0] ?? null

/** Ce qui distingue deux raccords : leurs pièces, quel que soit l'ordre où elles se posent. */
const contenu = (suite: Element[]) => suite.map((e) => `${e.piece}${e.sens ?? ''}`).sort().join(' ')

/** « à gauche », « à droite », ou `null` quand un raccord tourne des deux côtés ou pas du tout. */
export function coteDuRaccord(suite: Element[]): 1 | -1 | null {
  const sens = new Set(suite.flatMap((e) => (e.piece.startsWith('courbe') ? [e.sens ?? 1] : [])))
  return sens.size !== 1 ? null : sens.has(1) ? 1 : -1
}

const enTexte = (nombres: Inventaire, suite: Element[]) => `${Object.entries(nombres).filter(([, n]) => n > 0).map(([id, n]) => `${id}×${n}`).sort().join(' ')} ${coteDuRaccord(suite)}`

/** Ce que l'écran dit d'un raccord : ses rails et son côté. Deux boutons ne portent jamais le même nom. */
const nomDuRaccord = (suite: Element[]) => enTexte(compter(circuit(suite)), suite)

/** Le dessin d'un raccord, à peu près : deux petites courbes de même sens y valent une grande, si elles tournent autant. */
function dessinDuRaccord(suite: Element[], cat: Catalogue): string {
  const nombres = compter(circuit(suite))
  const [grande, petite] = [cat.get('courbe-grande'), cat.get('courbe-petite')]
  if (grande?.angle && petite?.angle && grande.angle === 2 * petite.angle && grande.rayon === petite.rayon) {
    for (const sens of [1, -1]) {
      const paires = Math.floor(suite.filter((e) => e.piece === 'courbe-petite' && (e.sens ?? 1) === sens).length / 2)
      nombres['courbe-petite'] = (nombres['courbe-petite'] ?? 0) - 2 * paires
      nombres['courbe-grande'] = (nombres['courbe-grande'] ?? 0) + paires
    }
  }
  return enTexte(nombres, suite)
}

/** Au plus `combien` raccords de noms différents : d'abord des dessins différents, et leurs variantes faute d'autre chose. */
function choisirRaccords(suites: Element[][], cat: Catalogue, combien: number): Element[][] {
  const noms = new Set<string>()
  const dessins = new Set<string>()
  const pris: Element[][] = []
  for (const variantes of [false, true]) {
    for (const s of suites) {
      if (pris.length >= combien) return pris
      const [nom, dessin] = [nomDuRaccord(s), dessinDuRaccord(s, cat)]
      if (noms.has(nom) || (!variantes && dessins.has(dessin))) continue
      noms.add(nom)
      dessins.add(dessin)
      pris.push(s)
    }
  }
  return pris
}

/**
 * Les premières fins trouvées, les plus courtes d'abord, jusqu'à en avoir `combien` de dessins différents ; jamais deux
 * fois les mêmes pièces dans un autre ordre.
 */
function chercherPlusieurs(elements: Element[], inventaire: Inventaire, cat: Catalogue, options: OptionsCompletion, palette: Geste[], combien: number): Element[][] {
  const trouves = new Map<string, Element[]>()
  const dessins = new Set<string>()
  const { largeur } = options
  const tol = options.tol ?? TOLERANCE_DEFAUT
  const profondeur = Math.max(1, options.profondeur ?? PROFONDEUR_DEFAUT)
  let essais = Math.max(0, options.essais ?? ESSAIS_DEFAUT)

  const etat = bilan(elements, cat, largeur, tol, inventaire[PILIER_TUNNEL] ?? 0)
  if (etat.etat === 'ferme') return [[]]
  if (etat.etat !== 'ouvert' && etat.etat !== 'vide') return []

  const debut = circuit(elements)
  const besoin = compter(debut)
  besoin['pilier'] = piliersRequis(debut, cat)
  const caisse = caisseElargie(elements, inventaire, cat)
  const ids = [...new Set(palette.flatMap(elementsDuGeste).map((e) => e.piece))]
  const reste = ids.map((id) => (caisse[id] ?? 0) - (besoin[id] ?? 0))
  const piliersLibres = appuis(caisse) - (besoin['pilier'] ?? 0)
  const gestes = palette.map((g) => {
    const p = cat.get(g.element.piece)
    const suite = elementsDuGeste(g)
    return {
      element: g.element,
      suite,
      id: suite.map((e) => ids.indexOf(e.piece)),
      longueur: suite.reduce((s, e) => s + longueurElement(e, cat), 0),
      angle: p?.genre === 'courbe' ? (p.angle ?? 0) : 0,
    }
  }).filter((g) => g.id.every((id) => (reste[id] ?? 0) > 0))
  if (gestes.length === 0) return []
  const pasMax = Math.max(...gestes.map((g) => g.longueur))
  const angleMax = Math.max(...gestes.map((g) => g.angle))
  const droiteMax = Math.max(0, ...gestes.filter((g) => g.angle === 0).map((g) => g.longueur))
  const longueurs = ids.map((id) => longueurElement({ piece: id }, cat))
  const longueurLibre = reste.reduce((s, q, i) => s + Math.max(0, q) * (longueurs[i] ?? 0), 0)
  const rotationLibre = ids.reduce((s, id, i) => {
    const p = cat.get(id)
    return s + (p?.genre === 'courbe' ? Math.max(0, reste[i] ?? 0) * (p.angle ?? 0) : 0)
  }, 0)

  const { poses: posesDebut, fin } = tracer(debut, cat)
  // La recherche ne monte pas plus haut que la voie déjà posée : un seul étage pour un pont ordinaire.
  const monteeMax = Math.max(1, ...[...posesDebut, fin].map((p) => etage(p.z, cat)))

  // --- Ce qu'il reste à rattraper, direction par direction ---
  const r = rose(cat)
  const tours = r ? 2 * r.axes : 0
  const direction = (cap: number) => (r ? ((Math.round(cap / r.unite) % tours) + tours) % tours : 0)
  /** Ajoute une droite de longueur `l` posée dans la direction `d`. */
  const compterDroite = (axes: number[], d: number, l: number) => {
    if (!r) return
    const k = d % r.axes
    axes[k] = (axes[k] ?? 0) + (d < r.axes ? l : -l)
  }
  const axesDebut: number[] = r ? Array<number>(r.axes).fill(0) : []
  elements.forEach((e, i) => {
    if (cat.get(e.piece)?.genre !== 'courbe') compterDroite(axesDebut, direction(posesDebut[i]?.cap ?? 0), longueurElement(e, cat))
  })
  const memo = new Map<number, number>()
  /** Plus petite rotation, en crans, qui va du cap `de` au cap `a` en passant par toutes les directions du `masque`. */
  const crans = (de: number, a: number, masque: number): number => {
    const cle = (de * tours + a) * 2 ** tours + masque
    const connu = memo.get(cle)
    if (connu !== undefined) return connu
    let mieux = Infinity
    for (let bas = de - tours; bas <= de; bas++) {
      for (let haut = de; haut <= bas + 2 * tours && haut <= de + tours; haut++) {
        let couvert = true
        for (let d = 0; d < tours && couvert; d++) {
          if (masque & (1 << d)) couvert = haut - bas >= tours - 1 || (((d - bas) % tours) + tours) % tours <= haut - bas
        }
        if (!couvert) continue
        for (let fin2 = bas; fin2 <= haut; fin2++) {
          if ((((fin2 - a) % tours) + tours) % tours !== 0) continue
          const cout = haut - bas + Math.min(de - bas + (haut - fin2), haut - de + (fin2 - bas))
          if (cout < mieux) mieux = cout
        }
      }
    }
    memo.set(cle, mieux)
    return mieux
  }
  const cransMax = r ? Math.max(1, Math.round(angleMax / r.unite)) : 1
  /** Nombre de pièces qu'il faut au moins pour finir, du cap `de` au cap `a`. */
  const auMoins = (axes: number[], de: number, a: number): number => {
    if (!r) return 0
    let droites = 0
    let masque = 0
    for (let k = 0; k < r.axes; k++) {
      const v = axes[k] ?? 0
      if (Math.abs(v) <= tol.distance) continue
      // Sans droite dans la caisse, l'écart ne se rattrape que par des courbes (un huit, un haricot) : on ne sait pas le borner.
      if (droiteMax === 0) continue
      droites += Math.ceil((Math.abs(v) - tol.distance) / droiteMax)
      masque |= 1 << (v > 0 ? k + r.axes : k)
    }
    return droites + Math.ceil(crans(de, a, masque) / cransMax)
  }
  const directionFin = direction(fin.cap)

  // --- Les rails déjà posés, rangés par cases pour tester vite un chevauchement ---
  const pas = largeur * 0.6
  const numero = caseDe
  const cases = new Map<number, Echantillon[]>()
  for (const p of echantillonsDuDebut(elements, cat, pas)) {
    const k = numero(Math.floor(p.x / largeur), Math.floor(p.y / largeur))
    const liste = cases.get(k)
    if (liste) liste.push(p)
    else cases.set(k, [p])
  }
  // Un peu moins sévère que la validation, qui tranche à la fin : on n'écarte ici que le chevauchement franc.
  const seuil = (largeur * 0.9) ** 2
  const touche = (a: Echantillon, b: Echantillon) => {
    const dx = a.x - b.x
    const dy = a.y - b.y
    return dx * dx + dy * dy < seuil && Math.abs(a.z - b.z) < GARDE_HAUTEUR
  }
  const toucheLeDebut = (pts: Echantillon[], voisin: number): boolean => {
    for (const p of pts) {
      const cx = Math.floor(p.x / largeur)
      const cy = Math.floor(p.y / largeur)
      for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
          const liste = cases.get(numero(cx + i, cy + j))
          if (liste?.some((q) => q.element !== voisin && touche(p, q))) return true
        }
      }
    }
    return false
  }

  interface Cote {
    aReculons: boolean
    noeuds: Noeud[]
    front: number[]
    /** Poses déjà atteintes, pour ne pas les explorer deux fois. */
    vues: Map<number, number[]>
    /** Nœuds rangés par cases, pour trouver ceux d'en face. */
    grille: Map<number, number[]>
    cible: Pose
    /** Rang de la pièce du début que touche la première pièce de ce côté. */
    voisin: number
    prof: number
    profMax: number
  }
  const MAILLE = 2 * tol.distance
  const maille = (x: number, y: number) => numero(Math.floor(x / MAILLE), Math.floor(y / MAILLE))
  // À reculons, le voyageur part du départ en lui tournant le dos.
  const demiTour = (p: Pose): Pose => ({ ...p, cap: p.cap + 180 })
  const creer = (aReculons: boolean, profMax: number): Cote => {
    const depart = aReculons ? demiTour(ORIGINE) : fin
    const n: Noeud = { ...depart, parent: -1, geste: -1, prof: 0, pris: ids.map(() => 0), piliers: 0, pts: [], axes: axesDebut }
    return {
      aReculons,
      noeuds: [n],
      front: [0],
      vues: new Map(),
      grille: new Map([[maille(n.x, n.y), [0]]]),
      cible: aReculons ? fin : demiTour(ORIGINE),
      voisin: aReculons ? 0 : elements.length - 1,
      prof: 0,
      profMax,
    }
  }

  /** Pose une pièce de plus au bout de chaque chemin du front ; `total` borne le nombre de pièces ajoutées en tout. */
  const etendre = (cote: Cote, total: number): number[] => {
    const nouveaux: number[] = []
    cote.prof++
    const apres = total - cote.prof
    for (const i of cote.front) {
      const n = cote.noeuds[i]!
      for (let k = 0; k < gestes.length; k++) {
        if (essais <= 0) return nouveaux
        const g = gestes[k]!
        if (g.id.some((id) => (n.pris[id] ?? 0) >= (reste[id] ?? 0))) continue
        if (hauteurPermise(n.z, g.element, cat) !== 'ok') continue
        const piliers = n.piliers + etage(n.z, cat)
        if (piliers > piliersLibres) continue
        if (g.element.piece === 'rampe' && etage(n.z, cat) + (g.element.sens ?? 1) > monteeMax) continue
        essais--
        let pose: Pose = n
        const pts: Echantillon[] = []
        for (const e of g.suite) {
          pts.push(...echantillons(pose, e, cat, pas, -1))
          pose = avancer(pose, e, cat)
        }
        // Les élagages qui suivent ne font que gagner du temps : c'est `valider`, dans `rejoindre`, qui a le dernier mot
        // sur chaque fin proposée (stock, hauteurs, piliers, chevauchement).
        // Élagage : trop loin, ou trop de travers, pour ce qu'il reste de pièces.
        const distance = Math.hypot(pose.x - cote.cible.x, pose.y - cote.cible.y)
        const dejaPris = n.pris.reduce((s, q, rang) => s + q * (longueurs[rang] ?? 0), 0) + g.longueur
        if (distance > tol.distance + Math.min(apres * pasMax, longueurLibre - dejaPris)) continue
        if (ecartAngle(pose.cap, cote.cible.cap + 180) > tol.angle + Math.min(apres * angleMax, rotationLibre)) continue
        // Élagage : les droites à rattraper et les virages pour y aller demandent trop de pièces.
        let axes = n.axes
        if (r && g.angle === 0) {
          axes = n.axes.slice()
          compterDroite(axes, (direction(n.cap) + (cote.aReculons ? r.axes : 0)) % tours, g.longueur)
        }
        const ici = direction(pose.cap)
        const manque = cote.aReculons ? auMoins(axes, directionFin, (ici + (r?.axes ?? 0)) % (tours || 1)) : auMoins(axes, ici, 0)
        if (manque > apres) continue
        if (toucheLeDebut(pts, n.prof === 0 ? cote.voisin : -2)) continue
        // Ses propres pièces, sauf celle qu'on vient de quitter.
        let croise = false
        for (let a = n.parent; a > 0 && !croise; a = cote.noeuds[a]!.parent) {
          const vieux = cote.noeuds[a]!.pts
          croise = pts.some((p) => vieux.some((q) => touche(p, q)))
        }
        if (croise) continue
        const pris = n.pris.slice()
        for (const id of g.id) pris[id] = (pris[id] ?? 0) + 1
        const cle = numero(Math.round(pose.x), Math.round(pose.y)) * (1440 * (PLAFOND + 1)) + (Math.round((((pose.cap % 360) + 360) % 360) * 4) % 1440) * (PLAFOND + 1) + etage(pose.z, cat)
        const memes = cote.vues.get(cle)
        if (memes && (memes.length >= VARIANTES || memes.some((m) => cote.noeuds[m]!.pris.every((q, rang) => q === pris[rang])))) continue
        const rang = cote.noeuds.length
        cote.noeuds.push({ ...pose, parent: i, geste: k, prof: n.prof + 1, pris, piliers, pts, axes })
        if (memes) memes.push(rang)
        else cote.vues.set(cle, [rang])
        const m = maille(pose.x, pose.y)
        const liste = cote.grille.get(m)
        if (liste) liste.push(rang)
        else cote.grille.set(m, [rang])
        nouveaux.push(rang)
      }
    }
    return nouveaux
  }

  /** Les gestes d'un côté, du départ de ce côté jusqu'au nœud. */
  const chemin = (cote: Cote, rang: number): Element[][] => {
    const suite: Element[][] = []
    for (let a = rang; a > 0; a = cote.noeuds[a]!.parent) suite.push(gestes[cote.noeuds[a]!.geste]!.suite)
    return suite.reverse()
  }
  let verifications = 0
  /** Cherche, pour les nœuds neufs d'un côté, ceux d'en face qui les rejoignent, et retient les fins qui tiennent. */
  const rejoindre = (cote: Cote, autre: Cote, neufs: number[]): void => {
    const paires: Array<{ a: number; b: number; pieces: number }> = []
    for (const a of neufs) {
      const n = cote.noeuds[a]!
      const cx = Math.floor(n.x / MAILLE)
      const cy = Math.floor(n.y / MAILLE)
      for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
          for (const b of autre.grille.get(numero(cx + i, cy + j)) ?? []) {
            const m = autre.noeuds[b]!
            if (Math.abs(n.z - m.z) > 1 || ecartAngle(n.cap, m.cap + 180) > 1) continue
            if (Math.hypot(n.x - m.x, n.y - m.y) > tol.distance * 0.75) continue
            if (n.pris.some((q, rang) => q + (m.pris[rang] ?? 0) > (reste[rang] ?? 0))) continue
            if (n.piliers + m.piliers + etage(n.z, cat) > piliersLibres) continue
            paires.push({ a, b, pieces: n.prof + m.prof })
          }
        }
      }
    }
    paires.sort((p, q) => p.pieces - q.pieces || p.a - q.a || p.b - q.b)
    for (const { a, b } of paires) {
      if (verifications >= VERIFICATIONS_MAX) return
      const avant = cote.aReculons ? autre : cote
      const arriere = cote.aReculons ? cote : autre
      // Une paire garde son ordre, même trouvée à reculons : ses boutons et ses creux ne se retournent pas.
      const suite = [
        ...chemin(avant, cote.aReculons ? b : a).flat(),
        ...chemin(arriere, cote.aReculons ? a : b).reverse().flatMap((g) => (g.length > 1 ? g : g.map(retourne))),
      ]
      const cle = contenu(suite)
      if (trouves.has(cle)) continue
      verifications++
      if (elements.length + suite.length > MAX_PIECES_ATELIER) continue
      const tout = [...elements, ...suite]
      if (!valider(circuit(tout), cat, caisse, { tol, largeur }).ok || malPosee(tout, cat, largeur, true)) continue
      trouves.set(cle, suite.map((e) => ({ ...e })))
      dessins.add(dessinDuRaccord(suite, cat))
      if (dessins.size >= combien) return
    }
  }

  // D'abord les fins les plus courtes : `total` pièces, moitié depuis le bout, moitié depuis le départ.
  const premier = Math.max(1, auMoins(axesDebut, directionFin, 0))
  for (let total = premier; total <= 2 * profondeur; total++) {
    const avant = creer(false, Math.ceil(total / 2))
    const arriere = creer(true, Math.floor(total / 2))
    for (;;) {
      if (essais <= 0 || verifications >= VERIFICATIONS_MAX) return [...trouves.values()]
      const peutAvant = avant.prof < avant.profMax && avant.front.length > 0
      const peutArriere = arriere.prof < arriere.profMax && arriere.front.length > 0
      if (!peutAvant && !peutArriere) break
      const cote = peutAvant && (!peutArriere || avant.prof <= arriere.prof) ? avant : arriere
      const autre = cote === avant ? arriere : avant
      const neufs = etendre(cote, total)
      cote.front = neufs
      rejoindre(cote, autre, neufs)
      if (dessins.size >= combien) return [...trouves.values()]
    }
  }
  return [...trouves.values()]
}

/** Combien de façons de boucher le trou on montre à la fois : le choix d'un enfant tient sur un écran. */
export const RACCORDS_MAX = 3

/** De quoi fermer sans compter : bien plus de rails ordinaires qu'il n'en faut pour tout raccord que la recherche sait trouver. */
const SANS_COMPTER = 2 * PROFONDEUR_DEFAUT

/** « Il ne manque que… » s'affirme jusque-là : la recherche a essayé tous les nombres plus petits. */
const DE_PLUS_MAX = 2
/** Quatorze caisses à peine plus fournies s'essaient l'une après l'autre : chacune a droit à moins de poses. */
const ESSAIS_UN_DE_PLUS = 20000

export type Raccords =
  /** Une à trois façons de fermer avec la caisse, la plus courte d'abord. */
  | { etat: 'trouves'; suites: Element[][] }
  /**
   * La caisse ne suffit pas : `suite` fermerait, s'il y avait `manque` en plus. `auMoins` : avec moins de rails
   * ordinaires, la recherche n'a rien trouvé ; sinon, `manque` n'est qu'un exemple.
   */
  | { etat: 'manque'; suite: Element[]; manque: Inventaire; auMoins: boolean }
  /** Même avec d'autres courbes et droites, rien ne va dans ce trou. */
  | { etat: 'rien' }

/**
 * « Boucher le trou » : la recherche de « Finir tout seul », qui rend plusieurs réponses au lieu d'une ; et, quand la
 * caisse n'en permet aucune, les rails qu'il faudrait en plus. Sans hasard, comme elle.
 */
export function raccords(elements: Element[], inventaire: Inventaire, cat: Catalogue, options: OptionsCompletion): Raccords {
  const etat = bilan(elements, cat, options.largeur, options.tol, inventaire[PILIER_TUNNEL] ?? 0)
  if (etat.etat !== 'ouvert') return { etat: 'rien' }
  const suites = chercherPlusieurs(elements, inventaire, cat, options, PALETTE, RACCORDS_MAX)
  const maison = gestesMaison(inventaire)
  const dessins = new Set(suites.map((s) => dessinDuRaccord(s, cat))).size
  if (dessins < RACCORDS_MAX && maison.length > 0) suites.push(...chercherPlusieurs(elements, inventaire, cat, options, [...PALETTE, ...maison], RACCORDS_MAX + dessins))
  // Les zigzags que la recherche ne sait pas rattraper : « Finir tout seul » y arrive, ce bouton-ci aussi.
  if (suites.length === 0) {
    const seule = completer(elements, inventaire, cat, options)
    if (seule) suites.push(seule)
  }
  if (suites.length > 0) return { etat: 'trouves', suites: choisirRaccords(suites, cat, RACCORDS_MAX).sort((a, b) => a.length - b.length) }

  // Avec autant de courbes et de droites qu'on veut : ni rampe ni pièce rare, personne n'irait les chercher pour ça.
  const large: Inventaire = { ...inventaire }
  const ordinaires = PALETTE.filter((g) => g.element.piece !== 'rampe')
  const pris = compter(circuit(elements))
  for (const { element } of ordinaires) large[element.piece] = (pris[element.piece] ?? 0) + SANS_COMPTER
  const reste = (id: string) => Math.max(0, (inventaire[id] ?? 0) - (pris[id] ?? 0))
  const chiffrer = (suite: Element[]) => {
    const manque: Inventaire = {}
    for (const [id, n] of Object.entries(compter(circuit(suite)))) if (n > reste(id)) manque[id] = n - reste(id)
    return { suite, manque, combien: Object.values(manque).reduce((s, n) => s + n, 0) }
  }
  type Chiffre = ReturnType<typeof chiffrer>
  /** Le moins de rails à trouver, puis le raccord le plus court. */
  const lePlusProche = (l: Chiffre[]): Chiffre | undefined => [...l].sort((a, b) => a.combien - b.combien || a.suite.length - b.suite.length)[0]
  let mieux = lePlusProche(chercherPlusieurs(elements, large, cat, options, tracer(circuit(elements), cat).fin.z > 1 ? PALETTE : ordinaires, 2 * RACCORDS_MAX).map(chiffrer))
  // Cette fin-là est la plus courte, pas la plus économe : un détour qui prend les rails de la caisse demande souvent
  // moins. On essaie donc la caisse avec un rail ordinaire de plus, puis avec deux.
  const sortes = ordinaires.map((g) => g.element.piece).filter((id, i, l) => l.indexOf(id) === i)
  const essais = Math.min(options.essais ?? ESSAIS_DEFAUT, ESSAIS_UN_DE_PLUS)
  for (const plus of [sortes.map((id) => [id]), sortes.flatMap((a, i) => sortes.slice(i).map((b) => [a, b]))]) {
    if (mieux && mieux.combien <= plus[0]!.length) break
    const trouves = plus.flatMap((ids) => {
      const caisse: Inventaire = { ...inventaire }
      for (const id of ids) caisse[id] = Math.max(caisse[id] ?? 0, pris[id] ?? 0) + 1
      const suite = completer(elements, caisse, cat, { ...options, essais })
      return suite ? [chiffrer(suite)] : []
    })
    if (trouves.length > 0) mieux = lePlusProche(trouves)
  }
  return mieux ? { etat: 'manque', suite: mieux.suite, manque: mieux.manque, auMoins: mieux.combien <= DE_PLUS_MAX } : { etat: 'rien' }
}

/** Le doigt est-il dans le vide entre les deux bouts de la voie, à `seuil` millimètres près ? */
export function dansLeTrou(elements: Element[], cat: Catalogue, ou: { x: number; y: number }, seuil: number): boolean {
  if (elements.length === 0) return false
  const { fin } = tracer(circuit(elements), cat)
  const long = Math.hypot(fin.x, fin.y)
  if (long < 1) return false
  const t = Math.max(0, Math.min(1, (ou.x * fin.x + ou.y * fin.y) / long ** 2))
  return Math.hypot(ou.x - t * fin.x, ou.y - t * fin.y) <= seuil
}

/**
 * Seconde chance : refaire le même dessin une deuxième (ou quatre) fois. Un
 * motif qui tourne d'un demi-tour, répété deux fois, se referme toujours. On
 * ajoute donc au début de quoi tourner jusqu'au demi-tour (ou au quart de
 * tour), puis on recopie. Utile pour les voies en zigzag, que la recherche
 * pièce par pièce ne sait pas rattraper.
 */
function fermerParSymetrie(elements: Element[], caisse: Inventaire, cat: Catalogue, largeur: number, tol: Tolerance, verificationsMax: number): Element[] | null {
  const r = rose(cat)
  const { fin } = tracer(circuit(elements), cat)
  if (!r || elements.length === 0 || fin.z > 1) return null
  const tours = 2 * r.axes
  const tourne = Math.round(fin.cap / r.unite)
  if (Math.abs(tourne * r.unite - fin.cap) > 1e-6) return null
  const courbes = [...cat.values()]
    .filter((p) => p.genre === 'courbe' && p.voie)
    .map((p) => ({ piece: p.id, crans: Math.round((p.angle ?? 0) / r.unite) }))
    .sort((a, b) => b.crans - a.crans)
  const droites = [...cat.values()].filter((p) => p.id === 'droite-longue' || p.id === 'droite-courte').sort((a, b) => (a.longueur ?? 0) - (b.longueur ?? 0))
  const rallonges: Element[][] = [[], ...droites.map((p) => [{ piece: p.id }]), ...droites.map((p) => [{ piece: p.id }, { piece: p.id }])]
  const pris = compter(circuit(elements))
  let verifications = 0
  for (const copies of [2, 4]) {
    for (const sens of [1, -1] as const) {
      // Crans à tourner dans ce sens pour que le motif entier fasse un demi-tour ou un quart de tour.
      const crans = (((sens * (tours / copies - tourne)) % tours) + tours) % tours
      // Le virage, avec les plus grandes courbes que la caisse permet.
      const virage: Element[] = []
      let aFaire = crans
      for (const c of courbes) {
        const libres = Math.floor((caisse[c.piece] ?? 0) / copies) - (pris[c.piece] ?? 0)
        const n = Math.max(0, Math.min(Math.floor(aFaire / c.crans), libres))
        for (let i = 0; i < n; i++) virage.push({ piece: c.piece, sens })
        aFaire -= n * c.crans
      }
      if (aFaire !== 0) continue
      const milieu = Math.floor(virage.length / 2)
      for (const rallonge of rallonges) {
        const liaisons = rallonge.length === 0 ? [virage] : [[...virage, ...rallonge], [...rallonge, ...virage], [...virage.slice(0, milieu), ...rallonge, ...virage.slice(milieu)]]
        for (const liaison of liaisons) {
          if (verifications >= verificationsMax) return null
          const suite: Element[] = [...liaison]
          for (let i = 1; i < copies; i++) suite.push(...elements, ...liaison)
          if (suite.length === 0 || elements.length + suite.length > MAX_PIECES_ATELIER) continue
          verifications++
          const tout = [...elements, ...suite]
          if (valider(circuit(tout), cat, caisse, { tol, largeur }).ok && !malPosee(tout, cat, largeur, true)) return suite.map((e) => ({ ...e }))
        }
      }
    }
  }
  return null
}
