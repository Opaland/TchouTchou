/** Un visage peint sur le nez de la locomotive : deux gros yeux et une bouche, qui s'ouvre en grand le jour de la fête. */
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Ray } from '@babylonjs/core/Culling/ray'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { boule, figer, peinture, rouleau } from './outils'

export interface Visage {
  sourire: (oui: boolean) => void
}

/** Où le poser, en centimètres dans le repère du véhicule (l'avant vers +x) : le milieu, le rayon, et de combien le nez recule vers le haut, en radians. */
export interface PlaceVisage {
  x: number
  y: number
  rayon: number
  pente?: number
}

export function visage(scene: Scene, parent: TransformNode, { x, y, rayon: r, pente = 0 }: PlaceVisage): Visage {
  const teinte = (c: string) => peinture(scene, c, { genre: 'mat', train: true })
  const racine = new TransformNode('visage', scene)
  const joue = teinte('#f08a7a')
  const encre = teinte('#22302a')
  /** Une pastille ronde, à plat sur le nez. */
  const pastille = (couleur: string, d: number, epais: number, haut: number, cote: number, avance: number) => {
    const m = rouleau(scene, couleur === 'joue' ? joue : teinte(couleur), d, epais, { x: avance, y: haut, z: cote, pans: 28 })
    m.rotation.z = -Math.PI / 2
    return m
  }
  const peints: Mesh[] = [pastille('#fbe3b4', 2 * r, 0.16 * r, 0, 0, 0)]
  for (const cote of [-1, 1]) {
    // Les yeux dépassent : vus d'en haut, ce sont eux qu'on reconnaît.
    const blanc = boule(scene, teinte('#ffffff'), 0.84 * r, { x: 0.1 * r, y: 0.3 * r, z: cote * 0.42 * r })
    blanc.scaling.y = 1.18
    const noir = boule(scene, encre, 0.44 * r, { x: 0.38 * r, y: 0.32 * r, z: cote * 0.37 * r })
    peints.push(blanc, noir, pastille('joue', 0.36 * r, 0.1 * r, -0.16 * r, cote * 0.68 * r, 0.06 * r))
  }
  const calme = MeshBuilder.CreateTube('bouche-calme', {
    path: Array.from({ length: 9 }, (_, i) => {
      const a = ((i - 4) / 4) * 0.7
      return new Vector3(0.1 * r, -0.05 * r - 0.42 * r * Math.cos(a), 0.42 * r * Math.sin(a))
    }),
    radius: 0.05 * r,
    tessellation: 6,
  }, scene)
  calme.material = encre
  // La bouche ouverte : un demi-rond, et la langue dedans.
  const demi = (nom: string, couleur: string, rayon: number, haut: number, avance: number) => {
    const m = MeshBuilder.CreateDisc(nom, { radius: rayon, tessellation: 24, arc: 0.5, sideOrientation: Mesh.DOUBLESIDE }, scene)
    m.material = teinte(couleur)
    m.rotation.set(0, -Math.PI / 2, Math.PI)
    m.position.set(avance, haut, 0)
    return m
  }
  const ouverte = [demi('bouche-ouverte', '#7a1f1a', 0.46 * r, -0.14 * r, 0.1 * r), demi('langue', '#f08a7a', 0.24 * r, -0.33 * r, 0.12 * r)]
  const fixes = figer(peints, racine)
  for (const m of [calme, ...ouverte]) m.parent = racine
  for (const m of [...fixes, calme, ...ouverte]) m.isPickable = false
  racine.parent = parent
  racine.position.set(x, y, 0)
  racine.rotation.z = pente
  const sourire = (oui: boolean) => {
    calme.setEnabled(!oui)
    for (const m of ouverte) m.setEnabled(oui)
  }
  sourire(false)
  return { sourire }
}

/**
 * La place du visage sur une locomotive qu'on ne connaît pas : là où le nez est le plus en avant et le plus plat.
 * `caisse` : ses maillages, posés à l'origine.
 */
export function placeVisage(caisse: Mesh[]): PlaceVisage {
  const min = new Vector3(Infinity, Infinity, Infinity)
  const max = min.negate()
  for (const m of caisse) {
    m.computeWorldMatrix(true)
    const b = m.getBoundingInfo().boundingBox
    min.minimizeInPlace(b.minimumWorld)
    max.maximizeInPlace(b.maximumWorld)
  }
  const haut = max.y - min.y
  const rayon = 0.23 * Math.min(haut, max.z - min.z) + 0.3
  /** Où un regard venu de l'avant touche le nez. */
  const toucher = (y: number, z: number) => {
    const rayonVise = new Ray(new Vector3(max.x + 5, y, z), new Vector3(-1, 0, 0), max.x - min.x + 10)
    const loin = Math.min(...caisse.map((m) => rayonVise.intersectsMesh(m)).filter((h) => h.hit).map((h) => h.distance))
    return max.x + 5 - loin
  }
  // Les sommets : un attelage ou un tampon étroit passe entre deux regards.
  const sommets = caisse.flatMap((m) => {
    const l = m.getVerticesData(VertexBuffer.PositionKind)!
    return Array.from({ length: l.length / 3 }, (_, i) => Vector3.TransformCoordinates(new Vector3(l[3 * i]!, l[3 * i + 1]!, l[3 * i + 2]!), m.getWorldMatrix()))
  })
  let mieux: PlaceVisage & { note: number } = { x: max.x, y: min.y + haut / 2, rayon, note: Infinity }
  for (let y = min.y + haut * 0.25 + rayon * 0.5; y <= max.y - rayon; y += haut / 24) {
    // Le plan du nez se lit à côté du milieu, là où rien ne dépasse.
    const [bas, sommet] = [-0.6, 0.6].map((h) => Math.min(toucher(y + h * rayon, -0.5 * rayon), toucher(y + h * rayon, 0.5 * rayon))) as [number, number]
    if (!Number.isFinite(bas) || !Number.isFinite(sommet)) continue
    const recul = (bas - sommet) / (1.2 * rayon)
    const regards = [-0.9, -0.45, 0, 0.45, 0.9].map((k) => [[y, k * rayon], [y + k * rayon, 0]]).flat().map(([h, z]) => new Vector3(toucher(h!, z!), h, z))
    // Rien ne traverse le visage : il se pose devant ce qui dépasse le plus sous lui.
    const x = Math.max(...[...regards, ...sommets.filter((v) => Math.hypot(v.y - y, v.z) < rayon)].filter((v) => Number.isFinite(v.x)).map((v) => v.x + recul * (v.y - y)))
    const vide = x - (bas + sommet) / 2
    const note = max.x - x + vide * 2.5 + Math.abs(y - (min.y + haut * 0.52)) * 0.4
    if (note < mieux.note) mieux = { x: x + 0.09 * rayon, y, rayon, pente: Math.atan(recul), note }
  }
  return mieux
}
