import { beforeEach, describe, expect, it } from 'vitest'
import { CLE_JEU, garderEtoiles, lireEtoiles, ouvert } from '../../src/jeu/progression'

describe('la progression du jeu', () => {
  beforeEach(() => localStorage.clear())

  it('n’ouvre que le premier niveau au départ, puis le suivant d’un niveau réussi', () => {
    const ids = ['a', 'b', 'c']
    expect([0, 1, 2].map((i) => ouvert(ids, {}, i))).toEqual([true, false, false])
    expect([0, 1, 2].map((i) => ouvert(ids, { a: 1 }, i))).toEqual([true, true, false])
  })

  it('garde le meilleur résultat', () => {
    garderEtoiles('a', 3)
    garderEtoiles('a', 1)
    expect(lireEtoiles()).toEqual({ a: 3 })
  })

  it('repart de rien sur un contenu abîmé', () => {
    for (const texte of ['{', '[1]', 'null', '{"a":9,"b":"x"}']) {
      localStorage.setItem(CLE_JEU, texte)
      expect(lireEtoiles()).toEqual({})
    }
  })
})
