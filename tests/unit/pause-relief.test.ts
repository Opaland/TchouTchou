// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { annulerConforts, confortsEnPlus, lesConforts, reprendreConforts } from '../../src/etat/conforts'
import { sansJeu, sansRelief } from '../../src/etat/pause'
import { sansPlateau } from '../../src/etat/sansPlateau'

describe('les pauses du relief et de « Chef de gare » (issue 1078)', () => {
  beforeEach(() => {
    sansRelief.garder(false)
    sansJeu.garder(false)
  })

  it('rien n’est en pause au départ', () => {
    expect(sansRelief.actif()).toBe(false)
    expect(sansJeu.actif()).toBe(false)
  })

  it('partent avec la copie de secours ; la reprendre remet les pauses, l’annuler les enlève', () => {
    sansRelief.garder(true)
    expect(lesConforts()).toMatchObject({ sansRelief: true, sansJeu: false })
    sansRelief.garder(false)
    expect(confortsEnPlus({ sansRelief: true, sansJeu: true })).toEqual(['« Pause du relief »', '« Pause de Chef de gare »'])
    reprendreConforts({ sansRelief: true })
    expect(sansRelief.actif()).toBe(true)
    annulerConforts()
    expect(sansRelief.actif()).toBe(false)
  })
})

describe('le plateau coupé par les parents (issue 1095)', () => {
  it('est allumé au départ, voyage avec la copie de secours et s’annule', () => {
    sansPlateau.garder(false)
    expect(sansPlateau.actif()).toBe(false)
    expect(confortsEnPlus({ sansPlateau: true })).toEqual(['« Montage sans plateau à préparer »'])
    reprendreConforts({ sansPlateau: true })
    expect(lesConforts()).toMatchObject({ sansPlateau: true })
    annulerConforts()
    expect(sansPlateau.actif()).toBe(false)
  })
})
