/**
 * « Transforme-le » : depuis un circuit monté, un autre qui laisse le plus de rails en place.
 *
 * Un rail est resté en place quand c'est la même sorte, au même endroit, à la même hauteur, et dans le même sens : les
 * boutons regardent du même côté, sinon l'enfant doit le soulever pour le retourner. Le nouveau circuit se pose où l'on
 * veut sur le tapis, tourné comme on veut : on cherche la pose qui fait tomber le plus de ses rails sur les anciens.
 */
import { avancer, compter, dejaPoses, emprise, milieu, nombreDeRails, tracer, type Catalogue, type Circuit, type Element, type Pose } from './circuit'
import { decoder, encoder } from './partage'
import { poser as posePiece, tientIci, type Piece, type PoseCircuit } from './piece'
import type { Inventaire } from './pieces'
import { MIROIR, RETOUR, signature, traduire } from './signature'
import { ECART_JUMEAUX, proposer, squelette, type OptionsSolveur } from './solveur'
import { appuisPoses, appuisRequis, type Appui } from './validation'

/** Deux rails sont au même endroit sous ces écarts : le bois a du jeu. En millimètres et en degrés. */
const JEU = 30
const JEU_CAP = 6
interface Rail {
  rang: number
  piece: string
  x: number
  y: number
  z: number
  /** Cap à l'entrée et à la sortie : il dit où regardent les boutons, et de quel côté tourne une courbe. */
  entree: number
  sortie: number
}

/** Les rails d'un circuit, là où ils sont posés ; dans un croisement, chaque Y une seule fois. */
function rails(elements: readonly Element[], cat: Catalogue, trous: readonly number[] = []): Rail[] {
  const { poses } = tracer({ id: '', nom: '', elements: elements as Element[] }, cat)
  const deja = dejaPoses(elements)
  return elements.flatMap((e, rang) => {
    if (deja.has(rang) || trous.includes(rang)) return []
    const pose = poses[rang]!
    const m = milieu(pose, e, cat)
    return [{ rang, piece: e.piece, x: m.x, y: m.y, z: m.z, entree: pose.cap, sortie: avancer(pose, e, cat).cap }]
  })
}

const ecartCap = (a: number, b: number) => Math.abs((((a - b) % 360) + 540) % 360 - 180)

function tourner(x: number, y: number, degres: number): [number, number] {
  const a = (degres * Math.PI) / 180
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
}

/** La pose d'un point du second circuit, une fois celui-ci posé à `origine` dans le repère du premier. */
function placer(p: { x: number; y: number }, origine: Pose): [number, number] {
  const [x, y] = tourner(p.x, p.y, origine.cap)
  return [x + origine.x, y + origine.y]
}

export interface Superposition {
  /** Où commence le second circuit, dans le repère du premier : `tracer(b, cat, origine)` le pose là. */
  origine: Pose
  /** Les rails restés en place : [rang dans le premier, rang dans le second]. */
  paires: Array<[number, number]>
}

const CASE = 50
/** Une case du tapis, en un seul nombre : 1 000 cases de côté suffisent à 50 m. */
const caseDe = (i: number, j: number) => (i + 500) * 1000 + j + 500

/** Où le circuit monté est posé dans « Ma pièce ». */
export interface Place {
  piece: Piece
  largeurVoie: number
  pose: PoseCircuit
}

/** Où tombe dans la pièce un second circuit qui commence à `origine` dans le repère du premier, posé en `pose`. */
export function poseDansLaPiece(pose: PoseCircuit, origine: Pose): PoseCircuit {
  return { ...posePiece(origine, pose), rotation: (((pose.rotation - origine.cap) % 360) + 360) % 360 }
}

