/** Briques communes du rendu : unités, matières et petites formes. */
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'

/** Une unité de la scène vaut un centimètre : le plan (x, y en mm) devient le sol (x, z). */
export const U = 0.1

export const auSol = (x: number, y: number, z = 0) => new Vector3(x * U, z * U, y * U)

/** Un cap du plan (degrés, sens trigonométrique) vers la rotation d'un objet dont l'avant est +x. */
export const tourner = (cap: number) => (-cap * Math.PI) / 180

const matieres = new WeakMap<Scene, Map<string, StandardMaterial>>()

/** Une matière mate, comme du bois peint ; une seule par couleur et par scène. */
export function peinture(scene: Scene, couleur: string, lumiere = 0): StandardMaterial {
  let parScene = matieres.get(scene)
  if (!parScene) matieres.set(scene, (parScene = new Map()))
  const cle = `${couleur}/${lumiere}`
  let m = parScene.get(cle)
  if (!m) {
    m = new StandardMaterial(`peinture-${cle}`, scene)
    m.diffuseColor = Color3.FromHexString(couleur)
    m.specularColor = new Color3(0.08, 0.07, 0.05)
    m.specularPower = 24
    if (lumiere > 0) m.emissiveColor = Color3.FromHexString(couleur).scale(lumiere)
    parScene.set(cle, m)
  }
  return m
}

interface Place {
  x?: number
  y?: number
  z?: number
  parent?: TransformNode
}

function placer(m: Mesh, couleur: string, o: Place): Mesh {
  m.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0)
  if (o.parent) m.parent = o.parent
  m.material = peinture(m.getScene(), couleur)
  return m
}

export function bloc(scene: Scene, couleur: string, taille: [number, number, number], o: Place = {}): Mesh {
  return placer(MeshBuilder.CreateBox('bloc', { width: taille[0], height: taille[1], depth: taille[2] }, scene), couleur, o)
}

export function rouleau(scene: Scene, couleur: string, diametre: number, hauteur: number, o: Place & { pans?: number; haut?: number } = {}): Mesh {
  const m = MeshBuilder.CreateCylinder('rouleau', { diameterBottom: diametre, diameterTop: o.haut ?? diametre, height: hauteur, tessellation: o.pans ?? 20 }, scene)
  return placer(m, couleur, o)
}

export function boule(scene: Scene, couleur: string, diametre: number, o: Place = {}): Mesh {
  return placer(MeshBuilder.CreateSphere('boule', { diameter: diametre, segments: 10 }, scene), couleur, o)
}

/** La forme d'une gare, à plat dans un carré d'une unité : la couleur ne dit jamais tout. */
export function embleme(scene: Scene, forme: string, couleur: string, taille: number): Mesh {
  const points: Array<[number, number]> =
    forme === 'carre' ? [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    : forme === 'triangle' ? [[0, 1.15], [-1.1, -0.8], [1.1, -0.8]]
    : forme === 'losange' ? [[0, 1.3], [-0.9, 0], [0, -1.3], [0.9, 0]]
    : forme === 'etoile' ? Array.from({ length: 10 }, (_, i) => {
        const a = (i * Math.PI) / 5 + Math.PI / 2
        const r = i % 2 ? 0.5 : 1.3
        return [r * Math.cos(a), r * Math.sin(a)] as [number, number]
      })
    : Array.from({ length: 20 }, (_, i) => [Math.cos((i * Math.PI) / 10), Math.sin((i * Math.PI) / 10)] as [number, number])
  const positions = [0, 0, 0, ...points.flatMap(([x, y]) => [(x * taille) / 2, (y * taille) / 2, 0])]
  const indices = points.flatMap((_, i) => [0, ((i + 1) % points.length) + 1, i + 1])
  const data = new VertexData()
  data.positions = positions
  data.indices = indices
  data.normals = positions.map((_, i) => (i % 3 === 2 ? -1 : 0))
  const m = new Mesh(`embleme-${forme}`, scene)
  data.applyToMesh(m)
  const matiere = peinture(scene, couleur, 0.55)
  matiere.backFaceCulling = false
  m.material = matiere
  return m
}

/** Ce qui se lit (panneau de gare, numéro, signe d'un voyageur) : sa largeur, et la part de l'image qu'il ne dépasse pas de près. */
export interface Repere {
  taille: number
  part: number
}

export function marquerRepere(m: Mesh, taille: number, part: number): void {
  m.metadata = { repere: { taille, part } satisfies Repere }
}
