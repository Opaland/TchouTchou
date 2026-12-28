import { describe, expect, it } from 'vitest'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { NIVEAUX } from '../../src/jeu/domaine/niveaux'
import { creerPartie, etoiles, etoilesEnJeu } from '../../src/jeu/domaine/partie'

const nouvelle = () => creerPartie(NIVEAUX[0]!, indexer(catalogue(COTES_DEFAUT)))

describe('le score en direct', () => {
  it('part à trois étoiles, en perd une au premier « Boum ! » et une quand le temps est passé', () => {
    const p = nouvelle()
    expect(etoilesEnJeu(p)).toBe(3)
    p.boums = 2
    expect(etoilesEnJeu(p)).toBe(2)
    p.temps = p.niveau.temps + 1
    expect(etoilesEnJeu(p)).toBe(1)
  })

  it('est celui qui sera gagné à la victoire ; avant, rien n’est gagné', () => {
    const p = nouvelle()
    p.boums = 1
    expect(etoiles(p)).toBe(0)
    p.gagnee = true
    expect(etoiles(p)).toBe(etoilesEnJeu(p))
  })
})
