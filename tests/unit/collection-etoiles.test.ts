import { beforeEach, describe, expect, it } from 'vitest'
import type { Circuit, Element } from '../../src/domaine/circuit'
import { aEcarter, formesMontees } from '../../src/domaine/montes'
import { DONNEES_DEFAUT, assainir } from '../../src/domaine/sauvegarde'
import { signature } from '../../src/domaine/solveur'
import { useMagasin } from '../../src/etat/magasin'

const G: Element = { piece: 'courbe-grande', sens: 1 }
const rond: Circuit = { id: 'rond', nom: 'Le rond', elements: Array(8).fill(G) }
const m = () => useMagasin.getState()
const montees = () => formesMontees(m().favoris, m().montesRetires)

beforeEach(() => useMagasin.setState({ ...DONNEES_DEFAUT, oublies: [], marquage: null }))

describe('une étoile gagnée reste gagnée', () => {
  it('ne plus garder un circuit monté n’efface pas qu’il a été monté', () => {
    m().marquerMonte(rond)
    m().basculerFavori(rond)
    expect(m().favoris).toEqual([])
    expect(montees()).toEqual([signature(rond)])
    expect(aEcarter([], m().favoris, m().montesRetires)).toEqual([signature(rond)])
  })
  it('un circuit jamais monté ne laisse pas d’étoile en partant', () => {
    m().basculerFavori(rond)
    m().basculerFavori(rond)
    expect(montees()).toEqual([])
  })
  it('enlever le drapeau l’éteint vraiment, et « Annuler » la rallume', () => {
    m().marquerMonte(rond)
    m().basculerFavori(rond)
    m().marquerMonte({ ...rond, id: 'autre' })
    m().retirerMonte({ ...rond, id: 'autre' })
    expect(montees()).toEqual([])
    m().annulerMarquage()
    expect(montees()).toEqual([signature(rond)])
  })
  it('la mémoire se relit, et un fichier abîmé ne la casse pas', () => {
    expect(assainir({ montesRetires: ['GGGGGGGG', 'GGGGGGGG', 12, '<b>'] }).montesRetires).toEqual(['GGGGGGGG'])
    expect(assainir({ montesRetires: 'oups' }).montesRetires).toEqual([])
  })
})
