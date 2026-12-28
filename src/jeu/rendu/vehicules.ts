/** Les trains du jeu, en jouet en bois peint : locomotive, wagon et petits bonshommes. */
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { GenreVehicule } from '../domaine/trains'
import type { Forme } from '../domaine/partie'
import { bloc, boule, embleme, marquerRepere, rouleau } from './outils'

export interface Objet {
  racine: TransformNode
  roues: Mesh[]
  cheminee?: TransformNode
  /** Les bonshommes assis, à redessiner quand la liste change. */
  assis: TransformNode
}

function roues(scene: Scene, parent: TransformNode, long: number): Mesh[] {
  const liste: Mesh[] = []
  for (const x of [-long / 3, long / 3]) {
    for (const z of [-2.1, 2.1]) {
      const r = rouleau(scene, '#2b2f2d', 2.6, 0.9, { x, y: 1.9, z, parent, pans: 14 })
      r.rotation.x = Math.PI / 2
      boule(scene, '#d9d4c7', 0.9, { x: 0, y: z > 0 ? 0.5 : -0.5, z: 0, parent: r })
      liste.push(r)
    }
  }
  return liste
}

export function vehicule(scene: Scene, genre: GenreVehicule, couleur: string): Objet {
  const racine = new TransformNode(genre, scene)
  const assis = new TransformNode('assis', scene)
  assis.parent = racine
  if (genre === 'locomotive') {
    bloc(scene, couleur, [10.4, 1.4, 4], { y: 2.6, parent: racine })
    const chaudiere = rouleau(scene, couleur, 3.8, 6, { x: 1.7, y: 4.9, parent: racine })
    chaudiere.rotation.z = Math.PI / 2
    const nez = rouleau(scene, '#f2b632', 3.2, 0.5, { x: 4.9, y: 4.9, parent: racine })
    nez.rotation.z = Math.PI / 2
    bloc(scene, couleur, [3.6, 4.6, 4.2], { x: -3, y: 5.5, parent: racine })
    bloc(scene, '#fbf1d8', [2.2, 1.6, 4.4], { x: -3, y: 6.4, parent: racine })
    bloc(scene, '#22302a', [4.4, 0.7, 4.8], { x: -3, y: 8.1, parent: racine })
    rouleau(scene, '#22302a', 1.2, 2.4, { x: 3.2, y: 7.7, parent: racine, haut: 1.8 })
    boule(scene, '#f2b632', 1.6, { x: 1, y: 6.8, parent: racine })
    bloc(scene, '#a3271e', [0.8, 1, 3.6], { x: 5.4, y: 2.5, parent: racine })
    const cheminee = new TransformNode('bouche', scene)
    cheminee.parent = racine
    cheminee.position.set(3.2, 9.2, 0)
    return { racine, roues: roues(scene, racine, 9), cheminee, assis }
  }
  bloc(scene, '#e6c88f', [8.6, 1.2, 4], { y: 2.6, parent: racine })
  for (const z of [-1.85, 1.85]) bloc(scene, couleur, [8.6, 2.4, 0.5], { y: 4.2, z, parent: racine })
  for (const x of [-4.05, 4.05]) bloc(scene, couleur, [0.5, 2.4, 3.8], { x, y: 4.2, parent: racine })
  return { racine, roues: roues(scene, racine, 8), assis }
}

/** Un bonhomme en bois, avec au-dessus de la tête la forme et la couleur de sa gare. */
export function bonhomme(scene: Scene, couleur: string, forme: Forme, parent: TransformNode): TransformNode {
  const b = new TransformNode('bonhomme', scene)
  b.parent = parent
  rouleau(scene, couleur, 1.6, 2.2, { y: 1.1, parent: b, haut: 0.9 })
  boule(scene, '#f0cfa4', 1.3, { y: 2.8, parent: b })
  const signe = embleme(scene, forme, couleur, 1.6)
  signe.parent = b
  signe.position.y = 5.1
  signe.billboardMode = 7
  const contour = embleme(scene, forme, '#17251f', 2.05)
  contour.parent = signe
  contour.position.z = 0.05
  marquerRepere(signe, 2.05, 0.06)
  return b
}
