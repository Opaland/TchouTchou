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
