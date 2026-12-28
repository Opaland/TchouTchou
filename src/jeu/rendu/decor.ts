/** La table de jeu : le feutre, le ciel, les arbres, les gares et ceux qui attendent. */
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { creerAlea } from '../../domaine/alea'
import type { Reseau } from '../domaine/reseau'
import type { DefGare } from '../domaine/partie'
import type { PlaceGare } from '../domaine/places'
import { bloc, boule, embleme, marquerRepere, rouleau, tourner, U } from './outils'

export interface Bornes {
  cx: number
  cz: number
  rayon: number
  largeur: number
  profondeur: number
}

export function bornes(r: Reseau): Bornes {
  const pts = [...r.segments.values()].flatMap((s) => s.points)
  const xs = pts.map((p) => p.x * U)
  const zs = pts.map((p) => p.y * U)
  const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
  return { cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, rayon: Math.hypot(maxX - minX, maxZ - minZ) / 2 + 20, largeur: maxX - minX, profondeur: maxZ - minZ }
}

/** Un feutre vert, moucheté pour qu'on voie défiler le sol. */
export function sol(scene: Scene, b: Bornes): Mesh {
  const texture = new DynamicTexture('feutre', 256, scene, true)
  const ctx = texture.getContext()
  ctx.fillStyle = '#6fae6a'
  ctx.fillRect(0, 0, 256, 256)
  const alea = creerAlea(7)
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = ['#66a362', '#7bba74', '#73b36d', '#5f9a5c'][Math.floor(alea() * 4)]!
    ctx.fillRect(alea() * 256, alea() * 256, 2, 2)
  }
  texture.update()
  texture.uScale = texture.vScale = 9
  const matiere = new StandardMaterial('feutre', scene)
  matiere.diffuseTexture = texture
  matiere.specularColor = Color3.Black()
  const rayon = b.rayon + 45
  const table = MeshBuilder.CreateDisc('sol', { radius: rayon, tessellation: 80 }, scene)
  table.rotation.x = Math.PI / 2
  table.position.set(b.cx, -0.05, b.cz)
  table.material = matiere
  table.receiveShadows = true
  const bord = MeshBuilder.CreateTorus('bord', { diameter: rayon * 2, thickness: 3.5, tessellation: 80 }, scene)
  bord.position.set(b.cx, -0.6, b.cz)
  const bois = new StandardMaterial('bord', scene)
  bois.diffuseColor = Color3.FromHexString('#b9854c')
  bord.material = bois
  return table
}

/** La distance au rail le plus proche, en unités de la scène. */
function presDeLaVoie(r: Reseau): (x: number, z: number) => number {
  const pts = [...r.segments.values()].flatMap((s) => s.points)
  return (x, z) => pts.reduce((m, p) => Math.min(m, Math.hypot(p.x * U - x, p.y * U - z)), Infinity)
}

function sapin(scene: Scene, x: number, z: number, t: number, parent?: TransformNode) {
  rouleau(scene, '#8a5a30', 1.4 * t, 2 * t, { x, y: t, z, parent })
  rouleau(scene, '#2f7a48', 6 * t, 4.5 * t, { x, y: 3.8 * t, z, haut: 0.2, parent })
  rouleau(scene, '#368a52', 4.6 * t, 3.8 * t, { x, y: 6 * t, z, haut: 0.1, parent })
}

function pommier(scene: Scene, x: number, z: number, t: number) {
  rouleau(scene, '#8a5a30', 1.4 * t, 3 * t, { x, y: 1.5 * t, z })
  boule(scene, '#4c9d4f', 5.6 * t, { x, y: 5 * t, z })
  for (let i = 0; i < 4; i++) boule(scene, '#d63a2f', 0.9 * t, { x: x + Math.cos(i * 1.7) * 2.5 * t, y: 5 * t + Math.sin(i * 2.3) * t, z: z + Math.sin(i * 1.7) * 2.5 * t })
}

/** Un toit à quatre pentes : il se lit comme un toit sous tous les angles. */
function toit(scene: Scene, couleur: string, cote: number, haut: number, o: { x: number; y: number; z: number; parent?: TransformNode }) {
  const t = rouleau(scene, couleur, cote, haut, { ...o, pans: 4, haut: 0 })
  t.rotation.y = Math.PI / 4
  return t
}

function maison(scene: Scene, x: number, z: number, couleurToit: string, t: number) {
  bloc(scene, '#f4e6c4', [6 * t, 4 * t, 5 * t], { x, y: 2 * t, z })
  toit(scene, couleurToit, 9 * t, 3.4 * t, { x, y: 5.7 * t, z })
  bloc(scene, '#8a5a30', [1.4 * t, 2.2 * t, 0.2], { x, y: 1.1 * t, z: z - 2.55 * t })
}

