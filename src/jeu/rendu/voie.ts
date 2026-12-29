/** Les rails en bois : une planche à deux rainures qui suit chaque segment, et ses piliers quand elle monte. */
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { poseSur, type Segment } from '../domaine/reseau'
import { longueurElement, type Catalogue, type Pose } from '../../domaine/circuit'
import type { Color3 } from '@babylonjs/core/Maths/math.color'
import { auSol, lineaire, peinture, rouleau, U } from './outils'

/** Une coupe en travers de la voie, en millimètres : [écart à l'axe, hauteur]. */
export type Coupe = Array<[number, number]>

/** La coupe d'un rail. Les rainures sont à ±13. */
export const RAIL: Coupe = [
  [-20, 0], [-20, 10.5], [-18.8, 12], [-16.5, 12], [-15.5, 8], [-10.5, 8], [-9.5, 12], [9.5, 12], [10.5, 8], [15.5, 8], [16.5, 12], [18.8, 12], [20, 10.5], [20, 0],
]
/** Hauteur du fond des rainures, et du dessus du rail. */
export const CREUX = 8
export const DESSUS = 12
const BOIS = ['#e9bf80', '#dcab68']
const RAINURE = '#a87a45'
/** La fente sombre entre deux pièces : on voit les rails que l'on a assemblés. */
export const FENTE = '#8a6436'

/** Des sommets, des triangles, une couleur par sommet : assez pour réunir toute une voie en un seul objet. */
export interface Tissu {
  positions: number[]
  indices: number[]
  couleurs: number[]
  uvs: number[]
}
export const tissuVide = (): Tissu => ({ positions: [], indices: [], couleurs: [], uvs: [] })

/** Un point du chemin que suit la coupe. */
export interface Station {
  pose: Pose
  /** Distance le long de la voie : le fil du bois la suit. */
  s: number
  /** La couleur à cette hauteur de la coupe, calculée en lumière linéaire. */
  couleur: (hauteur: number) => Color3
  /** Décale le fil du bois d'une pièce à l'autre. */
  piece?: number
}

/** Tire la coupe le long des stations, et ajoute ce qu'elle décrit au tissu. */
export function tisser(t: Tissu, stations: Station[], coupe: Coupe, surplus = 0): void {
  const n = coupe.length
  stations.forEach(({ pose: p, s, couleur, piece = 0 }, i) => {
    const premier = t.positions.length / 3
    const c = (p.cap * Math.PI) / 180
    for (const [lat, h] of coupe) {
      t.positions.push((p.x - Math.sin(c) * lat) * U, (p.z + h + surplus) * U, (p.y + Math.cos(c) * lat) * U)
      t.uvs.push(s / 160, lat / 50 + piece * 0.37)
      const teinte = couleur(h)
      const ombre = h === 0 ? 0.55 : 1
      t.couleurs.push(teinte.r * ombre, teinte.g * ombre, teinte.b * ombre, 1)
    }
    if (i === 0) return
    const base = premier - n
    for (let k = 0; k < n - 1; k++) t.indices.push(base + k, base + k + n, base + k + 1, base + k + 1, base + k + n, base + k + n + 1)
  })
}

/** Le tissu devient un objet, dans la matière de la voie. */
export function coudre(scene: Scene, nom: string, t: Tissu): Mesh {
  const normales: number[] = []
  VertexData.ComputeNormals(t.positions, t.indices, normales)
  const data = new VertexData()
  Object.assign(data, { positions: t.positions, indices: t.indices, normals: normales, colors: t.couleurs, uvs: t.uvs })
  const mesh = new Mesh(nom, scene)
  data.applyToMesh(mesh)
  const matiere = peinture(scene, '#ffffff', { genre: 'voie' })
  matiere.backFaceCulling = false
  matiere.twoSidedLighting = true
  mesh.material = matiere
  mesh.receiveShadows = true
  return mesh
}

/** La planche du segment, entre `de` et `a` millimètres. */
export function rail(scene: Scene, seg: Segment, cat: Catalogue, de = 0, a = seg.longueur, surplus = 0, teinte?: string, teintes?: (piece: number) => string | undefined): Mesh {
  const bornes: number[] = []
  let d = 0
  for (const e of seg.elements) bornes.push((d += longueurElement(e, cat)))
  const pas = Math.max(2, Math.ceil((a - de) / 8))
  const places = Array.from({ length: pas + 1 }, (_, i) => de + ((a - de) * i) / pas)
  for (const b of bornes.slice(0, -1)) if (b > de + 2 && b < a - 2) places.push(b - 1.2, b, b + 1.2)
  places.sort((x, y) => x - y)
  const stations = places.map((s): Station => {
    const fente = bornes.some((b) => b < seg.longueur - 1 && Math.abs(b - s) < 0.1)
    const piece = Math.max(0, bornes.findIndex((b) => s <= b))
    // Sur une rampe ou un pont, le rail prend la couleur de sa hauteur, comme sur la fiche.
    const hauteur = teintes?.(piece)
    return { pose: poseSur(seg, s), s, piece, couleur: (h) => lineaire(teinte ?? (fente ? FENTE : h === CREUX ? RAINURE : (hauteur ?? BOIS[piece % 2]!))) }
  })
  const t = tissuVide()
  tisser(t, stations, RAIL, surplus)
  return coudre(scene, `rail-${seg.id}`, t)
}

/** Un pilier en bois sous la voie, tous les dix centimètres où elle est en l'air. */
export function piliers(scene: Scene, seg: Segment): Mesh[] {
  const liste: Mesh[] = []
  for (let s = 50; s < seg.longueur; s += 100) {
    const p = poseSur(seg, s)
    if (p.z < 14) continue
    const pied = auSol(p.x, p.y)
    for (const lat of [-22, 22]) {
      const c = (p.cap * Math.PI) / 180
      const x = p.x - Math.sin(c) * lat
      const y = p.y + Math.cos(c) * lat
      liste.push(rouleau(scene, peinture(scene, '#c2905a', { genre: 'bois' }), 1.4, p.z * U, { x: x * U, y: (p.z * U) / 2, z: y * U }))
    }
    liste.push(rouleau(scene, peinture(scene, '#a97f3f', { genre: 'bois' }), 6, 0.4, { x: pied.x, y: 0.2, z: pied.z }))
  }
  return liste
}
