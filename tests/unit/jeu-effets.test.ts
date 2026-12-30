import '@babylonjs/core/Culling/ray'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { Scene } from '@babylonjs/core/scene'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { creerEffets } from '../../src/jeu/rendu/effets'
import { peinture, registre, silhouette } from '../../src/jeu/rendu/outils'

let scene: Scene
beforeEach(() => {
  scene = new Scene(new NullEngine())
})
afterEach(() => scene.getEngine().dispose())

test('les ombres ne se refont que si l’œil, un objet ou le temps a changé', () => {
  const camera = new ArcRotateCamera('oeil', 0, 1, 50, Vector3.Zero(), scene)
  const soleil = new DirectionalLight('soleil', new Vector3(-1, -1, 0), scene)
  const train = MeshBuilder.CreateBox('train', {}, scene)
  const effets = creerEffets(scene, camera, soleil, new Set<AbstractMesh>([train]), { qualite: 'allege', nuit: 0, rayons: false, halos: [] })
  vi.spyOn(scene, 'isReady').mockReturnValue(true)
  const carte = soleil.getShadowGenerator()!.getShadowMap()!
  const refaite = () => {
    // Un train arrêté est reposé au même endroit à chaque image.
    train.position = train.position.clone()
    camera.update()
    effets.rafraichir()
    return carte.refreshRate === 1
  }
  expect([refaite(), refaite(), refaite()]).toEqual([true, false, false])
  train.position.x += 0.01
  expect([refaite(), refaite()]).toEqual([true, false])
  camera.alpha += 0.01
  expect([refaite(), refaite()]).toEqual([true, false])
  effets.regler({ nuit: 1, rayons: false })
  expect([refaite(), refaite()]).toEqual([true, false])
})

test('le décor porte son ombre d’un seul tenant, à la même place et dans le même sens', () => {
  const a = MeshBuilder.CreateBox('a', {}, scene)
  a.position.set(5, 0, 0)
  const b = MeshBuilder.CreateBox('b', {}, scene)
  // En miroir : ses triangles se retournent.
  b.scaling.set(-1, 2, 1)
  b.position.set(-5, 0, 0)
  const un = silhouette(scene, 'ombre', [a, b])
  const boite = un.getBoundingInfo().boundingBox
  expect(boite.minimumWorld.asArray()).toEqual([-5.5, -1, -0.5])
  expect(boite.maximumWorld.asArray()).toEqual([5.5, 1, 0.5])
  const p = un.getVerticesData('position')!
  const n = un.getVerticesData('normal')!
  const ind = un.getIndices()!
  const sens = new Set<number>()
  for (let i = 0; i < ind.length; i += 3) {
    const [x, y, z] = [0, 1, 2].map((k) => Vector3.FromArray(p, ind[i + k]! * 3)) as [Vector3, Vector3, Vector3]
    sens.add(Math.sign(Vector3.Dot(Vector3.Cross(y.subtract(x), z.subtract(x)), Vector3.FromArray(n, ind[i]! * 3))))
  }
  expect(sens.size).toBe(1)
})

test('une matière née en cours de partie compte autant de lumières que les autres : rien à recalculer', () => {
  registre(scene).lumieres = 4
  expect(peinture(scene, '#123456', { genre: 'laque' }).maxSimultaneousLights).toBe(4)
  registre(scene).sobre = true
  expect(peinture(scene, '#654321', { genre: 'laque' }).maxSimultaneousLights).toBe(3)
})
