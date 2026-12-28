/** Où l'on pose les gares et les boutons d'aiguillage : jamais l'un sur l'autre. */
import { describe, expect, it } from 'vitest'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { NIVEAUX } from '../../src/jeu/domaine/niveaux'
import { echelleRepere, placeAiguillage, placeGares, sensVoie } from '../../src/jeu/domaine/places'
import { aiguillages, construireReseau } from '../../src/jeu/domaine/reseau'

const cat = indexer(catalogue(COTES_DEFAUT))
const ecarts = (pts: Array<{ x: number; y: number }>) => pts.flatMap((a, i) => pts.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y)))

describe('les places sur la table', () => {
  for (const n of NIVEAUX) {
    const r = construireReseau(n.reseau, cat)
    it(`${n.id} : deux gares ne sont jamais construites l’une dans l’autre`, () => {
      // Un quai fait 180 mm de long, la gare déborde de côté.
      for (const d of ecarts([...placeGares(r, n.gares).values()])) expect(d).toBeGreaterThanOrEqual(200)
    })
    it(`${n.id} : chaque bouton d’aiguillage se touche seul`, () => {
      // Un bouton fait 75 mm de large.
      for (const d of ecarts(aiguillages(r).map((a) => placeAiguillage(r, a)))) expect(d).toBeGreaterThanOrEqual(80)
    })
  }

  it('chaque voie d’un aiguillage a son dessin : tout droit et de côté', () => {
    const r = construireReseau(NIVEAUX[3]!.reseau, cat)
    for (const a of aiguillages(r)) {
      const sens = a.voies.map((_, i) => sensVoie(r, a, i))
      expect(new Set(sens).size).toBe(sens.length)
      expect(sens).toContain('droit')
    }
  })
})

describe('les panneaux et pastilles vus de près', () => {
  it('ne grossissent plus au-delà de leur part de l’image, et restent tels quels de loin', () => {
    const ouverture = Math.PI / 2
    // Champ de 90° : à la profondeur d, l'image fait 2 d de haut.
    expect(echelleRepere(6, 20, ouverture, 0.075)).toBeCloseTo(0.5)
    expect(6 * echelleRepere(6, 10, ouverture, 0.075)).toBeCloseTo(0.075 * 20)
    expect(echelleRepere(6, 400, ouverture, 0.075)).toBe(1)
    expect(echelleRepere(6, -5, ouverture, 0.075)).toBe(0)
  })
})
