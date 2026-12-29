// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copiesAbimees, effacerCopies, mettreDeCote, remettreCopies } from '../../src/etat/decote'
import { CLE_TRAIN, ecrirePreferences, lirePreferences } from '../../src/etat/preferences'
import { useRefus } from '../../src/etat/refus'
import { choisirJoueur, CLE_JEU, effacerEtoiles, garderEtoiles, lireEtoiles } from '../../src/jeu/progression'

const CLE_JOUEURS = 'tchoutchou-jeu-joueurs-v1'
const air = () => lirePreferences().mesAirs

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('les étoiles du jeu abîmées', () => {
  it.each([
    ['coupées en route', '{"n1":3,"n2":'],
    ['qui ne sont plus une table', '[3,2]'],
    ['un niveau illisible', '{"n1":3,"n2":"deux"}'],
  ])('%s : mises de côté avant d’écrire par-dessus', (_, abime) => {
    localStorage.setItem(CLE_JEU, abime)
    garderEtoiles('n3', 1, 'renard')
    expect(copiesAbimees(CLE_JEU)).toEqual([abime])
    expect(lireEtoiles('renard').n3).toBe(1)
  })

  it.each([
    ['coupés en route', '{"courant":"panda","etoiles":{"panda":{"n1"'],
    ['des étoiles qui ne sont plus une table', '{"courant":"panda","etoiles":7}'],
    ['les étoiles d’un joueur illisibles', '{"courant":"panda","etoiles":{"panda":{"n1":9}}}'],
  ])('les autres joueurs, %s', (_, abime) => {
    localStorage.setItem(CLE_JOUEURS, abime)
    choisirJoueur('poussin')
    expect(copiesAbimees(CLE_JOUEURS)).toEqual([abime])
  })

  it('saines : aucune copie, même après une remise à zéro', () => {
    garderEtoiles('n1', 2, 'renard')
    choisirJoueur('panda')
    garderEtoiles('n1', 3, 'panda')
    garderEtoiles('n2', 1, 'panda')
    effacerEtoiles('renard')
    expect(copiesAbimees(CLE_JEU)).toEqual([])
    expect(copiesAbimees(CLE_JOUEURS)).toEqual([])
  })

  it('pas de place pour la copie : rien n’est écrit par-dessus, et on le dit', () => {
    localStorage.setItem(CLE_JEU, '{abime')
    const ecrire = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, cle, valeur) {
      if (cle.includes('abime')) throw new DOMException('plein', 'QuotaExceededError')
      ecrire.call(this, cle, valeur)
    })
    garderEtoiles('n1', 3, 'renard')
    expect(localStorage.getItem(CLE_JEU)).toBe('{abime')
    expect(useRefus.getState().refuse).toBe(true)
  })
})

describe('les préférences du train abîmées', () => {
  it.each([
    ['coupées en route', '{"son":false,"mesAirs":[['],
    ['qui ne sont plus une table', '"oups"'],
    ['un air illisible', '{"mesAirs":[[1,2,3]]}'],
    ['un air sur les clochettes illisible', '{"melodie":"do ré mi"}'],
    ['un réglage illisible', '{"nuit":"oui"}'],
    ['des volumes illisibles', '{"volumes":3}'],
  ])('%s : mises de côté avant d’écrire par-dessus', (_, abime) => {
    localStorage.setItem(CLE_TRAIN, abime)
    ecrirePreferences({ ...lirePreferences(), son: true })
    expect(copiesAbimees(CLE_TRAIN)).toEqual([abime])
    expect(air()).toEqual([])
  })

  it('saines ou anciennes : aucune copie', () => {
    localStorage.setItem(CLE_TRAIN, '{"ambiance":false,"modele":"rapide","melodie":null}')
    ecrirePreferences(lirePreferences())
    ecrirePreferences({ ...lirePreferences(), nuit: true })
    expect(copiesAbimees(CLE_TRAIN)).toEqual([])
  })

  it('la clé d’analyse n’entre pas dans la copie', () => {
    localStorage.setItem(CLE_TRAIN, '{"note":"sk-ant-api03-FAUSSE_cle-pour-le-test"')
    ecrirePreferences(lirePreferences())
    expect(copiesAbimees(CLE_TRAIN)).toEqual(['{"note":"(clé retirée)"'])
  })
})

describe('effacer les copies mises de côté, et les remettre', () => {
  const remplir = () => {
    localStorage.setItem('tchoutchou-v1-abime', '{un')
    localStorage.setItem('tchoutchou-v1-abime-2', '{deux')
    localStorage.setItem(`${CLE_JEU}-abime`, '{trois')
    localStorage.setItem('tchoutchou-v1-abime-vu', '3')
    localStorage.setItem('tchoutchou-v1', '{"state":{},"version":0}')
  }

  it('n’efface que les copies, et les rend telles quelles', () => {
    remplir()
    const effacees = effacerCopies(['tchoutchou-v1', CLE_JEU])
    expect(Object.keys(localStorage).sort()).toEqual(['tchoutchou-v1', 'tchoutchou-v1-abime-vu'])
    expect(remettreCopies(effacees)).toBe(true)
    expect(copiesAbimees('tchoutchou-v1')).toEqual(['{un', '{deux'])
    expect(copiesAbimees(CLE_JEU)).toEqual(['{trois'])
  })

  it('une copie faite entre-temps n’est pas écrasée par celle qu’on remet', () => {
    remplir()
    const effacees = effacerCopies(['tchoutchou-v1'])
    mettreDeCote('tchoutchou-v1', '{neuve')
    remettreCopies(effacees)
    expect(copiesAbimees('tchoutchou-v1')).toEqual(['{neuve', '{un', '{deux'])
  })

  it('pas de place pour les remettre : on le dit', () => {
    remplir()
    const effacees = effacerCopies(['tchoutchou-v1'])
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('plein', 'QuotaExceededError')
    })
    expect(remettreCopies(effacees)).toBe(false)
  })
})
