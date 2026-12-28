import { degagement, JEU_LONGUEUR, PAIRES } from './equivalences'
import { avancer, avancerPartiel, compter, longueurElement, ORIGINE, piliersRequis, tracer, type Catalogue, type Circuit, type Element, type Pose } from './circuit'
import type { Inventaire } from './pieces'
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

/** Les pièces que l'atelier sait poser. */
export const PIECES_ATELIER = new Set(TOUS_LES_GESTES.flatMap(elementsDuGeste).map((e) => e.piece))

/** Combien de pièces « Retirer » enlève : les deux d'une paire partent ensemble. */
export function dernierBloc(elements: Element[]): number {
  const [a, b] = [elements.at(-2)?.piece, elements.at(-1)?.piece]
  return PAIRES.some(([x, y]) => x === a && y === b) ? 2 : 1
}

/** Les pièces de la maison que la caisse permet de poser. */
export function gestesMaison(inventaire: Inventaire): Geste[] {
  return PALETTE_MAISON.filter((g) => elementsDuGeste(g).every((e) => (inventaire[e.piece] ?? 0) > 0))
}

/** Nombre de pièces au-delà duquel un circuit ne tient plus dans un lien partagé. */
export const MAX_PIECES_ATELIER = 400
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

const DE_LA_PALETTE = new Set(PALETTE.map((g) => g.element.piece))

/**
 * Une suite de droites que la palette ne connaît pas toutes (très petite droite,
 * passage à niveau…), refaite à longueur égale en droites longues et courtes.
 * Si la longueur ne tombe pas juste, au plus près.
 */
function enDroitesDeLaPalette(suite: Element[], cat: Catalogue): Element[] {
  const l = cat.get('droite-longue')?.longueur ?? 0
  const c = cat.get('droite-courte')?.longueur ?? 0
  const total = suite.reduce((s, e) => s + longueurElement(e, cat), 0)
  if (!(l > 0) || !(c > 0)) return []
  // Chaque morceau s'écarte un peu de la droite qu'il remplace : l'écart permis grandit avec leur nombre, et le plus juste l'emporte.
  let choix: { nl: number; nc: number; ecart: number } | null = null
  for (let nl = Math.floor((total + JEU_LONGUEUR) / l) + 1; nl >= 0; nl--) {
    const nc = Math.max(0, Math.round((total - nl * l) / c))
    const ecart = Math.abs(nl * l + nc * c - total)
    if (ecart <= JEU_LONGUEUR * (nl + nc) && (!choix || ecart < choix.ecart)) choix = { nl, nc, ecart }
  }
  if (choix) return [...Array<Element>(choix.nl).fill({ piece: 'droite-longue' }), ...Array<Element>(choix.nc).fill({ piece: 'droite-courte' })].map((e) => ({ ...e }))
  // La longueur ne tombe pas juste : le plus proche, pour ne pas laisser un trou béant ; à égalité, le moins de pièces.
  let proche = { nl: 0, nc: 0, ecart: total }
  for (let nl = Math.ceil(total / l); nl >= 0; nl--) {
    const nc = Math.max(0, Math.round((total - nl * l) / c))
    const ecart = Math.abs(nl * l + nc * c - total)
    if (ecart < proche.ecart || (ecart === proche.ecart && nl + nc < proche.nl + proche.nc)) proche = { nl, nc, ecart }
  }
  return [...Array<Element>(proche.nl).fill({ piece: 'droite-longue' }), ...Array<Element>(proche.nc).fill({ piece: 'droite-courte' })].map((e) => ({ ...e }))
}

/**
 * Les pièces d'un circuit existant, ramenées aux gestes de la palette ; ce qui n'est pas un rail est écarté.
 * Avec le catalogue, les droites que la palette n'a pas sont refaites en droites longues et courtes.
 */
