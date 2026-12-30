/**
 * Le croisement en Y, montré par Cédric le 29/12/2026 : deux Y emboîtés par leur bout étroit, deux voies côte à
 * côte de chaque côté. Dans un Y, le train ne va pas tout droit : celui qui arrive à droite ressort à gauche, et
 * inversement. Deux trains venus en face changent donc forcément de voie, l'un après l'autre.
 *
 * Ici, chaque côté se referme par une boucle : le tout fait une seule voie, qui passe deux fois sur les Y.
 * `enCircuit` la dit dans les mots de l'application : la suite des rails du chemin, les deux Y y venant deux fois.
 * Millimètres et degrés. Pur, sans interface.
 */
import { avancer, avancerPartiel, longueurElement, type Catalogue, type Circuit, type Element, type Pose } from './circuit'
import { VITESSES } from './conduite'
import { avancerDeuxTrains, encombrement, placerDeuxTrains, type EtatDeuxTrains, type TrainEnVoie } from './deux-trains'
import { AIGUILLAGE_Y_A_CONFIRMER, type Inventaire } from './pieces'
import { signature } from './signature'
import { LARGEUR_VOIE, seCroise, seRejoignent } from './validation'

/** Le nom du circuit, parmi les idées et sur sa fiche. */
export const NOM_CROISEMENT = 'Le croisement'

const GRANDE = 'courbe-grande'
const PETITE = 'courbe-petite'
/** Bout étroit à un bouton : il se pose à gauche, ses deux creux vers l'extérieur. */
export const Y_GAUCHE = 'aiguillage-y'
/** Bout étroit à un creux : il se pose à droite, ses deux boutons vers l'extérieur. */
export const Y_DROIT = 'aiguillage-y-boutons'
/**
 * Un Y finit par deux creux, ou par deux boutons. Des rails ordinaires ont un bouton d'un côté et un creux de
 * l'autre : une boucle qui part d'un Y et y revient a besoin d'une mini-droite, et d'une seule, pour s'emboîter.
 */
const MINI_GAUCHE = 'droite-54-tenons'
const MINI_DROITE = 'droite-54-trous'
const DROITES = ['droite-240', 'droite-longue', 'droite-courte', 'droite-108', 'droite-72']

/** Voie côte à côte, au moins, devant chaque Y : un train y attend pendant que l'autre passe. */
const COTE_A_COTE = 140
/** Un demi-tour et un huitième, puis un huitième dans l’autre sens : en grandes courbes. */
const COURBES_RETOUR = 5
const COURBES_FIN = 1
/** Les meilleures boucles de chaque côté, essayées deux à deux. */
const RETENUES = 120

/** Une boucle : la voie du haut, le grand virage, une droite en biais, une courbe, la voie du bas. */
interface Boucle {
  haut: string[]
  /** Des droites au milieu du grand virage : seulement quand aucune boucle ne revient sans elles. */
  travers: string[]
  biais: string[]
  bas: string[]
  /** De combien la boucle manque les Y, le long de la voie et en travers. Une boucle vide n'en manque rien. */
  dx: number
  dy: number
  note: number
}

/** Un bout de voie du chemin des trains. Sans pièce : la traversée des deux Y. */
export interface Morceau {
  element: Element | null
  depart: Pose
  longueur: number
}

export interface Croisement {
  /** Dans l'ordre où un train le parcourt : les Y, la boucle de droite, les Y, la boucle de gauche. */
  chemin: Morceau[]
  tour: number
  /** Les deux passages sur les Y : début et fin, le long du chemin. */
  passages: [[number, number], [number, number]]
  /** Les boucles, de la voie du haut à celle du bas. */
  gauche: Element[]
  droite: Element[]
  besoin: Inventaire
  /** Demi-longueur du croisement : d'un bout étroit à l'autre bout large. */
  demi: number
}

function compte(ids: string[]): Inventaire {
  const n: Inventaire = {}
  for (const id of ids) n[id] = (n[id] ?? 0) + 1
  return n
}

/** Tous les assortiments d'au plus `max` droites, le vide compris. */
function assortiments(ids: string[], max: number): string[][] {
  if (ids.length === 0 || max === 0) return [[]]
  const [id, ...autres] = ids as [string, ...string[]]
  const sortie: string[][] = []
  for (let n = 0; n <= max; n++) for (const suite of assortiments(autres, max - n)) sortie.push([...Array<string>(n).fill(id), ...suite])
  return sortie
}

