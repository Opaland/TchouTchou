// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { estAbime } from '../../src/domaine/abime'
import { DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { useRefus } from '../../src/etat/refus'
import { copiesAbimees, ecritAilleurs, stockage } from '../../src/etat/stockage'

const NOM = 'tchoutchou-v1'
const texte = (state: object, version = 0) => JSON.stringify({ state, version })
const NEUF = texte({ inventaire: {} })
const CIRCUIT = { id: 'a', nom: 'Le huit', elements: [{ piece: 'droite-longue' }] }

const ARBRE = { genre: 'arbre', x: 120, y: 80 }

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('reconnaître une sauvegarde abîmée', () => {
  it.each([
    ['coupée en route', '{"state":{"inventaire":{"droite-lon'],
    ['qui n’est pas la nôtre', '{}'],
    ['d’une autre version', texte({}, 3)],
    ['une caisse illisible', texte({ inventaire: { 'droite-longue': '4' } })],
    ['un circuit sur deux illisible', texte({ favoris: [{ circuit: CIRCUIT }, { circuit: { id: 'b' } }] })],
    ['une pièce sans mesures', texte({ piece: { largeur: 'x' } })],
    ['un atelier abîmé', texte({ brouillon: { elements: [{ piece: 'inconnue' }] } })],
    ['des circuits qui ne sont plus une liste', texte({ favoris: 'oups' })],
    ['un montage en cours illisible', texte({ montage: { circuit: '??', etape: 3, absentes: [] } })],
    ['un montage dont une pièce signalée ne se lit plus', texte({ montage: { circuit: 'LLLL', etape: 3, absentes: [1, 'x'] } })],
    ['un montage dont l’échange de rails ne se lit plus', texte({ montage: { circuit: 'LLLL', etape: 3, absentes: [], adapte: 12 } })],
    ['une demande illisible', texte({ voulu: 'oups' })],
    ['une demande à moitié illisible', texte({ voulu: { 'pilier-tunnel': 1, 'droite-longue': 'deux' } })],
    ['des décors qui ne sont plus rangés par circuit', texte({ decors: 'oups' })],
    ['un décor sur deux illisible', texte({ decors: { GGGGGGGG: [ARBRE, { ...ARBRE, x: 'loin' }] } })],
    ['les décors d’un circuit illisible', texte({ decors: { GGGGGGGG: [ARBRE], '??': [ARBRE] } })],
  ])('%s', (_, t) => expect(estAbime(t)).toBe(true))

  it.each([
    ['neuve', texte(DONNEES_DEFAUT)],
    ['ancienne et incomplète', texte({ inventaire: { 'droite-longue': 4 }, espace: { largeur: 2000, profondeur: 1500 } })],
    ['avec un montage et une demande', texte({ montage: { circuit: 'LLLL', etape: 3, absentes: [1] }, voulu: { 'droite-longue': 2 } })],
    ['sans montage, demande remise à zéro', texte({ montage: null, voulu: { 'droite-longue': 0 } })],
    ['avec ses décors', texte({ decors: { GGGGGGGG: [ARBRE] } })],
    ['avec ses circuits', texte({ favoris: [{ circuit: CIRCUIT, ajoute: 1, monte: { dernier: 2, fois: 1 } }] })],
  ])('mais pas une sauvegarde %s', (_, t) => expect(estAbime(t)).toBe(false))
})

describe('mettre de côté avant d’écrire par-dessus', () => {
  it('dès la lecture, et sans clé d’analyse', () => {
    const abime = '{"state":{"note":"sk-ant-api03-FAUSSE_cle-pour-le-test"'
    localStorage.setItem(NOM, abime)
    void stockage.getItem(NOM)
    void stockage.setItem(NOM, NEUF)
    expect(copiesAbimees(NOM)).toEqual(['{"state":{"note":"(clé retirée)"'])
    expect(JSON.parse(localStorage.getItem(NOM)!)).toEqual({ ...JSON.parse(NEUF), vus: [expect.any(String)] })
  })

  it('une seconde panne ne remplace pas la première copie, la même n’est pas recopiée', () => {
    for (const panne of ['{un', '{un', '{deux']) {
      localStorage.setItem(NOM, panne)
      void stockage.setItem(NOM, NEUF)
    }
    expect(copiesAbimees(NOM)).toEqual(['{un', '{deux'])
  })

  it('une sauvegarde saine ne laisse aucune copie', () => {
    localStorage.setItem(NOM, texte({ inventaire: { 'droite-longue': 2 } }))
    void stockage.getItem(NOM)
    void stockage.setItem(NOM, NEUF)
    expect(copiesAbimees(NOM)).toEqual([])
  })

  it('abîmée par un autre onglet, mais encore lisible : mise de côté avant d’être reprise', () => {
    void stockage.setItem(NOM, NEUF)
    const abime = texte({ favoris: 'oups' })
    localStorage.setItem(NOM, abime)
    ecritAilleurs(NOM)
    expect(copiesAbimees(NOM)).toEqual([abime])
  })

  it('pas de place pour la copie : rien n’est écrit par-dessus, et on le dit', () => {
    localStorage.setItem(NOM, '{abime')
    const ecrire = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, cle, valeur) {
      if (cle.includes('abime')) throw new DOMException('plein', 'QuotaExceededError')
      ecrire.call(this, cle, valeur)
    })
    void stockage.getItem(NOM)
    void stockage.setItem(NOM, NEUF)
    expect(localStorage.getItem(NOM)).toBe('{abime')
    expect(useRefus.getState().refuse).toBe(true)
  })
})
