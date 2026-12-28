import { beforeEach, describe, expect, it } from 'vitest'
import { ecrireCopie, lireCopie } from '../../src/domaine/copie'
import { DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { annulerReprise, CLE_JEU, choisirJoueur, garderEtoiles, JOUEURS, lireEtoiles, lireJoueur, lireJeu, reprendreJeu, type Joueur } from '../../src/jeu/progression'

const [PREMIER, SECOND] = JOUEURS.map((j) => j.id) as [Joueur, Joueur]

describe('un profil par joueur', () => {
  beforeEach(() => localStorage.clear())

  it('la progression d’avant les profils est celle du premier joueur, sans rien perdre ni réécrire', () => {
    const avant = '{"depart":3,"trois-gares":2,"colline":1}'
    localStorage.setItem(CLE_JEU, avant)
    expect(lireJoueur()).toBe(PREMIER)
    expect(lireEtoiles(PREMIER)).toEqual({ depart: 3, 'trois-gares': 2, colline: 1 })
    expect(lireEtoiles(SECOND)).toEqual({})
    choisirJoueur(SECOND)
    garderEtoiles('depart', 1, SECOND)
    expect(localStorage.getItem(CLE_JEU)).toBe(avant)
  })

  it('chacun ses étoiles, et l’appareil se souvient de qui joue', () => {
    garderEtoiles('a', 3, PREMIER)
    choisirJoueur(SECOND)
    garderEtoiles('a', 1, SECOND)
    expect(lireJoueur()).toBe(SECOND)
    expect(lireEtoiles()).toEqual({ a: 1 })
    expect(lireEtoiles(PREMIER)).toEqual({ a: 3 })
  })

  it('repart du premier joueur sur un contenu abîmé, sans toucher à ses étoiles', () => {
    garderEtoiles('a', 2, PREMIER)
    for (const texte of ['{', '[1]', 'null', '{"courant":"dragon","etoiles":{"dragon":{"a":3}}}', '{"etoiles":5}']) {
      localStorage.setItem('tchoutchou-jeu-joueurs-v1', texte)
      expect(lireJoueur()).toBe(PREMIER)
      expect(lireEtoiles()).toEqual({ a: 2 })
      expect(lireEtoiles(SECOND)).toEqual({})
    }
  })

  it('les étoiles de chacun partent dans la copie de secours, et la reprendre n’en retire aucune', () => {
    garderEtoiles('a', 3, PREMIER)
    garderEtoiles('b', 2, SECOND)
    const lue = lireCopie(ecrireCopie(DONNEES_DEFAUT, 0, lireJeu()), 0)
    expect(lue.ok).toBe(true)
    if (!lue.ok) return
    localStorage.clear()
    garderEtoiles('a', 1, PREMIER)
    garderEtoiles('c', 1, SECOND)
    reprendreJeu(lue.jeu)
    expect(lireEtoiles(PREMIER)).toEqual({ a: 3 })
    expect(lireEtoiles(SECOND)).toEqual({ b: 2, c: 1 })
  })

  it('une copie retouchée ne met ni joueur inconnu ni fausse étoile', () => {
    reprendreJeu({ dragon: { a: 3 }, [PREMIER]: { a: 9, b: 'x', c: 2 }, __proto__: { d: 1 } })
    reprendreJeu('oups')
    expect(lireJeu()).toEqual({ [PREMIER]: { c: 2 } })
  })
})

describe('annuler la reprise d’une copie', () => {
  beforeEach(() => localStorage.clear())

  it('retire les étoiles venues de la copie, et garde celles gagnées depuis', () => {
    garderEtoiles('a', 1, PREMIER)
    reprendreJeu({ [PREMIER]: { a: 3, b: 2, c: 1 }, [SECOND]: { a: 2 } })
    garderEtoiles('c', 3, PREMIER)
    annulerReprise()
    expect(lireEtoiles(PREMIER)).toEqual({ a: 1, c: 3 })
    expect(lireEtoiles(SECOND)).toEqual({})
  })
})