/** Les pièces d'une boucle, dans l'ordre. `sens` : -1 à droite des Y, 1 à gauche, où elle est vue en miroir. */
function elementsDe(b: Boucle, sens: 1 | -1, courbes: (sens: 1 | -1, n: number) => Element[]): Element[] {
  const droites = (ids: string[]) => ids.map((piece) => ({ piece }))
  const virage = b.travers.length > 0 ? [...courbes(sens, 2), ...droites(b.travers), ...courbes(sens, COURBES_RETOUR - 2)] : courbes(sens, COURBES_RETOUR)
  return [...droites(b.haut), ...virage, ...droites(b.biais), ...courbes(sens === 1 ? -1 : 1, COURBES_FIN), ...droites(b.bas)]
}

const enGrandes = (sens: 1 | -1, n: number): Element[] => Array.from({ length: n }, () => ({ piece: GRANDE, sens }))

/** Les boucles qui repartent de la voie du haut et reviennent, à 8 mm près, dans celle du bas. `large` : avec des droites au milieu du virage. */
function boucles(cat: Catalogue, mini: string, manque: (ids: string[]) => number, large: boolean): Boucle[] {
  const long = (ids: string[]) => ids.reduce((s, id) => s + (cat.get(id)?.longueur ?? 0), 0)
  const ids = DROITES.filter((id) => (cat.get(id)?.longueur ?? 0) > 0)
  const { entraxe } = AIGUILLAGE_Y_A_CONFIRMER
  // Sans aucune droite, où finit la boucle ? Chaque droite la décale ensuite d'autant.
  const nue = elementsDe({ haut: [], travers: [], biais: [], bas: [], dx: 0, dy: 0, note: 0 }, -1, enGrandes).reduce((p, e) => avancer(p, e, cat), { x: 0, y: 0, z: 0, cap: 0 })
  const biais45 = ((180 + nue.cap + (cat.get(GRANDE)?.angle ?? 45)) * Math.PI) / 180
  // Le virage doit ramener le train droit vers les Y : avec d'autres angles de courbe, cette forme n'existe pas.
  if (Math.abs(nue.cap + 180) > 1) return []
  const avecMini = (liste: string[][]) => liste.flatMap((l) => [{ l, mini: false }, { l: [...l, mini], mini: true }])
  const hauts = avecMini(assortiments(ids, 5)).map((h) => ({ ...h, d: long(h.l) }))
  const bas = avecMini(assortiments(ids, 2)).map((b) => ({ ...b, d: long(b.l) })).filter((b) => b.d >= COTE_A_COTE)
  const sortie: Boucle[] = []
  const traverses = large ? assortiments(ids, 2).filter((t) => t.length > 0) : [[]]
  for (const b of avecMini(assortiments(ids, 3))) {
    const d = long(b.l)
    const recul = nue.x - d * Math.abs(Math.cos(biais45))
    for (const t of traverses) {
      const dy = nue.y - long(t) + d * Math.abs(Math.sin(biais45)) + entraxe
      if (!seRejoignent(Math.abs(dy))) continue
      for (const v of bas) {
        if (b.mini && v.mini) continue
        for (const h of hauts) {
          // Une mini-droite, et une seule.
          if (Number(b.mini) + Number(v.mini) + Number(h.mini) !== 1) continue
          const dx = h.d + recul - v.d
          const ecart = Math.hypot(dx, dy)
          if (!seRejoignent(ecart)) continue
          const pieces = [...h.l, ...t, ...b.l, ...v.l]
          sortie.push({ haut: h.l, travers: t, biais: b.l, bas: v.l, dx, dy, note: 1000 * manque(pieces) + 4 * ecart + 6 * pieces.length + (h.d + v.d) / 40 })
        }
      }
    }
  }
  return sortie.sort((x, y) => x.note - y.note)
}

const piecesDe = (b: Boucle) => [...b.haut, ...b.travers, ...b.biais, ...b.bas]