/** La pose du second circuit qui laisse le plus de rails du premier à leur place, parmi celles que `admise` accepte. */
export function superposer(a: readonly Element[], b: readonly Element[], cat: Catalogue, trous: readonly number[] = [], admise?: (origine: Pose) => boolean): Superposition {
  const anciens = rails(a, cat, trous)
  const neufs = rails(b, cat)
  const grille = new Map<number, Rail[]>()
  for (const r of anciens) {
    const cle = caseDe(Math.floor(r.x / CASE), Math.floor(r.y / CASE))
    const casier = grille.get(cle)
    if (casier) casier.push(r)
    else grille.set(cle, [r])
  }
  const paires = (origine: Pose) => {
    const pris = new Set<number>()
    const trouvees: Array<[number, number]> = []
    for (const n of neufs) {
      const [x, y] = placer(n, origine)
      const i = Math.floor(x / CASE)
      const j = Math.floor(y / CASE)
      cherche: for (let di = -1; di <= 1; di++) {
        for (let dj = -1; dj <= 1; dj++) {
          for (const r of grille.get(caseDe(i + di, j + dj)) ?? []) {
            if (r.piece !== n.piece || pris.has(r.rang) || Math.abs(r.z - n.z) > JEU || Math.hypot(r.x - x, r.y - y) > JEU) continue
            if (ecartCap(r.entree, n.entree + origine.cap) > JEU_CAP || ecartCap(r.sortie, n.sortie + origine.cap) > JEU_CAP) continue
            pris.add(r.rang)
            trouvees.push([r.rang, n.rang])
            break cherche
          }
        }
      }
    }
    return trouvees
  }
  // Chaque rail de même sorte, à la même hauteur, désigne la pose qui met l'autre sur lui : toutes sont relevées, rangées
  // par case. Une pose ne garde pas plus de rails qu'il n'y en a pour la désigner, sa case et les voisines comprises : on
  // essaie les plus désignées d'abord, et on s'arrête dès que les suivantes ne peuvent plus faire mieux.
  const poses = new Map<number, Map<number, { origine: Pose; voix: number }>>()
  for (const n of neufs) {
    for (const r of anciens) {
      if (r.piece !== n.piece || Math.abs(r.z - n.z) > JEU) continue
      const cap = r.entree - n.entree
      const tour = Math.round((((cap % 360) + 360) % 360) / JEU_CAP) % (360 / JEU_CAP)
      const [x, y] = tourner(n.x, n.y, cap)
      const origine = { x: r.x - x, y: r.y - y, z: 0, cap }
      const cle = caseDe(Math.round(origine.x / JEU), Math.round(origine.y / JEU))
      let cases = poses.get(tour)
      if (!cases) poses.set(tour, (cases = new Map()))
      const deja = cases.get(cle)
      if (deja) deja.voix++
      else cases.set(cle, { origine, voix: 1 })
    }
  }
  const candidates: Array<{ origine: Pose; auPlus: number }> = []
  for (const cases of poses.values()) {
    for (const [cle, { origine }] of cases) {
      let auPlus = 0
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) auPlus += cases.get(cle + di * 1000 + dj)?.voix ?? 0
      candidates.push({ origine, auPlus })
    }
  }
  candidates.sort((a, b) => b.auPlus - a.auPlus)
  let meilleur: Superposition = { origine: { x: 0, y: 0, z: 0, cap: 0 }, paires: [] }
  for (const { origine, auPlus } of candidates) {
    if (auPlus <= meilleur.paires.length || meilleur.paires.length === Math.min(anciens.length, neufs.length)) break
    const trouvees = paires(origine)
    if (trouvees.length > meilleur.paires.length && (admise?.(origine) ?? true)) meilleur = { origine, paires: trouvees }
  }
  return meilleur
}

/** Un geste du guide : un rail, ou un appui du pont. */
export interface Geste {
  genre: 'enlever' | 'poser'
  /** La sorte du rail, ou `pilier` / `tunnel` pour un appui. */
  piece: string
  /** Le rang du rail : dans le circuit monté pour `enlever`, dans le nouveau pour `poser`. Pour un appui, celui de sa jonction. */
  rang: number
  /** Pour un appui : sa place dans le repère du circuit monté, et ses piliers empilés. */
  appui?: { x: number; y: number; etages: number }
}

export interface Transformation {
  /** Le nouveau circuit, tel qu'on le monte. */
  circuit: Circuit
  origine: Pose
  /** Les rangs, dans le circuit monté, des rails à laisser ; `restes` : les mêmes, dans le nouveau. */
  gardes: number[]
  restes: number[]
  enlever: number[]
  poser: number[]
  pas: Geste[]
}

/** Les quatre façons de monter un même tracé : tel quel, en miroir, boutons dans l'autre sens, et les deux. */
function variantes(c: Circuit): Element[][] {
  const code = encoder(c)
  const retour = traduire([...code].reverse().join(''), RETOUR)
  return [...new Set([code, traduire(code, MIROIR), retour, traduire(retour, MIROIR)])].flatMap((x) => {
    const elements = decoder(x)
    return elements ? [elements] : []
  })
}

