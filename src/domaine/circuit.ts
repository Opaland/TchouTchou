import type { Inventaire, TypePiece } from './pieces'

/** Position sur le plan. `cap` en degrés, sens trigonométrique, 0 = vers +x. */
export interface Pose {
  x: number
  y: number
  z: number
  cap: number
}

/**
 * Une pièce posée. `sens` : pour une courbe, 1 tourne à gauche et -1 à droite ;
 * pour une rampe, 1 monte et -1 descend.
 */
export interface Element {
  piece: string
  sens?: 1 | -1
}

export interface Circuit {
  id: string
  nom: string
  elements: Element[]
}

export type Catalogue = Map<string, TypePiece>

const RAD = Math.PI / 180
export const ORIGINE: Pose = { x: 0, y: 0, z: 0, cap: 0 }

function lisse(t: number): number {
  return t * t * (3 - 2 * t)
}

/** Pose atteinte après une fraction `t` (0 à 1) de la pièce. */
export function avancerPartiel(pose: Pose, e: Element, cat: Catalogue, t: number): Pose {
  const p = cat.get(e.piece)
  if (!p) return pose
  const c = pose.cap * RAD
  if (p.genre === 'courbe') {
    const s = e.sens ?? 1
    const r = p.rayon ?? 0
    const a = (p.angle ?? 0) * RAD * t
    return {
      x: pose.x + s * r * (Math.sin(c + s * a) - Math.sin(c)),
      y: pose.y - s * r * (Math.cos(c + s * a) - Math.cos(c)),
      z: pose.z,
      cap: pose.cap + s * (p.angle ?? 0) * t,
    }
  }
  if (p.genre === 'droite' || p.genre === 'rampe') {
    const l = (p.longueur ?? 0) * t
    const dz = p.genre === 'rampe' ? (e.sens ?? 1) * (p.hauteur ?? 0) * lisse(t) : 0
    return { x: pose.x + l * Math.cos(c), y: pose.y + l * Math.sin(c), z: pose.z + dz, cap: pose.cap }
  }
  return pose
}

export function avancer(pose: Pose, e: Element, cat: Catalogue): Pose {
  return avancerPartiel(pose, e, cat, 1)
}

export function longueurElement(e: Element, cat: Catalogue): number {
  const p = cat.get(e.piece)
  if (!p) return 0
  if (p.genre === 'courbe') return (p.rayon ?? 0) * (p.angle ?? 0) * RAD
  return p.longueur ?? 0
}

export interface Ecart {
  distance: number
  angle: number
  hauteur: number
}

export interface Trace {
  /** Pose au début de chaque élément. */
  poses: Pose[]
  fin: Pose
  ecart: Ecart
}

function angleNormalise(a: number): number {
  let r = a % 360
  if (r > 180) r -= 360
  if (r <= -180) r += 360
  return r
}

export function tracer(c: Circuit, cat: Catalogue, depart: Pose = ORIGINE): Trace {
  const poses: Pose[] = []
  let pose = depart
  for (const e of c.elements) {
    poses.push(pose)
    pose = avancer(pose, e, cat)
  }
  return {
    poses,
    fin: pose,
    ecart: {
      distance: Math.hypot(pose.x - depart.x, pose.y - depart.y),
      angle: Math.abs(angleNormalise(pose.cap - depart.cap)),
      hauteur: Math.abs(pose.z - depart.z),
    },
  }
}

export interface Point extends Pose {
  /** Indice de l'élément auquel appartient le point. */
  element: number
  /** Fraction parcourue dans l'élément. */
  t: number
}

/** Points le long de l'axe de la voie, espacés d'au plus `pas` millimètres. */
export function echantillonner(c: Circuit, cat: Catalogue, pas: number): Point[] {
  const { poses } = tracer(c, cat)
  const points: Point[] = []
  c.elements.forEach((e, i) => {
    const n = Math.max(1, Math.ceil(longueurElement(e, cat) / pas))
    const base = poses[i] ?? ORIGINE
    for (let k = 0; k < n; k++) {
      const t = k / n
      points.push({ ...avancerPartiel(base, e, cat, t), element: i, t })
    }
  })
  return points
}

export interface Emprise {
  minX: number
  minY: number
  maxX: number
  maxY: number
  largeur: number
  profondeur: number
}

export function emprise(c: Circuit, cat: Catalogue, largeurVoie = 40): Emprise {
  const pts = echantillonner(c, cat, 30)
  if (pts.length === 0) return { minX: 0, minY: 0, maxX: 0, maxY: 0, largeur: 0, profondeur: 0 }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x)
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y)
  }
  const m = largeurVoie / 2
  minX -= m; minY -= m; maxX += m; maxY += m
  return { minX, minY, maxX, maxY, largeur: maxX - minX, profondeur: maxY - minY }
}

export function compter(c: Circuit): Inventaire {
  const inv: Inventaire = {}
  for (const e of c.elements) inv[e.piece] = (inv[e.piece] ?? 0) + 1
  return inv
}

/** Nombre de jonctions en hauteur : chacune repose sur un pilier. */
export function piliersRequis(c: Circuit, cat: Catalogue): number {
  const { poses } = tracer(c, cat)
  return poses.filter((p) => p.z > 1).length
}

export function longueurTotale(c: Circuit, cat: Catalogue): number {
  return c.elements.reduce((s, e) => s + longueurElement(e, cat), 0)
}
