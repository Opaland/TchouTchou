import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import '@babylonjs/core/Particles/particleSystemComponent'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { brumeVue, creerAverses, meteoSuivante, tempsDe } from '../../src/babylon/meteo'
import { AMBIANCES, DESSINS_AMBIANCES, METEOS, NOMS_AMBIANCES } from '../../src/jeu/ambiance'
import { TEMPS } from '../../src/jeu/rendu/ciel'
import { precipitations } from '../../src/jeu/rendu/effets'

// Sans vraie page, pas de dessin : la texture des gouttes et des flocons n'est pas l'objet de ces tests.
vi.mock('../../src/jeu/rendu/textures', async (vrai) => ({ ...(await vrai<object>()), bouffee: () => null }))

describe('le temps au choix', () => {
  it('beau temps, pluie, neige, brouillard, vent, avec les mots et les dessins du jeu', () => {
    expect(METEOS).toEqual(['beau', 'pluie', 'neige', 'brouillard', 'vent'])
    for (const m of METEOS) expect(AMBIANCES).toContain(m)
    expect(NOMS_AMBIANCES.vent).toBe('Vent')
    expect(DESSINS_AMBIANCES.vent).toBeTruthy()
    expect(METEOS.map(meteoSuivante)).toEqual(['pluie', 'neige', 'brouillard', 'vent', 'beau'])
  })

  it('le jour, le temps est celui du jeu ; la nuit, il garde la lune et prend la neige, la pluie et la brume', () => {
    for (const m of METEOS) {
      expect(tempsDe(m, false)).toBe(TEMPS[m])
      const nuit = tempsDe(m, true)
      expect(nuit).toMatchObject({ soleil: TEMPS.nuit.soleil, nuit: 1, neige: TEMPS[m].neige, mouille: TEMPS[m].mouille })
      expect(nuit.brume).toBeGreaterThanOrEqual(TEMPS.nuit.brume)
    }
    expect(tempsDe('beau', true)).toEqual(TEMPS.nuit)
  })

  it('le brouillard voile ce qu’on regarde de près comme de loin, sans effacer la table', () => {
    for (const recul of [40, 120, 600]) {
      const voile = (m: 'beau' | 'brouillard') => Math.exp(-((brumeVue(m, tempsDe(m, false), recul) * recul) ** 2))
      expect(voile('brouillard')).toBeGreaterThan(0.55)
      expect(voile('brouillard')).toBeLessThan(0.85)
      expect(voile('beau')).toBeGreaterThan(0.97)
    }
  })
})

describe('ce qui tombe et ce qui vole', () => {
  const engin = new NullEngine()
  let scene: Scene
  const dresser = (anime = true, taille = 100) => {
    scene = new Scene(engin)
    const camera = new FreeCamera('c', new Vector3(0, 50, -100), scene)
    camera.setTarget(Vector3.Zero())
    return creerAverses(scene, () => Vector3.Zero(), { anime, taille, qualite: () => 'econome' })
  }
  afterEach(() => scene.dispose())

  it('une seule averse à la fois, pour la pluie, la neige et le vent ; rien par beau temps ni par brouillard', () => {
    const averses = dresser()
    for (const m of ['pluie', 'neige', 'vent'] as const) {
      averses.definir(m)
      expect(scene.particleSystems.map((s) => s.name)).toEqual([m])
    }
    for (const m of ['beau', 'brouillard'] as const) {
      averses.definir(m)
      expect(scene.particleSystems).toEqual([])
    }
  })

  it('moins d’animations : rien ne tombe ni ne vole', () => {
    const averses = dresser(false)
    for (const m of METEOS) averses.definir(m)
    expect(scene.particleSystems).toEqual([])
  })

  it('sur un grand circuit, l’averse couvre tout le pays', () => {
    const averses = dresser(true, 900)
    averses.definir('pluie')
    const f = scene.particleSystems[0] as unknown as { maxEmitBox: Vector3; minEmitBox: Vector3 }
    expect(f.maxEmitBox.x - f.minEmitBox.x).toBeGreaterThanOrEqual(900)
  })

  it('refaite au niveau de rendu d’après, puis tout jeté', () => {
    const averses = dresser()
    averses.definir('neige')
    averses.refaire()
    expect(scene.particleSystems.map((s) => s.name)).toEqual(['neige'])
    averses.detruire()
    expect(scene.particleSystems).toEqual([])
  })
})

describe('au rendu économe, avec six fois moins de gouttes (issue 1070)', () => {
  const engin = new NullEngine()
  afterEach(() => engin.scenes.slice().forEach((s) => s.dispose()))

  it.each(['pluie', 'vent'] as const)('%s : chaque goutte ou feuille grossit pour se voir encore', (genre) => {
    const scene = new Scene(engin)
    const faire = (q: 'maximum' | 'econome') => precipitations(scene, genre, q, Vector3.Zero())
    /** Ce qu'une goutte ou une feuille couvre de l'image. */
    const surface = (f: ReturnType<typeof faire>) => f.minSize ** 2 * f.minScaleX * f.minScaleY
    expect(surface(faire('econome'))).toBeGreaterThanOrEqual(2 * surface(faire('maximum')))
  })
})