export function tientDansLaCaisse(elements: readonly Element[], inv: Inventaire): boolean {
  const deja = dejaPoses(elements)
  const pris: Inventaire = {}
  return elements.every((e, i) => {
    if (deja.has(i)) return true
    pris[e.piece] = (pris[e.piece] ?? 0) + 1
    return pris[e.piece]! <= (inv[e.piece] ?? 0)
  })
}

/** Les appuis à enlever et à poser : ceux qui ne sont pas au même endroit, de la même sorte et de la même hauteur. */
function changerDAppuis(avant: Appui[], apres: Appui[], origine: Pose) {
  const places = apres.map((s) => {
    const [x, y] = placer(s, origine)
    return { ...s, x, y }
  })
  const restants = [...avant]
  const nouveaux = places.filter((s) => {
    const i = restants.findIndex((r) => r.par === s.par && r.etages === s.etages && Math.hypot(r.x - s.x, r.y - s.y) <= JEU)
    if (i >= 0) restants.splice(i, 1)
    return i < 0
  })
  const geste = (genre: Geste['genre']) => (s: Appui): Geste => ({ genre, piece: s.par, rang: s.rang, appui: { x: s.x, y: s.y, etages: s.par === 'pilier' ? s.etages : 1 } })
  return { otes: restants.map(geste('enlever')), mis: nouveaux.map(geste('poser')) }
}

function gestes(depart: Circuit, arrivee: Circuit, { origine, paires }: Superposition, cat: Catalogue, inv: Inventaire, appuis: Inventaire, trous: readonly number[]): Transformation {
  const gardes = paires.map(([i]) => i).sort((a, b) => a - b)
  const restes = paires.map(([, j]) => j).sort((a, b) => a - b)
  const enlever = rails(depart.elements, cat, trous).map((r) => r.rang).filter((i) => !gardes.includes(i))
  const n = arrivee.elements.length
  const aMettre = rails(arrivee.elements, cat).map((r) => r.rang).filter((j) => !restes.includes(j))
  // Juste après un rail resté en place : chaque rail posé touche alors un rail déjà là.
  const debut = restes.find((j) => !restes.includes((j + 1) % n)) ?? n - 1
  const poser = aMettre.sort((a, b) => ((a - debut - 1 + n) % n) - ((b - debut - 1 + n) % n))
  const { otes, mis } = changerDAppuis(appuisPoses(depart, cat, appuis), appuisPoses(arrivee, cat, inv), origine)
  const poses: Geste[] = poser.map((rang) => ({ genre: 'poser', piece: arrivee.elements[rang]!.piece, rang }))
  for (const a of mis) {
    // Juste avant le premier rail posé qui s'y appuie ; sous des rails restés en place, avant tous les autres.
    const k = poses.findIndex((p) => !p.appui && (p.rang === a.rang || p.rang === (a.rang + n - 1) % n))
    poses.splice(Math.max(0, k), 0, a)
  }
  return {
    circuit: arrivee,
    origine,
    gardes,
    restes,
    enlever,
    poser,
    pas: [...enlever.map((rang): Geste => ({ genre: 'enlever', piece: depart.elements[rang]!.piece, rang })), ...otes, ...poses],
  }
}

/** Le plus de rails qu'on puisse espérer garder : sorte par sorte, le plus petit des deux comptes. */
function auMieux(a: readonly Rail[], b: readonly Rail[]): number {
  const libres: Inventaire = {}
  for (const r of a) libres[r.piece] = (libres[r.piece] ?? 0) + 1
  return b.reduce((s, r) => ((libres[r.piece] ?? 0) > 0 ? (libres[r.piece]!--, s + 1) : s), 0)
}

/** Le même dessin, à la même taille, même fait d'autres rails : sur le tapis, on ne verrait aucune différence. */
function jumeaux(a: Circuit, b: Circuit, cat: Catalogue): boolean {
  if (signature(a) === signature(b)) return true
  if (squelette(a) !== squelette(b)) return false
  const cotes = (c: Circuit) => {
    const e = emprise(c, cat)
    return [Math.min(e.largeur, e.profondeur), Math.max(e.largeur, e.profondeur)]
  }
  return cotes(a).every((x, i) => Math.abs(x - cotes(b)[i]!) < ECART_JUMEAUX)
}

