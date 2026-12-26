import { beforeEach, describe, expect, it } from 'vitest'
import { useMagasin } from '../../src/etat/magasin'

describe('la caisse', () => {
  beforeEach(() => useMagasin.setState({ inventaire: { arbre: 5, gare: 2 }, avant: null }))

  it('« remplacer » borne ce qu’on lui verse, et garde l’ancienne caisse pour l’annulation', () => {
    useMagasin.getState().remplacerInventaire({ tunnel: 5000.7, pilier: 2.9, rampe: 0, gare: -3 })
    expect(useMagasin.getState().inventaire).toEqual({ tunnel: 999, pilier: 2 })
    expect(useMagasin.getState().avant).toEqual({ arbre: 5, gare: 2 })
    useMagasin.getState().annuler()
    expect(useMagasin.getState().inventaire).toEqual({ arbre: 5, gare: 2 })
  })

  it('« ajouter » ne dépasse pas la borne en additionnant', () => {
    useMagasin.getState().ajouter({ arbre: 999, tunnel: 1 })
    expect(useMagasin.getState().inventaire).toEqual({ arbre: 999, gare: 2, tunnel: 1 })
  })

  it('« régler » borne une saisie démesurée', () => {
    useMagasin.getState().regler('arbre', 5000)
    expect(useMagasin.getState().inventaire.arbre).toBe(999)
  })

  it('l’annulation d’un grand changement est gardée sur l’appareil, et relue assainie', async () => {
    useMagasin.getState().viderInventaire()
    const garde = JSON.parse(localStorage.getItem('tchoutchou-v1')!)
    expect(garde.state.avant).toEqual({ arbre: 5, gare: 2 })
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ ...garde, state: { ...garde.state, avant: { arbre: 1e9, gare: 'deux', tunnel: 3.5 } } }))
    await useMagasin.persist.rehydrate()
    expect(useMagasin.getState().avant).toEqual({ arbre: 999, tunnel: 3 })
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ ...garde, state: { ...garde.state, avant: 'rien' } }))
    await useMagasin.persist.rehydrate()
    expect(useMagasin.getState().avant).toBeNull()
  })
})
