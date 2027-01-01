import { describe, expect, it } from 'vitest'
import { CARTES, EXEMPLAIRES } from '../../src/domaine/cartes'

describe('cartes d’action (issue 75)', () => {
  it('les cinq ordres de l’issue', () => {
    expect(CARTES.map((c) => c.id)).toEqual(['arret', 'sifflet', 'demi-tour', 'doucement', 'attends'])
  })
  it('reconnaissables sans la couleur : à chaque carte son contour et son mot, en plus de sa couleur', () => {
    for (const cle of ['forme', 'mot', 'couleur'] as const) expect(new Set(CARTES.map((c) => c[cle])).size, cle).toBe(CARTES.length)
  })
  it('chaque contour se voit sur le blanc : 3 pour 1 au moins (issue 1114)', () => {
    const canal = (hex: string) => {
      const c = parseInt(hex, 16) / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }
    for (const { id, couleur } of CARTES) {
      const [r, v, b] = [1, 3, 5].map((i) => canal(couleur.slice(i, i + 2))) as [number, number, number]
      expect(1.05 / (0.2126 * r + 0.7152 * v + 0.0722 * b + 0.05), id).toBeGreaterThanOrEqual(3)
    }
  })
  it('deux de chaque sur la planche : un circuit peut avoir deux arrêts', () => {
    expect(EXEMPLAIRES).toBe(2)
  })
})
