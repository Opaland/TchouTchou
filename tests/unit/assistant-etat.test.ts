// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { useAssistant } from '../../src/etat/assistant'
import { useCle } from '../../src/etat/cle'
import { useMagasin } from '../../src/etat/magasin'

const CLE = 'sk-ant-essai-0123456789-abcdefghijklmnop'

describe('la demande à Claude suit ce qui change autour d’elle', () => {
  beforeEach(() => {
    useCle.setState({ cle: CLE })
    useAssistant.setState({ envie: 'un pont', etape: 'saisie', message: '', choix: [], souci: null })
  })

  it('effacer la clé arrête la demande en route', () => {
    useAssistant.setState({ etape: 'attente' })
    useCle.getState().effacer()
    expect(useAssistant.getState().etape).toBe('saisie')
  })

  it('une caisse qui change retire des conseils qui ne se monteraient peut-être plus', () => {
    useAssistant.setState({ etape: 'reponse', message: 'Voici.' })
    useMagasin.setState({ inventaire: { 'courbe-grande': 2 } })
    expect(useAssistant.getState()).toMatchObject({ etape: 'saisie', message: '', envie: 'un pont' })
  })

  it('une caisse qui change pendant l’attente arrête la demande', () => {
    useAssistant.setState({ etape: 'attente' })
    useMagasin.setState({ inventaire: { 'courbe-grande': 3 } })
    expect(useAssistant.getState().etape).toBe('saisie')
  })

  it('les conseils gardés de côté s’effacent aussi quand la caisse change', () => {
    useAssistant.setState({ etape: 'reponse', message: 'Voici.' })
    useAssistant.getState().recommencer()
    expect(useAssistant.getState().message).toBe('Voici.')
    useMagasin.setState({ inventaire: { 'courbe-grande': 4 } })
    expect(useAssistant.getState().message).toBe('')
  })

  it('la même caisse relue ne retire rien', () => {
    useAssistant.setState({ etape: 'reponse', message: 'Voici.' })
    useMagasin.setState({ inventaire: { ...useMagasin.getState().inventaire } })
    expect(useAssistant.getState().message).toBe('Voici.')
  })
})
