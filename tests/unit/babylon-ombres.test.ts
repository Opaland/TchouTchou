import { afterAll, expect, it } from 'vitest'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline'
import { Scene } from '@babylonjs/core/scene'
import { creerEffets } from '../../src/jeu/rendu/effets'
import { bloc } from '../../src/jeu/rendu/outils'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'

const moteur = new NullEngine()
afterAll(() => moteur.dispose())

it('en plein jour, les blancs de la nouvelle vue ne débordent pas ; le jeu garde son éclat', () => {
  for (const [eclat, attendu] of [[false, false], [undefined, true]] as const) {
    const scene = new Scene(moteur)
    const camera = new ArcRotateCamera('camera', 0, 1, 100, Vector3.Zero(), scene)
    const soleil = new DirectionalLight('soleil', new Vector3(-1, -2, -1), scene)
    creerEffets(scene, camera, soleil, new Set(), { qualite: 'allege', nuit: 0, rayons: false, halos: [], eclat })
    const [image] = scene.postProcessRenderPipelineManager.supportedPipelines as DefaultRenderingPipeline[]
    expect(image!.bloomEnabled, String(eclat)).toBe(attendu)
    scene.dispose()
  }
})

it('les ombres d’une scène immobile se calculent une fois ; quand le train roule, elles le suivent à chaque image', async () => {
  const scene = new Scene(moteur)
  const camera = new ArcRotateCamera('camera', 0, 1, 100, Vector3.Zero(), scene)
  const soleil = new DirectionalLight('soleil', new Vector3(-1, -2, -1), scene)
  const casters = new Set<AbstractMesh>([bloc(scene, new StandardMaterial('essai', scene), [4, 4, 4])])
  const effets = creerEffets(scene, camera, soleil, casters, { qualite: 'econome', nuit: 0, rayons: false, halos: [], fixe: true })
  const carte = soleil.getShadowGenerator()!.getShadowMap()!
  await scene.whenReadyAsync()
  // 0 : une seule fois ; 1 : à chaque image.
  expect(carte.refreshRate).toBe(0)
  effets.suivreOmbres(true)
  expect(carte.refreshRate).toBe(1)
  effets.suivreOmbres(false)
  expect(carte.refreshRate).toBe(0)
  effets.detruire()
})
