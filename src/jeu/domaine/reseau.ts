/**
 * Le réseau de rails du jeu : des nœuds, des segments faits des vraies pièces, et des aiguillages là où
 * un côté d'un nœud porte deux voies. Millimètres et degrés. Pur, sans interface.
 */
import { avancerPartiel, longueurElement, type Catalogue, type Element, type Pose } from '../../domaine/circuit'

export type Cote = 'avant' | 'arriere'

export interface DefSegment {
  id: string
  de: string
  /** De quel côté du nœud de départ la voie s'en va : dans son cap, ou à l'opposé. */
  cote: Cote
  vers: string
  elements: Element[]
}

export interface DefReseau {
  /** Le nœud posé à l'origine, cap 0 ; le premier segment doit en partir. */
  depart: string
  segments: DefSegment[]
}

export interface Extremite {
  noeud: string
  cote: Cote
}

export interface PointVoie extends Pose {
  /** Distance depuis le début du segment. */
  d: number
  /** Vrai sur une rampe ou un pont : à dessiner sur des piliers. */
  pont: boolean
}

export interface Segment {
  id: string
  de: Extremite
  vers: Extremite
  longueur: number
  points: PointVoie[]
  elements: Element[]
}

/** Le bout d'un segment posé contre un nœud. */
export interface Bout {
  segment: string
  bout: 'debut' | 'fin'
}

export interface Noeud {
  id: string
  pose: Pose
  avant: Bout[]
  arriere: Bout[]
}

export interface Reseau {
  segments: Map<string, Segment>
  noeuds: Map<string, Noeud>
}

/** Écart toléré quand deux voies se rejoignent : le même jeu que les circuits de l'application. */
export const JEU_JONCTION = { distance: 8, angle: 3 }
const PAS = 8

const ecartAngle = (a: number, b: number) => {
  const d = (((a - b) % 360) + 360) % 360
  return d > 180 ? 360 - d : d
}

export const oppose = (c: Cote): Cote => (c === 'avant' ? 'arriere' : 'avant')

function tracerSegment(depart: Pose, elements: Element[], cat: Catalogue): { points: PointVoie[]; fin: Pose; longueur: number } {
  const points: PointVoie[] = []
  let pose = depart
  let d = 0
  for (const e of elements) {
    const l = longueurElement(e, cat)
    if (!(l > 0)) throw new Error(`Pièce sans longueur : ${e.piece}`)
    const rampe = cat.get(e.piece)?.genre === 'rampe'
    const n = Math.max(1, Math.ceil(l / PAS))
    for (let k = 0; k < n; k++) {
      const p = avancerPartiel(pose, e, cat, k / n)
      points.push({ ...p, d: d + (l * k) / n, pont: rampe || p.z > 1 })
    }
    pose = avancerPartiel(pose, e, cat, 1)
    d += l
  }
  points.push({ ...pose, d, pont: pose.z > 1 })
  return { points, fin: pose, longueur: d }
}

export function construireReseau(def: DefReseau, cat: Catalogue): Reseau {
  const noeuds = new Map<string, Noeud>()
  const segments = new Map<string, Segment>()
  noeuds.set(def.depart, { id: def.depart, pose: { x: 0, y: 0, z: 0, cap: 0 }, avant: [], arriere: [] })
  for (const s of def.segments) {
    const de = noeuds.get(s.de)
    if (!de) throw new Error(`${s.id} part d’un nœud inconnu : ${s.de}`)
    const depart = { ...de.pose, cap: de.pose.cap + (s.cote === 'arriere' ? 180 : 0) }
    const { points, fin, longueur } = tracerSegment(depart, s.elements, cat)
    let vers = noeuds.get(s.vers)
    let coteFin: Cote = 'arriere'
    if (!vers) {
      vers = { id: s.vers, pose: { ...fin }, avant: [], arriere: [] }
      noeuds.set(s.vers, vers)
    } else {
      const distance = Math.hypot(fin.x - vers.pose.x, fin.y - vers.pose.y, fin.z - vers.pose.z)
      // Arrivée en `fin`, la voie repart du nœud en arrière.
      const retour = fin.cap + 180
      const avant = ecartAngle(retour, vers.pose.cap)
      const arriere = ecartAngle(retour, vers.pose.cap + 180)
      if (distance > JEU_JONCTION.distance || Math.min(avant, arriere) > JEU_JONCTION.angle) {
        throw new Error(`${s.id} ne rejoint pas ${s.vers} : ${distance.toFixed(1)} mm, ${Math.min(avant, arriere).toFixed(1)}°`)
      }
      coteFin = avant <= arriere ? 'avant' : 'arriere'
    }
    de[s.cote].push({ segment: s.id, bout: 'debut' })
    vers[coteFin].push({ segment: s.id, bout: 'fin' })
    segments.set(s.id, { id: s.id, de: { noeud: s.de, cote: s.cote }, vers: { noeud: s.vers, cote: coteFin }, longueur, points, elements: s.elements })
  }
  return { segments, noeuds }
}

/** La pose à `s` millimètres du début du segment. */
export function poseSur(seg: Segment, s: number): Pose {
  const p = seg.points
  const x = Math.min(seg.longueur, Math.max(0, s))
  let bas = 0
  let haut = p.length - 1
  while (haut - bas > 1) {
    const m = (bas + haut) >> 1
    if (p[m]!.d <= x) bas = m
    else haut = m
  }
  const a = p[bas]!
  const b = p[haut]!
  const t = b.d > a.d ? (x - a.d) / (b.d - a.d) : 0
  let dcap = (b.cap - a.cap) % 360
  if (dcap > 180) dcap -= 360
  if (dcap < -180) dcap += 360
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, cap: a.cap + dcap * t }
}

/** Un aiguillage : un côté d'un nœud qui porte plusieurs voies. */
export interface Aiguillage {
  id: string
  noeud: string
  cote: Cote
  voies: Bout[]
}

export const cleAiguillage = (noeud: string, cote: Cote) => `${noeud}:${cote}`

export function aiguillages(r: Reseau): Aiguillage[] {
  const liste: Aiguillage[] = []
  for (const n of r.noeuds.values()) {
    for (const cote of ['avant', 'arriere'] as const) {
      if (n[cote].length > 1) liste.push({ id: cleAiguillage(n.id, cote), noeud: n.id, cote, voies: n[cote] })
    }
  }
  return liste
}
