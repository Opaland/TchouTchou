import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Engine } from '@babylonjs/core/Engines/engine'
import { choisirQualite, moinsFin, retenir } from '../../src/jeu/rendu/qualite'

const moteur = (renderer = 'Apple GPU', webGLVersion = 2) => ({ webGLVersion, getGlInfo: () => ({ renderer }) }) as unknown as Engine

function appareil({ doigt = false, coeurs = 8, memoire = 8 } = {}) {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: doigt && q === '(pointer: coarse)' }))
  vi.stubGlobal('navigator', { hardwareConcurrency: coeurs, deviceMemory: memoire })
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

test('un ordinateur solide a tout ; un téléphone, ou une petite machine, le rendu allégé', () => {
  appareil()
  expect(choisirQualite(moteur())).toEqual({ qualite: 'maximum', imposee: false })
  for (const petit of [{ doigt: true }, { coeurs: 4 }, { memoire: 4 }]) {
    appareil(petit)
    expect(choisirQualite(moteur()).qualite).toBe('allege')
  }
})

test('sans carte graphique, ou en WebGL 1, le rendu économe', () => {
  appareil()
  expect(choisirQualite(moteur('Google SwiftShader')).qualite).toBe('econome')
  expect(choisirQualite(moteur('Mali-400', 1)).qualite).toBe('econome')
})

test('un niveau choisi à la main l’emporte et ne bouge plus ; on allège d’un cran à la fois', () => {
  appareil({ doigt: true })
  localStorage.setItem('tchoutchou-jeu-qualite', 'maximum')
  expect(choisirQualite(moteur())).toEqual({ qualite: 'maximum', imposee: true })
  expect([moinsFin('maximum'), moinsFin('allege'), moinsFin('econome')]).toEqual(['allege', 'econome', 'econome'])
})

test('une fois descendu, le niveau suivant repart du même cran', () => {
  appareil({ doigt: true })
  retenir('econome')
  expect(choisirQualite(moteur())).toEqual({ qualite: 'econome', imposee: false })
  retenir(null)
  expect(choisirQualite(moteur()).qualite).toBe('allege')
})