/** Ce qui fait reconnaître chaque gare sans lire : la mer, la ferme, la forêt, la colline, le clocher. */
function signature(scene: Scene, id: string, racine: TransformNode, signe: number) {
  const ici = (x: number, y: number, z: number) => ({ x, y, z: signe * z, parent: racine })
  if (id === 'plage') {
    bloc(scene, '#f1d690', [14, 0.5, 6], ici(-2, 0.3, 9.5))
    rouleau(scene, '#8a5a30', 0.4, 5, ici(-5, 2.8, 9.5))
    rouleau(scene, '#e8633c', 6, 1.6, { ...ici(-5, 5.8, 9.5), pans: 8, haut: 0 })
    boule(scene, '#2a9fd0', 2.4, ici(1, 1.4, 10))
  } else if (id === 'ferme') {
    bloc(scene, '#b5452f', [6, 4, 4.5], ici(-8.5, 2.2, 8))
    toit(scene, '#6b3a28', 8, 2.6, ici(-8.5, 5.4, 8))
    for (const x of [-1, 4]) {
      bloc(scene, '#ffffff', [2.6, 1.6, 1.4], ici(x, 1.9, 9))
      boule(scene, '#2b2b2b', 1.2, ici(x + 1.6, 2.6, 9))
    }
  } else if (id === 'foret') {
    for (const [x, z, t] of [[-10, 8, 1.1], [-5, 10, 0.85], [3, 9, 1], [9, 8, 0.8]] as const) sapin(scene, x, signe * z, t, racine)
  } else if (id === 'colline') {
    const butte = boule(scene, '#5f9a5c', 14, ici(0, 0, 11))
    butte.scaling.y = 0.55
  } else {
    bloc(scene, '#f4e6c4', [3, 9, 3], ici(-8, 4.6, 7.5))
    toit(scene, '#6b3a28', 4.6, 3.4, ici(-8, 10.8, 7.5))
    boule(scene, '#ffd54a', 1.2, ici(-8, 7.5, 5.9))
  }
}

/** Arbres et maisons, loin des rails et des gares, toujours aux mêmes places. */
export function paysage(scene: Scene, r: Reseau, b: Bornes, evite: Array<{ x: number; z: number }>): void {
  const alea = creerAlea(11)
  const pres = presDeLaVoie(r)
  const rayon = b.rayon + 38
  const poses: Array<{ x: number; z: number }> = [...evite]
  let n = 0
  for (let essai = 0; essai < 600 && n < 46; essai++) {
    const a = alea() * Math.PI * 2
    const d = Math.sqrt(alea()) * rayon
    const x = b.cx + Math.cos(a) * d
    const z = b.cz + Math.sin(a) * d
    if (pres(x, z) < 8 || poses.some((p) => Math.hypot(p.x - x, p.z - z) < 8)) continue
    poses.push({ x, z })
    const t = 0.8 + alea() * 0.5
    if (n % 7 === 3) maison(scene, x, z, ['#d63a2f', '#2a5fb0', '#8a4fbf'][n % 3]!, t)
    else if (n % 3 === 0) pommier(scene, x, z, t)
    else sapin(scene, x, z, t)
    n++
  }
}

export interface Quai {
  /** Où se tiennent ceux qui attendent. */
  attente: TransformNode
  centre: { x: number; z: number }
}

/** Un quai, sa petite gare, son panneau et son décor à elle. */
export function quai(scene: Scene, g: DefGare, p: PlaceGare): Quai {
  const signe = p.signe
  const centre = { x: p.x * U, z: p.y * U }
  const racine = new TransformNode(`gare-${g.id}`, scene)
  racine.position.set(centre.x, p.z * U, centre.z)
  racine.rotation.y = tourner(p.cap)
  // Dans le repère du quai, z positif est à gauche de la voie.
  bloc(scene, '#d9cdb4', [18, 1.4, 4.4], { y: 0.7, parent: racine })
  bloc(scene, g.couleur, [18, 0.3, 0.7], { y: 1.5, z: -signe * 2, parent: racine })
  bloc(scene, '#f4e6c4', [8, 5, 4], { y: 3.2, z: signe * 4.4, parent: racine })
  toit(scene, g.couleur, 10, 3, { x: 0, y: 7.2, z: signe * 4.4, parent: racine })
  rouleau(scene, '#6d5a3a', 0.6, 10, { x: 8, y: 6, z: signe * 1, parent: racine })
  const blason = embleme(scene, g.forme, g.couleur, 3.6)
  // Posé dans le repère de la scène : un panneau qui fait face à la caméra, enfant d'un quai tourné, quittait son poteau.
  blason.position.copyFrom(Vector3.TransformCoordinates(new Vector3(8, 12, signe * 1), racine.computeWorldMatrix(true)))
  blason.billboardMode = 7
  // Un contour sombre : le triangle jaune se voyait mal sur son disque blanc.
  const contour = embleme(scene, g.forme, '#17251f', 4.5)
  contour.parent = blason
  contour.position.z = 0.07
  signature(scene, g.id, racine, signe)
  const fond = MeshBuilder.CreateDisc('fond', { radius: 2.9 }, scene)
  const blanc = new StandardMaterial('blanc', scene)
  blanc.emissiveColor = Color3.White()
  blanc.backFaceCulling = false
  fond.material = blanc
  fond.parent = blason
  fond.position.z = 0.15
  marquerRepere(blason, 5.8, 0.09)
  const attente = new TransformNode('attente', scene)
  attente.parent = racine
  attente.position.set(0, 1.4, 0)
  return { attente, centre: { x: centre.x, z: centre.z } }
}

export function ciel(scene: Scene, b: Bornes): TransformNode {
  const nuages = new TransformNode('nuages', scene)
  const alea = creerAlea(23)
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2
    const d = b.rayon + 90 + alea() * 80
    const y = 50 + alea() * 40
    for (let k = 0; k < 4; k++) {
      const n = boule(scene, '#ffffff', 12 + alea() * 12, { x: b.cx + Math.cos(a) * d + k * 7, y: y + (k % 2) * 3, z: b.cz + Math.sin(a) * d, parent: nuages })
      n.scaling.y = 0.6
    }
  }
  nuages.getChildMeshes().forEach((m) => ((m.material as StandardMaterial).emissiveColor = new Color3(0.45, 0.47, 0.5)))
  return nuages
}

