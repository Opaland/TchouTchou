// @vitest-environment jsdom
/** Recharger la page sur la fiche d'un circuit gardé (issue 440). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const rond = { id: 'atelier-x', nom: 'Que des virages', elements: Array(8).fill({ piece: 'courbe-grande', sens: 1 }) }
const ovale = { id: 'idee-y', nom: 'Ovale', elements: rond.elements.flatMap((e, i) => (i % 4 === 0 ? [e, { piece: 'droite-longue' }] : [e])) }

/** Une page qui s'ouvre : tous les modules repartent de zéro, les stockages restent. */
async function ouvrirPage(type: 'navigate' | 'reload') {
  vi.resetModules()
  vi.spyOn(window.performance, 'getEntriesByType').mockReturnValue([{ type } as unknown as PerformanceEntry])
  return (await import('../../src/etat/magasin')).useMagasin
}

beforeEach(() => {
  sessionStorage.clear()
  localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { favoris: [{ circuit: rond, ajoute: 1 }] }, version: 0 }))
})
afterEach(() => vi.restoreAllMocks())

describe('recharger la page sur une fiche', () => {
  it('d’un circuit gardé, ouvert depuis les défis : on y revient, et « Retour » mène toujours aux défis', async () => {
    const page = await ouvrirPage('navigate')
    page.setState({ defis: true, onglet: 'favoris', ouvert: rond as never })
    const s = (await ouvrirPage('reload')).getState()
    expect(s.ouvert?.nom).toBe('Que des virages')
    expect(s).toMatchObject({ defis: true, onglet: 'favoris', atelier: false })
  })
  it('refermée avant de recharger, elle ne revient pas', async () => {
    const page = await ouvrirPage('navigate')
    page.getState().ouvrir(rond as never)
    page.getState().ouvrir(null)
    expect((await ouvrirPage('reload')).getState().ouvert).toBeNull()
  })
  it('d’une idée jamais gardée, ou dont on ne veut plus : la liste, comme avant', async () => {
    let page = await ouvrirPage('navigate')
    page.getState().ouvrir(ovale as never)
    page = await ouvrirPage('reload')
    expect(page.getState().ouvert).toBeNull()
    page.getState().ouvrir(rond as never)
    page.getState().basculerFavori(rond as never)
    expect((await ouvrirPage('reload')).getState().ouvert).toBeNull()
  })
  it('une visite neuve dans le même onglet s’ouvre sur les idées', async () => {
    ;(await ouvrirPage('navigate')).getState().ouvrir(rond as never)
    const s = (await ouvrirPage('navigate')).getState()
    expect(s.ouvert).toBeNull()
    expect(s.onglet).toBe('idees')
  })
  it('l’atelier ouvert depuis la fiche passe devant elle', async () => {
    const page = await ouvrirPage('navigate')
    page.getState().ouvrir(rond as never)
    page.getState().ouvrirAtelier(rond as never)
    const s = (await ouvrirPage('reload')).getState()
    expect(s.atelier).toBe(true)
    expect(s.ouvert).toBeNull()
  })
  it.each(['defis', 'collection', 'reves', 'croiser'] as const)('« Ma pièce », ouverte depuis une fiche non gardée de l’écran « %s » : on retrouve cet écran, sans elle', async (ecran) => {
    let page = await ouvrirPage('navigate')
    page.setState({ [ecran]: true, onglet: 'rails', ouvert: ovale as never })
    page.setState({ pieceOuverte: true })
    page = await ouvrirPage('reload')
    expect(page.getState()).toMatchObject({ [ecran]: true, onglet: 'rails', ouvert: null, pieceOuverte: false })
    // Et elle ne revient pas au rechargement d'après.
    page.setState({ [ecran]: false })
    expect((await ouvrirPage('reload')).getState().pieceOuverte).toBe(false)
  })
  it('« Ma pièce », ouverte depuis une fiche gardée ou depuis les idées, revient toujours', async () => {
    let page = await ouvrirPage('navigate')
    page.setState({ defis: true, ouvert: rond as never, pieceOuverte: true })
    page = await ouvrirPage('reload')
    expect(page.getState()).toMatchObject({ defis: true, pieceOuverte: true })
    page.setState({ defis: false, ouvert: null })
    expect((await ouvrirPage('reload')).getState()).toMatchObject({ onglet: 'idees', pieceOuverte: true })
  })
  it.each(['defis', 'collection', 'reves', 'croiser'] as const)('l’écran « %s », ouvert sans fiche, revient aussi (issue 897) ; refermé, non', async (ecran) => {
    let page = await ouvrirPage('navigate')
    page.setState({ [ecran]: true, onglet: 'rails' })
    page = await ouvrirPage('reload')
    expect(page.getState()).toMatchObject({ [ecran]: true, onglet: 'rails', ouvert: null })
    page.setState({ [ecran]: false })
    expect((await ouvrirPage('reload')).getState()[ecran]).toBe(false)
  })
})