export function versGestes(elements: Element[], cat?: Catalogue): Element[] {
  const gestes: Element[] = []
  const estDroiteInconnue = (e: Element) => !DE_LA_PALETTE.has(e.piece) && cat?.get(e.piece)?.genre === 'droite'
  const estDroite = (e: Element) => cat?.get(e.piece)?.genre === 'droite'
  for (let i = 0; i < elements.length; ) {
    const e = elements[i]!
    if (cat && estDroite(e)) {
      // Toute la ligne droite d'un coup : c'est elle qui doit garder sa longueur.
      let fin = i
      while (fin < elements.length && estDroite(elements[fin]!)) fin++
      const suite = elements.slice(i, fin)
      gestes.push(...(suite.some(estDroiteInconnue) ? enDroitesDeLaPalette(suite, cat) : suite.map((x) => ({ piece: x.piece }))))
      i = fin
      continue
    }
    const g = PALETTE.find((x) => x.element.piece === e.piece && (x.element.sens ?? 1) === (e.sens ?? 1))
    if (g) gestes.push({ ...g.element })
    i++
  }
  return gestes.slice(0, MAX_PIECES_ATELIER)
}

/** Vrai si le circuit a des rails que la palette n'a pas : ouverts dans l'atelier, ils deviennent des droites ordinaires. */
export function aPiecesRefaites(elements: Element[], cat: Catalogue): boolean {
  return elements.some((e) => !DE_LA_PALETTE.has(e.piece) && cat.get(e.piece)?.voie === true)
}

/**
 * Les droites que le circuit demande et que la caisse n'a pas, avec la phrase qui le dit.
 * `phrase` est `null` quand il n'en manque aucune.
 */
export function droitesManquantes(elements: Element[], inventaire: Inventaire): { longues: number; courtes: number; phrase: string | null } {
  const pris = compter(circuit(elements))
  const manque = (id: string) => Math.max(0, (pris[id] ?? 0) - (inventaire[id] ?? 0))
  const longues = manque('droite-longue')
  const courtes = manque('droite-courte')
  const dire = (n: number, sorte: string) => `${n} ${n > 1 ? 'droites' : 'droite'} ${sorte}${n > 1 ? 's' : ''}`
  const quoi = [longues > 0 ? dire(longues, 'longue') : null, courtes > 0 ? dire(courtes, 'courte') : null].filter((x) => x !== null)
  return { longues, courtes, phrase: quoi.length > 0 ? `Il manque ${quoi.join(' et ')} dans la caisse.` : null }
}

type Hauteur = 'ok' | 'en-l-air' | 'deja-en-haut' | 'deja-en-bas'

/** Règle de hauteur : pas de courbe en l'air, on monte du sol, on descend du haut. */
function hauteurPermise(z: number, e: Element, cat: Catalogue): Hauteur {
  const genre = cat.get(e.piece)?.genre
  const enHaut = z > 1
  // En haut du pont, comme dans les idées : seules les deux droites ordinaires, chaque joint sur son pilier.
  if (genre === 'droite') return enHaut && e.piece !== 'droite-longue' && e.piece !== 'droite-courte' ? 'en-l-air' : 'ok'
  if (genre === 'courbe') return enHaut ? 'en-l-air' : 'ok'
  if (genre === 'rampe') {
    if ((e.sens ?? 1) === 1) return enHaut ? 'deja-en-haut' : 'ok'
    return enHaut ? 'ok' : 'deja-en-bas'
  }
  return 'ok'
}