/** Les deux boucles qui vont le mieux ensemble, `null` s'il n'y en a pas : elles se referment chacune, et à elles deux. */
function choisir(cat: Catalogue, manque: (ids: string[]) => number, large: boolean): { g: Boucle; d: Boucle; note: number } | null {
  // Le dessin ne se chevauche pas : une boucle est jugée comme une voie ordinaire, une fois pour toutes.
  const saines = (mini: string) => {
    const gardees: Boucle[] = []
    for (const b of boucles(cat, mini, manque, large)) {
      if (!seCroise({ id: '', nom: '', elements: elementsDe(b, -1, enGrandes) }, cat, LARGEUR_VOIE)) gardees.push(b)
      if (gardees.length >= RETENUES) break
    }
    return gardees
  }
  const aDroite = saines(MINI_DROITE)
  const aGauche = saines(MINI_GAUCHE)
  let choix: { g: Boucle; d: Boucle; note: number } | null = null
  for (const d of aDroite) {
    for (const g of aGauche) {
      // Ensemble, il manque au moins autant de pièces qu'à chacune : passé la meilleure note, rien ne fera mieux.
      if (choix && d.note + g.note >= choix.note) break
      // Le chemin fait les deux boucles à la suite : leurs jeux s'ajoutent, et lui aussi doit se refermer.
      if (!seRejoignent(Math.hypot(d.dx - g.dx, d.dy + g.dy))) continue
      // Les notes comptent déjà ce qui manque à chaque boucle seule ; ici, ce qui manque aux deux ensemble.
      const seules = 1000 * (manque(piecesDe(d)) + manque(piecesDe(g)))
      const note = d.note + g.note - seules + 1000 * manque([...piecesDe(d), ...piecesDe(g)])
      if (!choix || note < choix.note) choix = { g, d, note }
    }
  }
  return choix
}

/**
 * Le croisement que cette caisse peut monter ; s'il lui manque des pièces, celui où il en manque le moins.
 * `null` quand, avec ces longueurs de rails, aucune boucle ne revient dans les Y.
 */
export function croisement(cat: Catalogue, inv: Inventaire): Croisement | null {
  const manque = (ids: string[]) => Object.entries(compte(ids)).reduce((s, [id, n]) => s + Math.max(0, n - (inv[id] ?? 0)), 0)
  const choix = choisir(cat, manque, false) ?? choisir(cat, manque, true)
  if (!choix) return null

  // Les grandes courbes d'abord ; deux petites font une grande, s'il en manque.
  let grandes = inv[GRANDE] ?? 0
  let petites = inv[PETITE] ?? 0
  const memeAngle = Math.abs(2 * (cat.get(PETITE)?.angle ?? 0) - (cat.get(GRANDE)?.angle ?? 0)) < 0.1
  const courbes = (sens: 1 | -1, n: number): Element[] =>
    Array.from({ length: n }).flatMap(() => {
      if (grandes > 0 || petites < 2 || !memeAngle) {
        grandes--
        return [{ piece: GRANDE, sens }]
      }
      petites -= 2
      return [{ piece: PETITE, sens }, { piece: PETITE, sens }]
    })
  const droite = elementsDe(choix.d, -1, courbes)
  const gauche = elementsDe(choix.g, 1, courbes)

  const demi = Math.max(cat.get(Y_GAUCHE)?.longueur ?? 0, cat.get(Y_DROIT)?.longueur ?? 0)
  const y = AIGUILLAGE_Y_A_CONFIRMER.entraxe / 2
  const traversee = 2 * Math.hypot(demi, y)
  const biais = (Math.atan2(y, demi) * 180) / Math.PI
  const suivre = (elements: Element[], depart: Pose): Morceau[] => {
    let pose = depart
    return elements.map((element) => {
      const m = { element, depart: pose, longueur: longueurElement(element, cat) }
      pose = avancer(pose, element, cat)
      return m
    })
  }
  const chemin: Morceau[] = [
    { element: null, depart: { x: -demi, y: -y, z: 0, cap: biais }, longueur: traversee },
    ...suivre(droite, { x: demi, y, z: 0, cap: 0 }),
    { element: null, depart: { x: demi, y: -y, z: 0, cap: 180 - biais }, longueur: traversee },
    ...suivre(gauche, { x: -demi, y, z: 0, cap: 180 }),
  ]
  const tour = chemin.reduce((s, m) => s + m.longueur, 0)
  const second = chemin.slice(0, 1 + droite.length).reduce((s, m) => s + m.longueur, 0)
  return {
    chemin,
    tour,
    passages: [[0, traversee], [second, second + traversee]],
    gauche,
    droite,
    besoin: compte([Y_GAUCHE, Y_DROIT, ...droite.map((e) => e.piece), ...gauche.map((e) => e.piece)]),
    demi,
  }
}

/**
 * Le même croisement, dit comme tous les circuits : une suite de rails qui se referme. Elle suit le chemin des trains,
 * dans l'ordre où l'on monte : les deux Y, la boucle de droite, puis celle de gauche. Entre les deux boucles, le
 * chemin repasse sur les Y, sans rien à poser (`dejaPoses`).
 */
