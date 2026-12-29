/** Jouer à deux : à qui le tour, et ce que la carte de fin dit des étoiles déjà gagnées (issues 908 et 909). */
import { beforeEach, describe, expect, it } from 'vitest'
import { autresJoueurs, choisirJoueur, effacerEtoiles, garderEtoiles, lireEtoiles, lireRecus, ouvert, recevoir, recordGarde } from '../../src/jeu/progression'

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

describe('un niveau reçu au relais', () => {
  beforeEach(() => localStorage.clear())
  const ids = ['a', 'b', 'c', 'd']
  const ouverts = (joueur: Parameters<typeof lireRecus>[0]) => ids.filter((_, i) => ouvert(ids, lireEtoiles(joueur), i, lireRecus(joueur)))

  it('reste ouvert à qui l’a reçu, même sans victoire, et à lui seul', () => {
    recevoir('c', 'panda')
    // Changer de joueur ou gagner ailleurs réécrit la même place : rien ne s'y perd.
    choisirJoueur('panda')
    garderEtoiles('a', 1, 'grenouille')
    expect(ouverts('panda')).toEqual(['a', 'c'])
    expect(ouverts('grenouille')).toEqual(['a', 'b'])
    // Reçu n'est pas réussi : l'animal reste libre, sans étoile.
    expect(autresJoueurs('renard').libres.map((j) => j.id)).toContain('panda')
  })

  it('se referme quand on remet le joueur à zéro', () => {
    recevoir('c', 'renard')
    recevoir('c', 'panda')
    effacerEtoiles('renard')
    expect(ouverts('renard')).toEqual(['a'])
    expect(ouverts('panda')).toEqual(['a', 'c'])
  })

  it('un contenu abîmé n’ouvre rien', () => {
    localStorage.setItem('tchoutchou-jeu-joueurs-v1', '{"courant":"panda","etoiles":{},"recus":{"panda":5}}')
    expect(lireRecus('panda')).toEqual([])
  })
})
