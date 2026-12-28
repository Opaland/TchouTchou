import { beforeEach, describe, expect, it } from 'vitest'
import { effacerEtoiles, garderEtoiles, lireEtoiles, lireJeu } from '../../src/jeu/progression'

describe('remettre les étoiles à zéro', () => {
  beforeEach(() => localStorage.clear())

  it('efface celles d’un joueur, et de lui seul', () => {
    garderEtoiles('a', 3, 'renard')
    garderEtoiles('a', 2, 'grenouille')
    garderEtoiles('a', 1, 'panda')
    effacerEtoiles('grenouille')
    expect(lireEtoiles('grenouille')).toEqual({})
    expect(lireJeu()).toEqual({ renard: { a: 3 }, panda: { a: 1 } })
    effacerEtoiles('renard')
    expect(lireJeu()).toEqual({ panda: { a: 1 } })
  })
})
