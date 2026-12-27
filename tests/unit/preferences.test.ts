import { beforeEach, describe, expect, it } from 'vitest'
import { CLE_TRAIN, ecrirePreferences, lirePreferences } from '../../src/etat/preferences'

describe('réglages du train gardés sur l’appareil', () => {
  beforeEach(() => localStorage.clear())

  it('un appareil qui avait choisi le train « rapide » retrouve son train à grande vitesse', () => {
    localStorage.setItem(CLE_TRAIN, JSON.stringify({ son: false, modele: 'rapide', nuit: true, ambiance: true, pupitre: false, melodie: null, mesAirs: [] }))
    expect(lirePreferences()).toEqual({ son: false, modele: 'grandeVitesse', nuit: true, ambiance: true, pupitre: false, melodie: null, mesAirs: [] })
  })

  it('le train à grande vitesse choisi aujourd’hui est relu tel quel', () => {
    ecrirePreferences({ son: true, modele: 'grandeVitesse', nuit: false, ambiance: true, pupitre: false, melodie: null, mesAirs: [] })
    expect(lirePreferences().modele).toBe('grandeVitesse')
  })

  it('un modèle inconnu ramène à la locomotive de départ', () => {
    localStorage.setItem(CLE_TRAIN, JSON.stringify({ modele: 'fusee' }))
    expect(lirePreferences().modele).toBe('electrique')
  })
})
