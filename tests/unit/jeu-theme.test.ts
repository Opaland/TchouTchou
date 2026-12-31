/** Les décors à thème : le choix gardé, le ciel de chacun, et ce qui est posé autour du circuit. */
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { AMBIANCES } from '../../src/jeu/ambiance'
import { NIVEAUX } from '../../src/jeu/domaine/niveaux'
import { construireReseau, poseSur } from '../../src/jeu/domaine/reseau'
import { placeGares } from '../../src/jeu/domaine/places'
import { TEMPS } from '../../src/jeu/rendu/ciel'
import { bornes } from '../../src/jeu/rendu/decor'
import { U } from '../../src/jeu/rendu/outils'
import { paysage } from '../../src/jeu/rendu/paysage'
import { tempsDuTheme } from '../../src/jeu/rendu/theme'
import { DESSINS_THEMES, garderTheme, lireTheme, NOMS_THEMES, THEMES, type Theme } from '../../src/jeu/theme'

vi.mock('../../src/jeu/rendu/textures', async (original) => ({ ...(await original<object>()), motif: () => null, relief: () => null, bouffee: () => null }))

beforeEach(() => localStorage.clear())

describe('le choix du décor', () => {
  it('sans choix, ou avec une valeur inconnue, c’est la campagne', () => {
    expect(lireTheme()).toBe('campagne')
    localStorage.setItem('tchoutchou-jeu-decor', 'chateau')
    expect(lireTheme()).toBe('campagne')
  })

  it('il y en a cinq, chacun gardé, nommé et dessiné', () => {
    expect(THEMES).toEqual(['campagne', 'ville', 'metro', 'farwest', 'espace'])
    for (const t of THEMES) {
      garderTheme(t)
      expect(lireTheme()).toBe(t)
      expect(NOMS_THEMES[t]).toBeTruthy()
      expect(DESSINS_THEMES[t]).toBeTruthy()
    }
  })
})

describe('le ciel de chaque décor', () => {
  it('à la campagne, rien ne change', () => {
    for (const a of AMBIANCES) expect(tempsDuTheme('campagne', a)).toEqual(TEMPS[a])
  })

  it('dans l’espace, des étoiles même par beau temps ; là et sous terre, ni pluie ni neige', () => {
    expect(tempsDuTheme('espace', 'beau').etoiles).toBe(1)
    for (const t of ['espace', 'metro'] as const) for (const a of AMBIANCES) {
      const temps = tempsDuTheme(t, a)
      expect([temps.neige, temps.mouille, temps.nuages], `${t} ${a}`).toEqual([0, 0, 0])
    }
  })

  it('le Far West et la ville gardent le temps choisi', () => {
    for (const t of ['farwest', 'ville'] as const) {
      expect(tempsDuTheme(t, 'neige').neige).toBe(1)
      expect(tempsDuTheme(t, 'nuit').nuit).toBe(1)
    }
    expect(tempsDuTheme('farwest', 'beau').horizon).not.toBe(TEMPS.beau.horizon)
  })
})

describe('ce qui est posé autour du circuit', () => {
  let moteur: NullEngine
  beforeAll(() => {
    moteur = new NullEngine()
  })
  afterAll(() => moteur.dispose())

  const niveau = NIVEAUX[8]!
  const reseau = construireReseau(niveau.reseau, indexer(catalogue(COTES_DEFAUT)))
  const gares = [...placeGares(reseau, niveau.gares).values()].map((p) => ({ x: p.x * U, z: p.y * U }))
  const poser = (theme?: Theme) => {
    const scene = new Scene(moteur)
    const p = paysage(scene, reseau, bornes(reseau), gares, [], false, theme)
    p.regler('maximum')
    const visibles = scene.meshes.filter((m): m is Mesh => m.isEnabled())
    const triangles = visibles.reduce((n, m) => n + (m.getTotalIndices() / 3) * (m.hasThinInstances ? m.thinInstanceCount : 1), 0)
    return { scene, p, dessins: visibles.length, triangles }
  }

  it('sans dire le décor, c’est la campagne, avec ses sapins et ses étangs', () => {
    const c = poser()
    expect(c.p.genres).toEqual(['sapin', 'feuillu', 'pommier', 'rocher', 'herbe', 'fleurs'])
    expect(c.p.eaux.length).toBeGreaterThan(0)
  })

  it('chaque décor a ses objets à lui', () => {
    const tous = THEMES.flatMap((t) => poser(t).p.genres.slice(0, 3))
    expect(new Set(tous).size).toBe(15)
  })

  it('ni étang sous terre ni dans l’espace', () => {
    expect(poser('metro').p.eaux).toEqual([])
    expect(poser('espace').p.eaux).toEqual([])
  })

  it('aucun ne coûte plus à dessiner que la campagne', () => {
    const c = poser('campagne')
    for (const t of THEMES) {
      const d = poser(t)
      expect(d.dessins, `${t} : objets à dessiner`).toBeLessThanOrEqual(c.dessins)
      expect(d.triangles, `${t} : triangles`).toBeLessThanOrEqual(c.triangles)
    }
  })

  it('rien ne pousse sur la voie', () => {
    const voie = [...reseau.segments.values()].flatMap((s) => Array.from({ length: Math.ceil(s.longueur / 20) + 1 }, (_, i) => {
      const q = poseSur(s, Math.min(s.longueur, i * 20))
      return { x: q.x * U, z: q.y * U }
    }))
    for (const t of THEMES) {
      for (const m of poser(t).p.ombres) {
        for (const w of m.thinInstanceGetWorldMatrices()) {
          const d = Math.min(...voie.map((p) => Math.hypot(p.x - w.m[12]!, p.z - w.m[14]!)))
          expect(d, `${t} : ${m.name}`).toBeGreaterThan(5)
        }
      }
    }
  })
})
