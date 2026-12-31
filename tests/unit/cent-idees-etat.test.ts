// @vitest-environment jsdom
/** Les anciens constats bas du groupe « idées » : ce que l'application retient. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Circuit } from '../../src/domaine/circuit'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { proposer } from '../../src/domaine/solveur'
import { CAISSE_50 } from './caisses'

const G = { piece: 'courbe-grande', sens: 1 as const }
const rond: Circuit = { id: 'atelier-x', nom: 'Le pont', elements: Array(8).fill(G) }
const cat = indexer(catalogue(COTES_DEFAUT))
const lot = (graine: number, dejaVus: string[] = []) => proposer(CAISSE_50, cat, { graine, essais: 2500, nombre: 6, largeur: 40, dejaVus })
const ids = (l: ReturnType<typeof lot>) => l.map((p) => p.circuit.id)

/** Une page qui s'ouvre : tous les modules repartent de zéro, les stockages restent. */
async function ouvrirPage(type: 'navigate' | 'reload' = 'navigate') {
  vi.resetModules()
  vi.spyOn(window.performance, 'getEntriesByType').mockReturnValue([{ type } as unknown as PerformanceEntry])
  return (await import('../../src/etat/magasin')).useMagasin
}
beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
})
afterEach(() => vi.restoreAllMocks())

describe('un circuit modifié', () => {
  it('ne prend pas le nom de l’ancien (issue 153)', async () => {
    const page = await ouvrirPage()
    // Une idée jamais gardée : son nom est libre.
    page.getState().ouvrirAtelier(rond)
    expect(page.getState().brouillon?.nom).toBe('Le pont')
    page.setState({ favoris: [{ circuit: rond, ajoute: 1 }] })
    page.getState().ouvrirAtelier(rond)
    expect(page.getState().brouillon?.nom).toBe('Le pont (2)')
    page.setState({ favoris: [{ circuit: rond, ajoute: 1 }, { circuit: { ...rond, id: 'b', nom: 'Le pont (2)' }, ajoute: 2 }] })
    page.getState().ouvrirAtelier(rond)
    expect(page.getState().brouillon?.nom).toBe('Le pont (3)')
    // Modifié à son tour, il ne devient pas « Le pont (2) (2) ».
    page.getState().ouvrirAtelier({ ...rond, nom: 'Le pont (2)' })
    expect(page.getState().brouillon?.nom).toBe('Le pont (3)')
  })
})

describe('« Je veux… » réglé cran par cran', () => {
  it('ne compte comme vu que le dernier lot (issue 385)', async () => {
    const page = await ouvrirPage()
    const m = page.getState()
    page.setState({ inventaire: CAISSE_50 })
    const [avant, a, b] = [lot(1), lot(2), lot(3)]
    m.definirPropositions(avant, 1)
    m.definirTaille(20)
    m.definirPropositions(a, 1)
    m.definirTaille(25)
    // Le lot du début, lui, était à l'écran.
    expect(page.getState().dejaVus).toEqual(ids(avant))
    m.definirPropositions(b, 1)
    expect(new Set(page.getState().dejaVus)).toEqual(new Set([...ids(avant), ...ids(b)]))
    expect(page.getState().recentes).toHaveLength(avant.length + b.length)
  })
  it('compte un lot qu’on a regardé : idées suivantes, circuit ouvert, ou « Voir les idées »', async () => {
    for (const regarder of ['autres', 'ouvrir', 'voir'] as const) {
      localStorage.clear()
      const page = await ouvrirPage()
      const m = page.getState()
      const a = lot(2)
      m.definirTaille(20)
      m.definirPropositions(a, 1)
      if (regarder === 'autres') {
        m.definirPropositions(null, 2)
        m.definirPropositions(lot(3), 2)
      }
      if (regarder === 'ouvrir') m.ouvrir(a[0]!.circuit)
      if (regarder === 'voir') m.finirReglage()
      m.definirTaille(25)
      expect(page.getState().dejaVus, regarder).toEqual(expect.arrayContaining(ids(a)))
    }
  })
})

describe('recharger la page sur un deuxième circuit', () => {
  const paireOuverte = async () => {
    const page = await ouvrirPage()
    const trouve = lot(1).find((p) => p.famille !== 'cercle')!
    page.setState({ favoris: [{ circuit: trouve.circuit, ajoute: 1 }] })
    page.getState().ouvrirDeuxieme({ premier: rond, adapte: null, trouve, reste: 'cle' })
    return trouve
  }
  it('garde le chemin vers le premier (issue 961)', async () => {
    const trouve = await paireOuverte()
    const page = await ouvrirPage('reload')
    expect(page.getState().ouvert?.id).toBe(trouve.circuit.id)
    page.getState().refermer()
    expect(page.getState().ouvert).toMatchObject({ nom: 'Le pont', elements: rond.elements })
    expect(page.getState().paire).toMatchObject({ revenu: true, reste: 'cle' })
    // Une seconde fois, on sort pour de bon.
    page.getState().refermer()
    expect(page.getState().ouvert).toBeNull()
  })
  it('ignore un premier abîmé', async () => {
    const trouve = await paireOuverte()
    const garde = JSON.parse(sessionStorage.getItem('tchoutchou-fiche')!)
    for (const paire of [{ ...garde.paire, suite: '?!' }, { ...garde.paire, trouve: [] }, 'x']) {
      sessionStorage.setItem('tchoutchou-fiche', JSON.stringify({ ...garde, paire }))
      const s = (await ouvrirPage('reload')).getState()
      expect(s.ouvert?.id).toBe(trouve.circuit.id)
      expect(s.paire).toBeNull()
    }
  })
})

describe('la pièce effacée, tous les circuits d’avant écartés', () => {
  it('l’écran cherche d’autres circuits au lieu de rester vide (issue 438)', async () => {
    const page = await ouvrirPage()
    const m = () => page.getState()
    page.setState({ inventaire: CAISSE_50 })
    const [seul, autre] = lot(1)
    m().definirPropositions([seul!, autre!], 1)
    m().definirPiece({ largeur: 3000, profondeur: 2500, meubles: [] })
    m().basculerEcart(seul!.circuit)
    m().definirPiece(null)
    // Il en reste un à montrer : le lot revient tel quel.
    expect(m().propositions).toHaveLength(2)
    m().definirPiece({ largeur: 3000, profondeur: 2500, meubles: [] })
    m().basculerEcart(autre!.circuit)
    m().definirPiece(null)
    expect(m().propositions).toBeNull()
  })
})