export function enCircuit(c: Croisement): Circuit {
  const elements: Element[] = [{ piece: Y_GAUCHE, sens: 1 }, { piece: Y_DROIT, sens: 1 }, ...c.droite, { piece: Y_DROIT, sens: -1 }, { piece: Y_GAUCHE, sens: -1 }, ...c.gauche]
  const circuit = { id: '', nom: NOM_CROISEMENT, elements: elements.map((e) => ({ ...e })) }
  return { ...circuit, id: signature(circuit) }
}

const modulo = (a: number, n: number) => ((a % n) + n) % n

/** Où passe le train à cette distance du départ. */
export function poseDuTrain(c: Croisement, cat: Catalogue, distance: number): Pose {
  let d = modulo(distance, c.tour)
  for (const m of c.chemin) {
    if (d < m.longueur) {
      if (m.element) return avancerPartiel(m.depart, m.element, cat, d / m.longueur)
      const a = (m.depart.cap * Math.PI) / 180
      return { ...m.depart, x: m.depart.x + d * Math.cos(a), y: m.depart.y + d * Math.sin(a) }
    }
    d -= m.longueur
  }
  return c.chemin[0]!.depart
}

/** Une locomotive et un wagon : de quoi attendre en entier sur la voie d'à côté. */
export const VEHICULES_PAR_TRAIN = 2
/** Voie laissée libre entre un train qui attend et les Y : l'autre sort juste à côté. */
const RECUL = 40
/** À cette distance des Y, un train demande le passage. */
const APPROCHE = 250
/** Au départ, le nez de chaque train est tout près : à l'arrêt déjà, on les voit face à face devant les Y. */
const DEPART = 60

export interface EtatCroisement {
  deux: EtatDeuxTrains
  /** Le train qui a le passage sur les Y ; l'autre attend. */
  passe: 0 | 1 | null
}

/** Du nez du train jusqu'aux prochains Y. */
function avantLesY(c: Croisement, t: TrainEnVoie): number {
  return Math.min(...c.passages.map(([debut]) => modulo(debut - RECUL - (t.distance + t.avant), c.tour)))
}

/** Vrai tant qu'un bout du train est sur les Y, ou assez près pour gêner l'autre. */
export function surLesY(c: Croisement, t: TrainEnVoie): boolean {
  const nez = t.distance + t.avant
  // Arrêté pile à la limite, il n'y est pas encore. La marge n'est que l'arrondi du calcul : un millimètre
  // suffisait à perdre le passage quand le nez venait d'entrer, et les deux trains se traversaient.
  return c.passages.some(([debut, fin]) => {
    const entre = modulo(nez - (debut - RECUL), c.tour)
    return entre > 1e-6 && entre < fin - debut + 2 * RECUL + t.avant + t.arriere
  })
}

/** Voie libre devant chaque train, au moins, pour presser le pas : de quoi ralentir avant d'être en vue des Y. */
const AU_LARGE = 500

/** Tout doux près des Y, où l'on regarde ; plus vite quand les deux trains sont loin dans leurs boucles. */
export function allureAuCroisement(c: Croisement, etat: EtatCroisement): number {
  const loin = etat.deux.trains.every((t) => !surLesY(c, t) && avantLesY(c, t) > AU_LARGE)
  return loin ? VITESSES.vite : VITESSES.doucement
}

/** Les deux trains au départ, chacun d'un côté des Y et tourné vers eux. */
export function placerAuCroisement(c: Croisement): EtatCroisement | null {
  const place = encombrement(VEHICULES_PAR_TRAIN)
  const deux = placerDeuxTrains(c.tour, [place, place], c.tour - RECUL - place.avant - DEPART)
  return deux && { deux, passe: null }
}

/** Fait avancer les deux trains : le premier devant les Y passe, l'autre s'arrête avant et attend son tour. */
export function avancerAuCroisement(c: Croisement, etat: EtatCroisement, vitesse: number, dt: number): EtatCroisement {
  const { trains } = etat.deux
  const reste = trains.map((t) => avantLesY(c, t)) as [number, number]
  let passe = etat.passe
  if (passe !== null && !surLesY(c, trains[passe]) && reste[passe] > APPROCHE) passe = null
  if (passe === null) {
    const premier = reste[0] <= reste[1] ? 0 : 1
    if (reste[premier] <= APPROCHE) passe = premier
  }
  const limites = reste.map((r, i) => (i === passe || surLesY(c, trains[i]!) ? Infinity : r)) as [number, number]
  return { deux: avancerDeuxTrains(etat.deux, [vitesse, vitesse], dt, limites), passe }
}
