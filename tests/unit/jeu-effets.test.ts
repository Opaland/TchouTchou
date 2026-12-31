import '@babylonjs/core/Culling/ray'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { Scene } from '@babylonjs/core/scene'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { creerEffets } from '../../src/jeu/rendu/effets'
import { peinture, registre, silhouette } from '../../src/jeu/rendu/outils'
import { creerVie } from '../../src/jeu/rendu/vie'

// Les ombres à étages demandent une carte graphique ; ici, des ombres simples suffisent.
vi.mock('@babylonjs/core/Lights/Shadows/cascadedShadowGenerator', async () => {
  const { ShadowGenerator } = await import('@babylonjs/core/Lights/Shadows/shadowGenerator')
  return { CascadedShadowGenerator: class extends ShadowGenerator { splitFrustum() {} } }
})

let scene: Scene
beforeEach(() => {
  scene = new Scene(new NullEngine())
})
afterEach(() => {
  vi.restoreAllMocks()
  scene.getEngine().dispose()
})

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

test('les rayons du soir : une seule passe le soir, aucune ensuite, et le traitement de l’image vient après eux', () => {
  const camera = new ArcRotateCamera('oeil', 0, 1, 50, Vector3.Zero(), scene)
  scene.activeCamera = camera
  const soleil = new DirectionalLight('soleil', new Vector3(-1, -1, 0), scene)
  const effets = creerEffets(scene, camera, soleil, new Set<AbstractMesh>(), { qualite: 'maximum', nuit: 0, rayons: false, halos: [] })
  effets.nettete(30)
  const passes = () => scene.customRenderTargets.length + camera.customRenderTargets.length
  const jour = passes()
  const noms = () => camera._postProcesses.filter((p) => p !== null).map((p) => p.name)
  for (let tour = 0; tour < 2; tour++) {
    effets.regler({ nuit: 0.45, rayons: true })
    expect(passes()).toBe(jour + 1)
    expect(noms().at(-1)).not.toBe('rayons')
    expect(noms()).toContain('rayons')
    effets.regler({ nuit: 1, rayons: false })
    expect(passes()).toBe(jour)
    expect(noms()).not.toContain('rayons')
  }
  effets.detruire()
})

test('l’ombre d’une bête suit ses sauts, et ne se refait pas quand elle est immobile', () => {
  const camera = new ArcRotateCamera('oeil', 0, 1, 50, Vector3.Zero(), scene)
  const soleil = new DirectionalLight('soleil', new Vector3(-1, -1, 0), scene)
  const vie = creerVie(scene, [{ gare: 'ferme', genre: 'vaches', x: 0, y: 0, cap: 0, rayon: 60, hauteur: 40, echelle: 1 }], [], false)
  const effets = creerEffets(scene, camera, soleil, new Set<AbstractMesh>(vie.ombres), { qualite: 'allege', nuit: 0, rayons: false, halos: [] })
  vi.spyOn(scene, 'isReady').mockReturnValue(true)
  const carte = soleil.getShadowGenerator()!.getShadowMap()!
  const refaite = () => {
    effets.rafraichir()
    return carte.refreshRate === 1
  }
  expect([refaite(), refaite()]).toEqual([true, false])
  vie.saluer('ferme')
  vie.animer(0.1)
  vie.animer(0.1)
  expect(vie.coins()[0]!.saut).toBeGreaterThan(0)
  expect([refaite(), refaite()]).toEqual([true, false])
})

test('au départ d’un train, son ombre se refait à l’image même : le maillage n’a pas bougé, son parent si (issue 996)', () => {
  const camera = new ArcRotateCamera('oeil', 0, 1, 50, Vector3.Zero(), scene)
  const soleil = new DirectionalLight('soleil', new Vector3(-1, -1, 0), scene)
  const [racine, caisse] = [new TransformNode('racine', scene), new TransformNode('caisse', scene)]
  const roue = MeshBuilder.CreateBox('roue', {}, scene)
  caisse.parent = racine
  roue.parent = caisse
  const effets = creerEffets(scene, camera, soleil, new Set<AbstractMesh>([roue]), { qualite: 'allege', nuit: 0, rayons: false, halos: [] })
  vi.spyOn(scene, 'isReady').mockReturnValue(true)
  const carte = soleil.getShadowGenerator()!.getShadowMap()!
  const refaite = () => {
    // Le moteur a dessiné l'image d'avant : les places sont celles d'alors.
    scene.incrementRenderId()
    racine.computeWorldMatrix()
    caisse.computeWorldMatrix()
    roue.computeWorldMatrix()
    return (avance = 0) => {
      racine.position.x += avance
      effets.rafraichir()
      return carte.refreshRate === 1
    }
  }
  expect([refaite()(), refaite()(), refaite()()]).toEqual([true, false, false])
  expect(refaite()(1)).toBe(true)
  expect(refaite()()).toBe(false)
})
