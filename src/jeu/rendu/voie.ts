/** Les rails en bois : une planche à deux rainures qui suit chaque segment, et ses piliers quand elle monte. */
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { poseSur, type Segment } from '../domaine/reseau'
import { longueurElement, type Catalogue } from '../../domaine/circuit'
import { auSol, lineaire, peinture, rouleau, U } from './outils'

/** La coupe d'un rail, en millimètres : [écart à l'axe, hauteur]. Les rainures sont à ±13. */
const COUPE: Array<[number, number]> = [
  [-20, 0], [-20, 10.5], [-18.8, 12], [-16.5, 12], [-15.5, 8], [-10.5, 8], [-9.5, 12], [9.5, 12], [10.5, 8], [15.5, 8], [16.5, 12], [18.8, 12], [20, 10.5], [20, 0],
]
const BOIS = ['#e9bf80', '#dcab68']
const RAINURE = '#a87a45'

/** La planche du segment, entre `de` et `a` millimètres. */
export function rail(scene: Scene, seg: Segment, cat: Catalogue, de = 0, a = seg.longueur, surplus = 0, teinte?: string, teintes?: (piece: number) => string | undefined): Mesh {
  const bornes: number[] = []
  let d = 0
  for (const e of seg.elements) bornes.push((d += longueurElement(e, cat)))
  const pas = Math.max(2, Math.ceil((a - de) / 8))
  const positions: number[] = []
  const indices: number[] = []
  const couleurs: number[] = []
  const uvs: number[] = []
  const stations = Array.from({ length: pas + 1 }, (_, i) => de + ((a - de) * i) / pas)
  // Une fente sombre entre deux pièces : on voit les rails que l'on a assemblés.
  for (const b of bornes.slice(0, -1)) if (b > de + 2 && b < a - 2) stations.push(b - 1.2, b, b + 1.2)
  stations.sort((x, y) => x - y)
  const n = COUPE.length
  stations.forEach((s, i) => {
    const p = poseSur(seg, s)
    const c = (p.cap * Math.PI) / 180
    const fente = bornes.some((b) => b < seg.longueur - 1 && Math.abs(b - s) < 0.1)
    const piece = bornes.findIndex((b) => s <= b)
    COUPE.forEach(([lat, h]) => {
      const x = p.x - Math.sin(c) * lat
      const y = p.y + Math.cos(c) * lat
      positions.push(x * U, (p.z + h + surplus) * U, y * U)
      uvs.push(s / 160, lat / 50 + Math.max(0, piece) * 0.37)
      const creux = h === 8
      // Sur une rampe ou un pont, le rail prend la couleur de sa hauteur, comme sur la fiche.
      const hauteur = creux ? undefined : teintes?.(Math.max(0, piece))
      const couleur = lineaire(teinte ?? (fente ? '#8a6436' : creux ? RAINURE : (hauteur ?? BOIS[Math.max(0, piece) % 2]!)))
      const ombre = h === 0 ? 0.55 : 1
      couleurs.push(couleur.r * ombre, couleur.g * ombre, couleur.b * ombre, 1)
    })
    if (i > 0) {
      const base = (i - 1) * n
      for (let k = 0; k < n - 1; k++) indices.push(base + k, base + k + n, base + k + 1, base + k + 1, base + k + n, base + k + n + 1)
    }
  })
  const normales: number[] = []
  VertexData.ComputeNormals(positions, indices, normales)
  const data = new VertexData()
  Object.assign(data, { positions, indices, normals: normales, colors: couleurs, uvs })
  const mesh = new Mesh(`rail-${seg.id}`, scene)
  data.applyToMesh(mesh)
  const matiere = peinture(scene, '#ffffff', { genre: 'voie' })
  matiere.backFaceCulling = false
  matiere.twoSidedLighting = true
  mesh.material = matiere
  mesh.receiveShadows = true
  return mesh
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
