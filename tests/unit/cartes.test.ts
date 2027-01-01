import { describe, expect, it } from 'vitest'
import { CARTES, EXEMPLAIRES } from '../../src/domaine/cartes'

describe('cartes d’action (issue 75)', () => {
  it('les cinq ordres de l’issue', () => {
    expect(CARTES.map((c) => c.id)).toEqual(['arret', 'sifflet', 'demi-tour', 'doucement', 'attends'])
  })
  it('reconnaissables sans la couleur : à chaque carte son contour et son mot, en plus de sa couleur', () => {
    for (const cle of ['forme', 'mot', 'couleur'] as const) expect(new Set(CARTES.map((c) => c[cle])).size, cle).toBe(CARTES.length)
  })
  it('deux de chaque sur la planche : un circuit peut avoir deux arrêts', () => {
    expect(EXEMPLAIRES).toBe(2)
  })
})
