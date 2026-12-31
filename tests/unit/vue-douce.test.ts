import { beforeEach, describe, expect, it } from 'vitest'
import { adoucir, plafondDoux, PLAFOND, vueDouceActive } from '../../src/domaine/vue-douce'
import { VITESSES } from '../../src/domaine/conduite'
import { CLE_TRAIN, ecrirePreferences, lirePreferences } from '../../src/etat/preferences'

describe('la vue douce depuis la locomotive', () => {
  it('sans choix de la famille, l’appareil décide ; un choix l’emporte, dans les deux sens', () => {
    expect(vueDouceActive(undefined, true)).toBe(true)
    expect(vueDouceActive(undefined, false)).toBe(false)
    expect(vueDouceActive(false, true)).toBe(false)
    expect(vueDouceActive(true, false)).toBe(true)
  })

  it('« Vite » va moins vite, mais encore plus vite que « Doucement »', () => {
    let v = 0
    for (let i = 0; i < 200; i++) v = adoucir(v, Math.min(VITESSES.vite, v + 5), 0, 0.05)
    expect(v).toBe(PLAFOND)
    expect(PLAFOND).toBeGreaterThan(VITESSES.doucement)
    expect(PLAFOND).toBeLessThan(VITESSES.vite)
  })

  it('dans une courbe, l’image ne tourne pas à plus de 46 degrés par seconde, à droite comme à gauche', () => {
    for (const rayon of [90, 120, 205]) for (const sens of [1, -1]) expect((plafondDoux(sens / rayon) / rayon) * (180 / Math.PI)).toBeLessThanOrEqual(46)
  })

  it('allumée en pleine vitesse, elle ralentit le train sans à-coup', () => {
    let v: number = VITESSES.vite
    let pire = 0
    for (let i = 0; i < 60; i++) {
      const suite = adoucir(v, VITESSES.vite, 0, 0.05)
      pire = Math.max(pire, v - suite)
      v = suite
    }
    expect(v).toBe(PLAFOND)
    // 120 mm/s de perdus par seconde, la moitié d'un freinage.
    expect(pire).toBeLessThanOrEqual(6.001)
  })

  it('elle ne retient ni un arrêt ni un train déjà lent', () => {
    expect(adoucir(150, 0, 0, 0.05)).toBe(0)
    expect(adoucir(100, 104, 0, 0.05)).toBe(104)
  })
})

describe('le choix gardé', () => {
  beforeEach(() => localStorage.clear())

  it('absent, il le reste ; choisi, il est relu dans les deux sens', () => {
    expect(lirePreferences().vueDouce).toBeUndefined()
    for (const vueDouce of [true, false]) {
      ecrirePreferences({ ...lirePreferences(), vueDouce })
      expect(lirePreferences().vueDouce).toBe(vueDouce)
    }
  })

  it('abîmé, il est ignoré sans emporter les autres réglages', () => {
    localStorage.setItem(CLE_TRAIN, JSON.stringify({ vueDouce: 'oui', nuit: true }))
    expect(lirePreferences().vueDouce).toBeUndefined()
    expect(lirePreferences().nuit).toBe(true)
  })
})
