/** Des solides (`solides.ts`) aux objets de Babylon : le jeu et la nouvelle vue en relief peignent ici les mêmes formes. */
import type { Material } from '@babylonjs/core/Materials/material'
import type { Color3 } from '@babylonjs/core/Maths/math.color'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import { lineaire, U } from '../jeu/rendu/outils'
import type { Lot, V3 } from './solides'

/** Un véhicule est construit l'avant vers +z ; dans les scènes de Babylon, l'avant est vers +x et la gauche vers +z. */
export const versAvant = ([x, y, z]: V3): V3 => [z, y, x]
/** Une pièce particulière a déjà son avant vers +x ; sa droite, +z, devient -z. */
export const versDroite = ([x, y, z]: V3): V3 => [x, y, -z]

/** Un repère direct devient indirect : les triangles gardent leur ordre, et Babylon les voit du bon côté. */
function recopier(source: readonly number[], placer: (v: V3) => V3, echelle: number): number[] {
  const l: number[] = []
  for (let i = 0; i < source.length; i += 3) for (const v of placer([source[i]!, source[i + 1]!, source[i + 2]!])) l.push(v * echelle)
  return l
}

export interface Pose {
  /** Une unité du lot, dans la scène ; un millimètre du plan sans rien dire. */
  echelle?: number
  placer?: (v: V3) => V3
  /** `false` : la matière a sa couleur, celle des sommets n'est pas écrite. */
  teintes?: boolean
  /** Change une teinte avant de l'écrire dans les sommets, en couleurs linéaires. */
  nuancer?: (c: Color3) => Color3
}

/** La couleur de chaque sommet, en couleurs linéaires : une teinte par triangle. */
function couleurs(teintes: readonly string[], nuancer: (c: Color3) => Color3): number[] {
  const lues = new Map<string, number[]>()
  return teintes.flatMap((t) => {
    let c = lues.get(t)
    if (!c) {
      const { r, g, b } = nuancer(lineaire(t))
      lues.set(t, (c = [r, g, b, 1, r, g, b, 1, r, g, b, 1]))
    }
    return c
  })
}

/** Change les teintes d'un objet déjà peint : la nuit tombe sans rien reconstruire. */
export function reteindre(mesh: Mesh, teintes: readonly string[], nuancer: (c: Color3) => Color3): void {
  mesh.setVerticesData(VertexBuffer.ColorKind, couleurs(teintes, nuancer))
}

/** Un lot devient un objet, la teinte de chaque triangle dans ses sommets. */
export function peindre(scene: Scene, nom: string, lot: Pick<Lot, 'positions' | 'normales' | 'teintes'>, matiere: Material, { echelle = U, placer = versAvant, teintes = true, nuancer = (c) => c }: Pose = {}): Mesh {
  const data = new VertexData()
  data.positions = recopier(lot.positions, placer, echelle)
  data.normals = recopier(lot.normales, placer, 1)
  data.indices = Array.from({ length: lot.positions.length / 3 }, (_, i) => i)
  if (teintes) data.colors = couleurs(lot.teintes, nuancer)
  const mesh = new Mesh(nom, scene)
  data.applyToMesh(mesh)
  mesh.material = matiere
  mesh.receiveShadows = true
  mesh.isPickable = false
  return mesh
}

/** Un lot rangé par teinte : pour le jeu, dont chaque couleur de train a sa matière, que la nuit éclaircit. */
export function parTeinte(lot: Lot): Map<string, Pick<Lot, 'positions' | 'normales' | 'teintes'>> {
  const lots = new Map<string, Pick<Lot, 'positions' | 'normales' | 'teintes'>>()
  lot.teintes.forEach((t, i) => {
    let l = lots.get(t)
    if (!l) lots.set(t, (l = { positions: [], normales: [], teintes: [] }))
    l.positions.push(...lot.positions.slice(i * 9, i * 9 + 9))
    l.normales.push(...lot.normales.slice(i * 9, i * 9 + 9))
    l.teintes.push(t)
  })
  return lots
}