function hauteursCorrectes(elements: Element[], cat: Catalogue): boolean {
  const { poses } = tracer(circuit(elements), cat)
  return elements.every((e, i) => hauteurPermise(poses[i]?.z ?? 0, e, cat) === 'ok')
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

/** Pour chaque geste (ceux de la palette, sauf avis contraire) : combien il en reste, et s'il est permis ici. */
export function possibilites(elements: Element[], inventaire: Inventaire, cat: Catalogue, illimitee = false, gestes: Geste[] = PALETTE): Possibilite[] {
  const c = circuit(elements)
  const pris = compter(c)
  const { fin } = tracer(c, cat)
  const enHaut = fin.z > 1
  const piliers = Math.max(0, appuis(inventaire) - piliersRequis(c, cat))
  const derniere = elements.at(-1)
  return gestes.map((geste) => {
    const e = geste.element
    const suite = elementsDuGeste(geste)
    const reste = Math.max(0, Math.min(...suite.map((x) => (inventaire[x.piece] ?? 0) - (pris[x.piece] ?? 0))))
    const enCaisse = Math.min(...suite.map((x) => inventaire[x.piece] ?? 0))
    const hauteur = hauteurPermise(fin.z, e, cat)
    const monte = e.piece === 'rampe' && (e.sens ?? 1) === 1
    let raison: string | null = null
    if (elements.length + suite.length > MAX_PIECES_ATELIER) raison = 'Circuit trop long'
    else if (hauteur === 'en-l-air') raison = cat.get(e.piece)?.genre === 'courbe' ? 'Pas de virage en haut du pont' : 'Pas cette pièce en haut du pont'
    else if (hauteur === 'deja-en-haut') raison = 'La voie est déjà en haut'
    else if (hauteur === 'deja-en-bas') raison = 'Il faut d’abord monter'
    else if (reste === 0) raison = enCaisse > 0 ? 'Il n’y en a plus dans la caisse' : 'Il n’y en a pas dans la caisse'
    else if (aDessin(e, cat) && derniere?.piece === 'rampe') raison = 'Pas juste après une rampe'
    else if (e.piece === 'rampe' && aDessin(derniere, cat)) raison = 'Pas de rampe après cette pièce'
    else if (monte && reste < 2) raison = 'Il faut 2 rampes pour faire un pont'
    // En haut, chaque jonction repose sur un pilier, et il en faut encore un pour redescendre.
    else if (monte && piliers < 1) raison = 'Il faut un pilier'
    else if (enHaut && piliers < (e.piece === 'rampe' ? 1 : 2)) raison = 'Il ne reste plus de pilier'
    return { geste, element: e, elements: suite, reste: illimitee ? null : reste, possible: raison === null, raison }
  })
}

export type Bilan =
  | { etat: 'vide' }
  /** Une pièce est posée à une hauteur impossible (brouillon abîmé). */
  | { etat: 'impossible' }
  | { etat: 'chevauche'; ou: { x: number; y: number } }
  /** Un pilier du pont tomberait sur la voie du dessous : la fiche refuserait ce circuit. */
  | { etat: 'pilier'; ou: { x: number; y: number } }
  /** Le pont enjambe une voie : seul un tunnel le porte là, et la caisse n'en a pas (ou plus). */
  | { etat: 'tunnel'; ou: { x: number; y: number } }
  /** Une pièce à dessin est posée contre une rampe. */
  | { etat: 'rampe'; ou: { x: number; y: number } }
  /** La route, la branche ou les arcs d'une pièce tombent sur une autre voie. */
  | { etat: 'deborde'; ou: { x: number; y: number } }
  | { etat: 'ouvert'; distance: number; deTravers: boolean; enHaut: boolean }
  | { etat: 'ferme' }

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

/** Premier endroit où deux voies se chevauchent, selon la même règle que la validation. */
function chevauchement(elements: Element[], cat: Catalogue, largeur: number): { x: number; y: number } | null {
  const pts = echantillonsDuDebut(elements, cat, largeur * 0.6)
  const n = elements.length
  const seuil = largeur * largeur
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!
    for (let j = i + 1; j < pts.length; j++) {
      const b = pts[j]!
      const d = Math.abs(a.element - b.element)
      if (d <= 1 || d >= n - 1) continue
      const dx = a.x - b.x
      const dy = a.y - b.y
      if (dx * dx + dy * dy < seuil && Math.abs(a.z - b.z) < GARDE_HAUTEUR) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    }
  }
  return null
}

/**
 * Où en est la boucle : vide, ouverte (et de combien), fermée, ou en travers d'elle-même.
 * `tunnels` : ceux de la caisse, qui seuls portent un pont au-dessus d'une voie.
 */
