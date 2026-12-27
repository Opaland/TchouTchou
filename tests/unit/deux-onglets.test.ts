import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Circuit, Element } from '../../src/domaine/circuit'
import { DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { copieAnnulable, useMagasin } from '../../src/etat/magasin'

const G: Element = { piece: 'courbe-grande', sens: 1 }
const L: Element = { piece: 'droite-longue' }
const rond: Circuit = { id: 'f1', nom: 'Le rond', elements: Array<Element>(8).fill(G) }
const stade: Circuit = { id: 'f2', nom: 'Le stade', elements: [L, G, G, G, G, L, G, G, G, G] }
const NOM = 'tchoutchou-v1'
const m = () => useMagasin.getState()
const garde = () => JSON.parse(localStorage.getItem(NOM)!).state

/** Ce que fait un autre onglet : il écrit l'état entier, et le navigateur prévient celui-ci. */
function ailleurs(change: (etat: Record<string, unknown>) => Record<string, unknown>, prevenir = true) {
  const texte = JSON.stringify({ state: change(garde()), version: 0 })
  localStorage.setItem(NOM, texte)
  if (prevenir) window.dispatchEvent(new StorageEvent('storage', { key: NOM, newValue: texte }))
}

beforeEach(() => {
  useMagasin.setState({ ...DONNEES_DEFAUT, ouvert: null, onglet: 'idees', propositions: null, marquage: null, avant: null, plusAvant: [], avantCopie: null, memoireAvant: null, defis: false })
})

describe('deux onglets ouverts', () => {
  it('un circuit rangé ailleurs survit à ce qu’on fait ici', () => {
    ailleurs((e) => ({ ...e, favoris: [{ circuit: rond, ajoute: 1000 }] }))
    m().reglerMateriel('locomotive', 1)
    expect(garde().favoris.map((f: { circuit: Circuit }) => f.circuit.nom)).toEqual(['Le rond'])
    expect(garde().materiel.locomotive).toBe(1)
  })

  it('un onglet endormi, que personne n’a prévenu, relit en se réveillant', () => {
    ailleurs((e) => ({ ...e, favoris: [{ circuit: rond, ajoute: 1000 }] }), false)
    expect(m().favoris).toEqual([])
    document.dispatchEvent(new Event('visibilitychange'))
    expect(m().favoris).toHaveLength(1)
  })

  it('n’écrit pas en réponse : deux onglets se renverraient la balle sans fin', () => {
    const ecrire = vi.spyOn(Storage.prototype, 'setItem')
    ailleurs((e) => ({ ...e, inventaire: { 'droite-longue': 3 } }))
    expect(m().inventaire).toEqual({ 'droite-longue': 3 })
    // Une seule écriture : celle de l'autre onglet.
    expect(ecrire).toHaveBeenCalledTimes(1)
    ecrire.mockRestore()
  })

  it('garde l’écran ouvert et le lot affiché, tant que la caisse n’a pas bougé', () => {
    const lot = [{ circuit: stade }] as never
    useMagasin.setState({ inventaire: { 'courbe-grande': 16, 'droite-longue': 4 }, ecartes: [rond], voulu: { pont: 1 }, propositions: lot, graine: 7, ouvert: stade, onglet: 'idees' })
    ailleurs((e) => ({ ...e, graine: 12, lot: null, montesRetires: ['GGGGGGGG'], atelier: true }))
    expect(m().montesRetires).toEqual(['GGGGGGGG'])
    expect(m().propositions).toBe(lot)
    expect(m()).toMatchObject({ graine: 7, ouvert: stade, onglet: 'idees', atelier: false })
    ailleurs((e) => ({ ...e, inventaire: { 'courbe-grande': 12 } }))
    expect(m().propositions).not.toBe(lot)
  })

  it('le circuit posé dans l’atelier ouvert ici n’est pas remplacé', () => {
    m().releverDefi('pont')
    m().poser([G, G, L])
    ailleurs((e) => ({ ...e, atelier: false, brouillon: null, horsDefi: null, essais: [], materiel: { locomotive: 2, wagon: 0, voiture: 0 } }))
    expect(m().brouillon?.elements).toHaveLength(3)
    expect(m().horsDefi).not.toBeNull()
    expect(m().materiel.locomotive).toBe(2)
  })

  it('un défi en cours dans l’autre onglet ne prend pas la place du circuit personnel ici', () => {
    ailleurs((e) => ({ ...e, atelier: true, brouillon: { elements: [G, G], nom: '', defi: 'pont' }, horsDefi: { brouillon: { elements: [L], nom: 'À moi' }, brouillonAvant: null } }))
    expect(m().brouillon?.nom).toBe('À moi')
    expect(m().essais.map((b) => b.defi)).toEqual(['pont'])
  })

  it('« Annuler » ne fait pas disparaître ce que l’autre onglet vient de ranger', () => {
    m().marquerMonte(rond)
    ailleurs((e) => ({ ...e, favoris: [...(e.favoris as unknown[]), { circuit: stade, ajoute: 2000 }] }))
    m().annulerMarquage()
    expect(m().favoris.map((f) => f.circuit.nom)).toContain('Le stade')
  })

  it('une copie reprise s’annule encore si l’autre onglet n’a touché à rien de ce qu’elle contient', () => {
    m().reprendreCopie({ ...DONNEES_DEFAUT, inventaire: { 'droite-longue': 9 }, favoris: [{ circuit: rond, ajoute: 1000 }] })
    ailleurs((e) => ({ ...e, dejaVus: ['GGGGGGGG'] }))
    expect(m().dejaVus).toEqual(['GGGGGGGG'])
    expect(copieAnnulable(m())).toBe(true)
    ailleurs((e) => ({ ...e, inventaire: { 'droite-longue': 1 } }))
    expect(copieAnnulable(m())).toBe(false)
  })

  it('un texte abîmé écrit ailleurs ne vide pas cet onglet', () => {
    useMagasin.setState({ inventaire: { 'droite-longue': 3 } })
    localStorage.setItem(NOM, '{abîmé')
    window.dispatchEvent(new StorageEvent('storage', { key: NOM }))
    expect(m().inventaire).toEqual({ 'droite-longue': 3 })
  })
})

describe('ce que l’appareil garde', () => {
  it('le défi en cours et les essais laissés en route', () => {
    m().poser([L])
    m().releverDefi('pont')
    m().poser([G, G])
    expect(garde().horsDefi.brouillon.elements).toHaveLength(1)
    m().fermerAtelier()
    expect(garde().essais).toMatchObject([{ defi: 'pont' }])
  })

  it('mémoire pleine : ce qu’on fait reste à l’écran, sans erreur', () => {
    const ecrire = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('plein', 'QuotaExceededError') })
    expect(() => m().basculerFavori(rond)).not.toThrow()
    expect(m().favoris).toHaveLength(1)
    ecrire.mockRestore()
  })
})
