/** Jouer à deux : à qui le tour, et ce que la carte de fin dit des étoiles déjà gagnées (issues 908 et 909). */
import { beforeEach, describe, expect, it } from 'vitest'
import { autresJoueurs, garderEtoiles, ouvert, recordGarde } from '../../src/jeu/progression'

describe('à qui le tour ?', () => {
  beforeEach(() => localStorage.clear())
  const noms = (joueur: Parameters<typeof autresJoueurs>[0]) => autresJoueurs(joueur).connus.map((j) => j.id)

  it('personne d’autre à proposer quand un seul joueur a des étoiles', () => {
    expect(noms('renard')).toEqual([])
    garderEtoiles('depart', 2, 'grenouille')
    expect(noms('grenouille')).toEqual([])
  })

  it('propose ceux qui ont déjà gagné, dans l’ordre du menu, jamais celui qui vient de jouer', () => {
    garderEtoiles('depart', 2, 'poussin')
    garderEtoiles('depart', 3, 'renard')
    garderEtoiles('depart', 1, 'grenouille')
    expect(noms('renard')).toEqual(['grenouille', 'poussin'])
    expect(noms('grenouille')).toEqual(['renard', 'poussin'])
    expect(noms('panda')).toEqual(['renard', 'grenouille', 'poussin'])
  })
})

it('la première fois à deux, tous les autres animaux sont libres ; un animal qui gagne n’est plus libre', () => {
  localStorage.clear()
  const libres = (joueur: Parameters<typeof autresJoueurs>[0]) => autresJoueurs(joueur).libres.map((j) => j.id)
  garderEtoiles('depart', 2, 'renard')
  expect(libres('renard')).toEqual(['grenouille', 'panda', 'poussin'])
  garderEtoiles('depart', 1, 'panda')
  expect(libres('renard')).toEqual(['grenouille', 'poussin'])
  expect(libres('panda')).toEqual(['grenouille', 'poussin'])
})

describe('le record', () => {
  it('se rappelle après une partie moins bonne, et seulement alors', () => {
    expect(recordGarde({ depart: 3 }, 'depart', 2)).toBe(3)
    expect(recordGarde({ depart: 2 }, 'depart', 1)).toBe(2)
    expect(recordGarde({ depart: 3 }, 'depart', 3)).toBeNull()
    expect(recordGarde({ depart: 1 }, 'depart', 2)).toBeNull()
    expect(recordGarde({ colline: 3 }, 'depart', 1)).toBeNull()
  })
})

it('un niveau réussi au relais reste ouvert, même si les précédents ne sont pas faits', () => {
  const ids = ['a', 'b', 'c', 'd', 'e']
  expect(ids.map((_, i) => ouvert(ids, { c: 2 }, i))).toEqual([true, false, true, true, false])
})