export function bilan(elements: Element[], cat: Catalogue, largeur: number, tol: Tolerance = TOLERANCE_DEFAUT, tunnels = Infinity): Bilan {
  if (elements.length === 0) return { etat: 'vide' }
  if (!hauteursCorrectes(elements, cat)) return { etat: 'impossible' }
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
  return { etat: 'ouvert', distance: ecart.distance, deTravers: proche && ecart.angle > tol.angle, enHaut }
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

function chercher(elements: Element[], inventaire: Inventaire, cat: Catalogue, options: OptionsCompletion, palette: Geste[]): Element[] | null {
  const { largeur } = options
  const tol = options.tol ?? TOLERANCE_DEFAUT
  const profondeur = Math.max(1, options.profondeur ?? PROFONDEUR_DEFAUT)
  let essais = Math.max(0, options.essais ?? ESSAIS_DEFAUT)

  const etat = bilan(elements, cat, largeur, tol, inventaire[PILIER_TUNNEL] ?? 0)
  if (etat.etat === 'ferme') return []
  if (etat.etat !== 'ouvert' && etat.etat !== 'vide') return null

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
  if (gestes.length === 0) return null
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
  /** Numéro de la case qui contient un point, pour une grille de côté `cote`. */
  const numero = (cx: number, cy: number) => (cx + 50000) * 100000 + cy + 50000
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
        const piliers = n.piliers + (n.z > 1 ? 1 : 0)
        if (piliers > piliersLibres) continue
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
        const cle = numero(Math.round(pose.x), Math.round(pose.y)) * 2880 + (Math.round((((pose.cap % 360) + 360) % 360) * 4) % 1440) * 2 + (pose.z > 1 ? 1 : 0)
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
  /** Cherche, pour les nœuds neufs d'un côté, ceux d'en face qui les rejoignent. */
  const rejoindre = (cote: Cote, autre: Cote, neufs: number[]): Element[] | null => {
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
            if (n.piliers + m.piliers + (n.z > 1 ? 1 : 0) > piliersLibres) continue
            paires.push({ a, b, pieces: n.prof + m.prof })
          }
        }
      }
    }
    paires.sort((p, q) => p.pieces - q.pieces || p.a - q.a || p.b - q.b)
    for (const { a, b } of paires) {
      if (verifications >= VERIFICATIONS_MAX) return null
      verifications++
      const avant = cote.aReculons ? autre : cote
      const arriere = cote.aReculons ? cote : autre
      // Une paire garde son ordre, même trouvée à reculons : ses boutons et ses creux ne se retournent pas.
      const suite = [
        ...chemin(avant, cote.aReculons ? b : a).flat(),
        ...chemin(arriere, cote.aReculons ? a : b).reverse().flatMap((g) => (g.length > 1 ? g : g.map(retourne))),
      ]
      if (elements.length + suite.length > MAX_PIECES_ATELIER) continue
      const tout = [...elements, ...suite]
      if (valider(circuit(tout), cat, caisse, { tol, largeur }).ok && !malPosee(tout, cat, largeur, true)) return suite.map((e) => ({ ...e }))
    }
    return null
  }

  // D'abord les fins les plus courtes : `total` pièces, moitié depuis le bout, moitié depuis le départ.
  const premier = Math.max(1, auMoins(axesDebut, directionFin, 0))
  for (let total = premier; total <= 2 * profondeur; total++) {
    const avant = creer(false, Math.ceil(total / 2))
    const arriere = creer(true, Math.floor(total / 2))
    for (;;) {
      if (essais <= 0 || verifications >= VERIFICATIONS_MAX) return null
      const peutAvant = avant.prof < avant.profMax && avant.front.length > 0
      const peutArriere = arriere.prof < arriere.profMax && arriere.front.length > 0
      if (!peutAvant && !peutArriere) break
      const cote = peutAvant && (!peutArriere || avant.prof <= arriere.prof) ? avant : arriere
      const autre = cote === avant ? arriere : avant
      const neufs = etendre(cote, total)
      cote.front = neufs
      const trouve = rejoindre(cote, autre, neufs)
      if (trouve) return trouve
    }
  }
  return null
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
  const droites = [...cat.values()].filter((p) => p.genre === 'droite' && p.voie && DE_LA_PALETTE.has(p.id)).sort((a, b) => (a.longueur ?? 0) - (b.longueur ?? 0))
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
