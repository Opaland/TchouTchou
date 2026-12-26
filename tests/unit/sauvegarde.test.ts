import { describe, expect, it } from 'vitest'
import { cotesDepuisMesures, mesuresDepuisCotes } from '../../src/domaine/calibrage'
import { COTES_DEFAUT } from '../../src/domaine/pieces'
import { assainir, DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'

describe('calibrage', () => {
  it('déduit le rayon du diamètre du cercle', () => {
    const c = cotesDepuisMesures({ droiteLongue: 200, droiteCourte: 100, diametreCercle: 440 })
    expect(c).toMatchObject({ droiteLongue: 200, droiteCourte: 100, rayon: 200, rampe: 200 })
  })
  it('retrouve les mesures à partir des cotes', () => {
    expect(cotesDepuisMesures(mesuresDepuisCotes(COTES_DEFAUT))).toEqual(COTES_DEFAUT)
  })
  it('refuse les mesures invraisemblables', () => {
    const bon = { droiteLongue: 216, droiteCourte: 144, diametreCercle: 404 }
    expect(cotesDepuisMesures({ ...bon, droiteLongue: 0 })).toBeNull()
    expect(cotesDepuisMesures({ ...bon, droiteCourte: -5 })).toBeNull()
    expect(cotesDepuisMesures({ ...bon, diametreCercle: Number.NaN })).toBeNull()
    expect(cotesDepuisMesures({ ...bon, droiteCourte: 300 })).toBeNull()
    expect(cotesDepuisMesures({ ...bon, diametreCercle: Infinity })).toBeNull()
  })
})

describe('données enregistrées', () => {
  it('repart des valeurs par défaut quand tout est abîmé', () => {
    for (const brut of [null, undefined, 'x', 3, [], { inventaire: 'oups', cotes: { rayon: -1 }, favoris: 4, espace: [] }]) {
      expect(assainir(brut)).toEqual(DONNEES_DEFAUT)
    }
  })
  it('garde ce qui est sain et écarte le reste', () => {
    const d = assainir({
      inventaire: { 'courbe-grande': 8.7, rampe: -2, pilier: 'deux', 'droite-longue': 1e9 },
      cotes: { ...COTES_DEFAUT, rayon: 190 },
      favoris: [
        { circuit: { id: 'a', nom: 'Bon', elements: [{ piece: 'courbe-grande', sens: 1 }, { piece: 'droite-longue', sens: 7 }] }, ajoute: 5 },
        { circuit: { id: 'b', nom: 'Cassé', elements: [{ sens: 1 }] } },
        'n’importe quoi',
      ],
      espace: { largeur: 2000, profondeur: 1500 },
    })
    expect(d.inventaire).toEqual({ 'courbe-grande': 8, 'droite-longue': 999 })
    expect(d.cotes.rayon).toBe(190)
    expect(d.favoris).toHaveLength(1)
    expect(d.favoris[0]?.circuit.elements).toEqual([{ piece: 'courbe-grande', sens: 1 }, { piece: 'droite-longue' }])
    expect(d.espace).toEqual({ largeur: 2000, profondeur: 1500 })
  })
})
