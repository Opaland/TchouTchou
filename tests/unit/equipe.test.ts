import { beforeEach, describe, expect, it } from 'vitest'
import { ecrireCopie } from '../../src/domaine/copie'
import { DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { lesConforts } from '../../src/etat/conforts'
import { CLE_EQUIPE, lireEquipe, useEquipe } from '../../src/etat/equipe'

describe('les prénoms de l’équipe restent sur l’appareil (issue 87)', () => {
  beforeEach(() => {
    localStorage.clear()
    useEquipe.getState().effacer()
  })

  it('gardés, relus, et jamais dans la copie de secours', () => {
    useEquipe.getState().jouer(['Zélie', 'Aristide'])
    expect(lireEquipe()).toEqual({ prenoms: ['Zélie', 'Aristide'], actif: true })
    const copie = ecrireCopie(DONNEES_DEFAUT, 0, undefined, false, lesConforts())
    expect(copie).not.toContain('Zélie')
    useEquipe.getState().arreter()
    expect(lireEquipe()).toEqual({ prenoms: ['Zélie', 'Aristide'], actif: false })
    useEquipe.getState().effacer()
    expect(localStorage.getItem(CLE_EQUIPE)).toBeNull()
  })

  it('un contenu abîmé ne casse rien', () => {
    for (const texte of ['{', '3', '{"prenoms":"Lou","actif":true}', '{"prenoms":["Lou"],"actif":true}']) {
      localStorage.setItem(CLE_EQUIPE, texte)
      expect(lireEquipe().actif).toBe(false)
    }
  })
})

describe('les prénoms effacés dans un autre onglet ne reviennent pas (issue 1090)', () => {
  beforeEach(() => {
    localStorage.clear()
    useEquipe.getState().effacer()
  })

  it('cet onglet suit l’effacement, et ne réécrit rien ensuite', () => {
    useEquipe.getState().jouer(['Zélie', 'Aristide'])
    // L'autre onglet efface.
    localStorage.removeItem(CLE_EQUIPE)
    window.dispatchEvent(new StorageEvent('storage', { key: CLE_EQUIPE }))
    expect(useEquipe.getState().prenoms).toEqual([])
    useEquipe.getState().arreter()
    expect(localStorage.getItem(CLE_EQUIPE)).toBeNull()
  })

  it('et suit aussi de nouveaux prénoms, ou une mémoire vidée', () => {
    localStorage.setItem(CLE_EQUIPE, JSON.stringify({ prenoms: ['Lou', 'Sam'], actif: true }))
    window.dispatchEvent(new StorageEvent('storage', { key: CLE_EQUIPE }))
    expect(useEquipe.getState().prenoms).toEqual(['Lou', 'Sam'])
    localStorage.clear()
    window.dispatchEvent(new StorageEvent('storage', { key: null }))
    expect(useEquipe.getState().prenoms).toEqual([])
  })
})

describe('« Tout remettre à neuf » emporte les prénoms, et se rattrape (issue 1089)', () => {
  beforeEach(() => {
    localStorage.clear()
    useEquipe.getState().effacer()
    useEquipe.getState().oublierAvant()
  })
  const e = () => useEquipe.getState()

  it('effacés, puis rendus tels quels', () => {
    e().jouer(['Lou', 'Max'])
    e().mettreANeuf(false)
    expect(localStorage.getItem(CLE_EQUIPE)).toBeNull()
    // Une seconde remise à neuf de suite ne perd pas ceux d'avant la première.
    e().mettreANeuf(true)
    e().rendre()
    expect(lireEquipe()).toEqual({ prenoms: ['Lou', 'Max'], actif: true })
  })

  it('ne remplacent jamais des prénoms saisis depuis, ni ne reviennent une fois oubliés', () => {
    e().jouer(['Lou', 'Max'])
    e().mettreANeuf(false)
    e().jouer(['Ana', 'Noé'])
    e().rendre()
    expect(e().prenoms).toEqual(['Ana', 'Noé'])
    e().mettreANeuf(false)
    e().oublierAvant()
    e().rendre()
    expect(e().prenoms).toEqual([])
  })
})
