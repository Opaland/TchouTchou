import { AIGUILLAGE_Y_A_CONFIRMER, type Inventaire, type TypePiece } from './pieces'

/** Position sur le plan. `cap` en degrés, sens trigonométrique, 0 = vers +x. */
export interface Pose {
  x: number
  y: number
  z: number
  cap: number
}

/**
 * Une pièce posée. `sens` : pour une courbe, 1 tourne à gauche et -1 à droite ;
 * pour une rampe, 1 monte et -1 descend ; pour un Y, il est pris en biais et
 * le train y passe sur la voie de gauche (1) ou de droite (-1). Sans `sens`, un Y
 * compte tout droit, posé avec son jumeau bouts larges l'un contre l'autre.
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
/** D'un bout à l'autre d'un Y, le train s'écarte de la moitié de ce qui sépare les deux voies. */
const ECART_Y = AIGUILLAGE_Y_A_CONFIRMER.entraxe / 2
const Y_UN = 'aiguillage-y'

/** Un Y pris en biais, comme dans un croisement : le train y passe deux fois, une dans chaque sens. */
export const enBiais = (e: Element | undefined): boolean => e?.sens !== undefined && (e.piece === Y_UN || e.piece === 'aiguillage-y-boutons')

const AUCUN: ReadonlySet<number> = new Set()
/**
 * Dans un croisement, le chemin repasse sur les deux Y : les rangs de ce second passage, où il n'y a plus rien à
 * poser. Au premier, le Y à un bouton vient d'abord, bouts étroits au milieu ; au second, c'est l'inverse.
 */
export function dejaPoses(elements: readonly Element[]): ReadonlySet<number> {
  if (!elements.some(enBiais)) return AUCUN
  return new Set(elements.flatMap((e, i) => (enBiais(e) && (e.piece === Y_UN) !== enBiais(elements[(i + 1) % elements.length]) ? [i] : [])))
}

/** Les rails à poser : ceux du chemin, sans compter deux fois les Y d'un croisement. */
export const nombreDeRails = (elements: readonly Element[]): number => elements.length - dejaPoses(elements).size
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
    if (enBiais(e)) {
      const d = (e.sens ?? 1) * ECART_Y
      // Aux deux bouts, les voies sont droites : le biais n'est qu'entre les deux.
      const biais = t > 0 && t < 1 ? Math.atan2(d, p.longueur ?? 0) / RAD : 0
      return { x: pose.x + l * Math.cos(c) - d * t * Math.sin(c), y: pose.y + l * Math.sin(c) + d * t * Math.cos(c), z: pose.z, cap: pose.cap + biais }
    }
    const dz = p.genre === 'rampe' ? (e.sens ?? 1) * (p.hauteur ?? 0) * lisse(t) : 0
    return { x: pose.x + l * Math.cos(c), y: pose.y + l * Math.sin(c), z: pose.z + dz, cap: pose.cap }
  }
  return pose
}

/** Le milieu d'un rail posé, où va son dessin. Celui d'un Y pris en biais est sur l'axe de la pièce, pas sur la voie du train. */
export function milieu(pose: Pose, e: Element, cat: Catalogue): Pose {
  if (!enBiais(e)) return avancerPartiel(pose, e, cat, 0.5)
  const c = pose.cap * RAD
  // Le Y à un bouton se prend par son bout large, sur l'une des deux voies ; l'autre par son bout étroit, sur l'axe.
  const d = e.piece === Y_UN ? (e.sens ?? 1) * ECART_Y : 0
  const l = (cat.get(e.piece)?.longueur ?? 0) / 2
  return { x: pose.x + l * Math.cos(c) - d * Math.sin(c), y: pose.y + l * Math.sin(c) + d * Math.cos(c), z: pose.z, cap: pose.cap }
}

export function avancer(pose: Pose, e: Element, cat: Catalogue): Pose {
  return avancerPartiel(pose, e, cat, 1)
}

export function longueurElement(e: Element, cat: Catalogue): number {
  const p = cat.get(e.piece)
  if (!p) return 0
  if (p.genre === 'courbe') return (p.rayon ?? 0) * (p.angle ?? 0) * RAD
  return enBiais(e) ? Math.hypot(p.longueur ?? 0, ECART_Y) : (p.longueur ?? 0)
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
      const { x, y, z, cap } = avancerPartiel(base, e, cat, t)
      points.push({ x, y, z, cap, element: i, t })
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
  if (c.elements.length === 0) return { minX: 0, minY: 0, maxX: 0, maxY: 0, largeur: 0, profondeur: 0 }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  const { poses } = tracer(c, cat)
  c.elements.forEach((e, i) => {
    // Les points d'`echantillonner(c, cat, 30)` ; sur une droite, ceux du milieu ne dépassent jamais ses deux bouts.
    const n = Math.max(1, Math.ceil(longueurElement(e, cat) / 30))
    const tousLes = cat.get(e.piece)?.genre === 'courbe' || enBiais(e) ? 1 : Math.max(1, n - 1)
    for (let k = 0; k < n; k += tousLes) {
      const p = avancerPartiel(poses[i]!, e, cat, k / n)
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x)
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y)
    }
  })
  const m = largeurVoie / 2
  minX -= m; minY -= m; maxX += m; maxY += m
  return { minX, minY, maxX, maxY, largeur: maxX - minX, profondeur: maxY - minY }
}

export function compter(c: Circuit): Inventaire {
  const inv: Inventaire = {}
  const deja = dejaPoses(c.elements)
  c.elements.forEach((e, i) => {
    if (!deja.has(i)) inv[e.piece] = (inv[e.piece] ?? 0) + 1
  })
  return inv
}

/** Combien d'étages on peut empiler : au-delà, l'atelier ne monte plus. */
export const PLAFOND = 3

/** L'étage d'une hauteur en millimètres : 0 au sol, puis un de plus à chaque rampe montée. */
export function etage(z: number, cat: Catalogue): number {
  const haut = cat.get('rampe')?.hauteur ?? 0
  return haut > 0 ? Math.round(z / haut) : 0
}

/** Les piliers d'un pont : sous chaque jonction en hauteur, autant de piliers empilés que d'étages. */
export function piliersRequis(c: Circuit, cat: Catalogue): number {
  return tracer(c, cat).poses.reduce((s, p) => s + Math.max(0, etage(p.z, cat)), 0)
}

/** La voie posée au sol : dans un croisement, le chemin repasse sur les deux Y, qui ne se comptent qu'une fois. */
export function longueurDeVoie(c: Circuit, cat: Catalogue): number {
  const deja = dejaPoses(c.elements)
  return c.elements.reduce((s, e, i) => (deja.has(i) ? s : s + longueurElement(e, cat)), 0)
}

/** Le chemin du train sur un tour. */
export function longueurTotale(c: Circuit, cat: Catalogue): number {
  return c.elements.reduce((s, e) => s + longueurElement(e, cat), 0)
}
