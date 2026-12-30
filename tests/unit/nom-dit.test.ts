import { describe, expect, it } from 'vitest'
import { VEHICULES } from '../../src/domaine/materiel'
import { catalogue, COTES_DEFAUT } from '../../src/domaine/pieces'
import { nomDitDe } from '../../src/vues/nom-dit'

describe('le nom qu’une pièce dit quand on la touche', () => {
  const pieces = catalogue(COTES_DEFAUT)
  const dit = (id: string) => nomDitDe(id, [...pieces, ...VEHICULES].find((p) => p.id === id)!.nom)
  it('les mêmes mots que le guide de montage, avec le bon article', () => {
    expect(dit('courbe-grande')).toBe('La grande courbe.')
    expect(dit('droite-longue')).toBe('La droite longue.')
    expect(dit('droite-54-trous')).toBe('La mini-droite à deux creux.')
    expect(dit('aiguillage-gauche')).toBe('L’aiguillage à gauche.')
    expect(dit('aiguillage-y')).toBe('Le i grec à un bouton.')
    expect(dit('clochette-brio')).toBe('Le rail à clochette.')
  })
  it('un nom court pour ce qui s’écrit long', () => {
    expect(dit('gare')).toBe('La gare.')
    expect(dit('grand-pont')).toBe('Le grand pont.')
    expect(dit('wagon')).toBe('Le wagon.')
    expect(nomDitDe('animal', 'Vache')).toBe('La vache.')
    expect(nomDitDe('passage', 'Passage')).toBe('Le passage à niveau.')
  })
  it('chaque pièce et chaque véhicule a son nom, tous différents', () => {
    const noms = [...pieces, ...VEHICULES].map((p) => nomDitDe(p.id, p.nom))
    expect(new Set(noms).size).toBe(noms.length)
    for (const n of noms) expect(n).toMatch(/^(La |Le |L’)\p{Ll}.*\.$/u)
  })
})
