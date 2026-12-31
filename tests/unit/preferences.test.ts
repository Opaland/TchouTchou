import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CLE_TRAIN, ecrirePreferences, lirePreferences } from '../../src/etat/preferences'

const CALME_DE_DEPART = { volumes: { train: 'normal', voix: 'normal', ambiance: 'normal' }, penche: true, secousses: true, fumee: true } as const

describe('réglages du train gardés sur l’appareil', () => {
  beforeEach(() => localStorage.clear())

  it('un appareil qui avait choisi le train « rapide » retrouve son train à grande vitesse', () => {
    localStorage.setItem(CLE_TRAIN, JSON.stringify({ son: false, modele: 'rapide', nuit: true, ambiance: true, pupitre: false, melodie: null, mesAirs: [] }))
    expect(lirePreferences()).toEqual({ ...CALME_DE_DEPART, son: false, modele: 'grandeVitesse', nuit: true, pupitre: false, melodie: null, mesAirs: [] })
  })

  it('le train à grande vitesse choisi aujourd’hui est relu tel quel', () => {
    ecrirePreferences({ ...CALME_DE_DEPART, son: true, modele: 'grandeVitesse', nuit: false, pupitre: false, melodie: null, mesAirs: [] })
    expect(lirePreferences().modele).toBe('grandeVitesse')
  })

  it('l’ambiance décochée avant « Au calme » reste coupée', () => {
    localStorage.setItem(CLE_TRAIN, JSON.stringify({ ambiance: false }))
    expect(lirePreferences().volumes).toEqual({ train: 'normal', voix: 'normal', ambiance: 'coupe' })
  })

  it('les réglages au calme sont relus, et une valeur abîmée revient à « normal »', () => {
    localStorage.setItem(CLE_TRAIN, JSON.stringify({ volumes: { train: 'doux', voix: 'coupe', ambiance: 'toString' }, fumee: false }))
    expect(lirePreferences()).toMatchObject({ volumes: { train: 'doux', voix: 'coupe', ambiance: 'normal' }, penche: true, secousses: true, fumee: false })
  })

  it('un modèle inconnu ramène à la locomotive de départ', () => {
    localStorage.setItem(CLE_TRAIN, JSON.stringify({ modele: 'fusee' }))
    expect(lirePreferences().modele).toBe('electrique')
  })
})

describe('navigation privée : l’appareil refuse d’écrire', () => {
  it('un réglage changé ne fait pas tomber la page, et vaut pour cette visite', () => {
    localStorage.clear()
    const refus = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('refusé', 'QuotaExceededError')
    })
    try {
      expect(() => ecrirePreferences({ ...CALME_DE_DEPART, son: false, modele: 'vapeur', nuit: true, pupitre: false, melodie: null, mesAirs: [] })).not.toThrow()
      expect(refus).toHaveBeenCalled()
    } finally {
      refus.mockRestore()
    }
    expect(lirePreferences().modele).toBe('electrique')
  })
})

describe('le temps choisi dans la nouvelle vue', () => {
  it('reste sur l’appareil ; un mot inconnu vaut beau temps', () => {
    ecrirePreferences({ ...lirePreferences(), meteo: 'vent' })
    expect(lirePreferences().meteo).toBe('vent')
    localStorage.setItem(CLE_TRAIN, JSON.stringify({ meteo: 'grêle' }))
    expect(lirePreferences().meteo).toBeUndefined()
  })
})