/**
 * Parmi les circuits proposés, celui qui garde le plus de rails en place, puis celui qui demande le moins de gestes.
 * Le même dessin que celui qui est monté ne compte pas, ni un montage que la caisse ne permet pas. `null` : aucun ne
 * garde un seul rail. `appuis` : la caisse avec laquelle le guide a réparti les appuis du circuit monté.
 * `trous` : les rangs des rails introuvables au montage, qui ne sont pas sur le tapis.
 */
export function transformer(depart: Circuit, candidats: readonly Circuit[], inv: Inventaire, cat: Catalogue, appuis: Inventaire = inv, trous: readonly number[] = [], place?: Place): Transformation | null {
  let meilleur: { circuit: Circuit; pose: Superposition; gestes: number } | null = null
  const anciens = rails(depart.elements, cat, trous)
  for (const candidat of candidats) {
    if (jumeaux(depart, candidat, cat)) continue
    for (const elements of variantes(candidat)) {
      if (!tientDansLaCaisse(elements, inv)) continue
      const neufs = rails(elements, cat)
      // Inutile de chercher la pose d'un montage qui ne peut pas faire mieux que celui qu'on a.
      const espoir = auMieux(anciens, neufs)
      const total = anciens.length + neufs.length
      if (meilleur && (espoir < meilleur.pose.paires.length || (espoir === meilleur.pose.paires.length && total - 2 * espoir >= meilleur.gestes))) continue
      const ici = place && ((origine: Pose) => tientIci({ id: '', nom: '', elements }, cat, place.piece, place.largeurVoie, poseDansLaPiece(place.pose, origine)))
      const pose = superposer(depart.elements, elements, cat, trous, ici)
      const garde = pose.paires.length
      if (garde === 0) continue
      const code = encoder({ ...candidat, elements })
      const circuit = code === encoder(candidat) ? candidat : { id: `transforme-${code}`, nom: candidat.nom, elements }
      const n = total - 2 * garde
      if (!meilleur || garde > meilleur.pose.paires.length || (garde === meilleur.pose.paires.length && n < meilleur.gestes)) meilleur = { circuit, pose, gestes: n }
    }
  }
  return meilleur && gestes(depart, meilleur.circuit, meilleur.pose, cat, inv, appuis, trous)
}

/** Le nombre de circuits demandés au solveur : parmi eux se choisit le plus proche. */
const PROPOSITIONS = 24

/** La caisse, qui compte au moins les rails et les appuis posés sur le tapis. */
export function caisseAvecLeTapis(depart: Circuit, inv: Inventaire, cat: Catalogue, appuis: Inventaire, trous: readonly number[]): Inventaire {
  const caisse = { ...inv }
  const surLeTapis: Inventaire = compter(depart)
  for (const r of trous) {
    const id = depart.elements[r]?.piece
    if (id && !dejaPoses(depart.elements).has(r)) surLeTapis[id] = (surLeTapis[id] ?? 0) - 1
  }
  for (const [id, n] of [...Object.entries(surLeTapis), ...Object.entries(appuisRequis(depart, cat, appuis))]) caisse[id] = Math.max(caisse[id] ?? 0, n)
  return caisse
}

/**
 * La recherche entière : des circuits de la caisse, à peu près de la taille de celui qui est monté (sinon il faudrait
 * sortir toute la caisse), puis le plus proche. S'il n'y en a aucun de cette taille, de n'importe laquelle.
 * La caisse compte au moins les rails et les appuis qui sont sur le tapis : un circuit reçu par lien n'en a pas d'autre.
 * `appuis` : la caisse supposée par le guide (le tunnel d'un coffret courant quand rien n'est saisi).
 */
export function chercherTransformation(depart: Circuit, inv: Inventaire, cat: Catalogue, options: OptionsSolveur, appuis: Inventaire = inv, trous: readonly number[] = [], place?: Place): Transformation | null {
  const caisse = caisseAvecLeTapis(depart, inv, cat, appuis, trous)
  const chercher = (taille?: number) => {
    const lot = proposer(caisse, cat, { ...options, nombre: PROPOSITIONS, taille })
    return transformer(depart, lot.map((p) => p.circuit), caisse, cat, appuis, trous, place)
  }
  return chercher(nombreDeRails(depart.elements)) ?? chercher()
}
