import { describe, expect, it } from 'vitest'
import { signature } from '../../src/domaine/signature'
import { totalUtile } from '../../src/domaine/couverture'
import { catalogue, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { DONNEES_DEFAUT, assainir } from '../../src/domaine/sauvegarde'
import { placer } from '../../src/domaine/piece'
import { expliquer, proposer, type OptionsSolveur } from '../../src/domaine/solveur'
import { assainirTaille, bornes, convient, davantage, moins, tailleMax } from '../../src/domaine/taille'

import { useMagasin } from '../../src/etat/magasin'
import { CAISSE_20, CAISSE_45, CAISSE_50, CAISSE_500, caisses50 } from './caisses'

const cat = indexer(catalogue(COTES_DEFAUT))
const largeur = COTES_DEFAUT.largeur
const chercher = (inv: Inventaire, o: Partial<OptionsSolveur>) => proposer(inv, cat, { graine: 3, essais: 2500, nombre: 6, largeur, ...o })
const pourquoi = (inv: Inventaire, o: Partial<OptionsSolveur>) => expliquer(inv, cat, { graine: 3, essais: 2500, nombre: 1, largeur, ...o })

describe('le compteur de taille', () => {
  it('l’écart accepté : un rail sur dix, jamais moins de deux', () => {
    expect([10, 30, 200].map(bornes)).toEqual([[8, 12], [27, 33], [180, 220]])
    expect([26, 27, 33, 34].map((n) => convient(n, 30))).toEqual([false, true, true, false])
  })
  it('l’écart annoncé ne dépasse pas la caisse', () => {
    expect(bornes(48, 48)).toEqual([43, 48])
    expect(bornes(8, 8)).toEqual([8, 8])
    // Une taille demandée du temps d'une plus grande caisse garde son écart.
    expect(bornes(100, 45)).toEqual([90, 110])
  })
  it('le compteur s’arrête à ce qui se garde sur l’appareil, même avec une caisse immense', () => {
    expect([48, 5000].map(tailleMax)).toEqual([48, 600])
    let n: number | null = null
    for (let i = 0; i < 100; i++) n = davantage(n, tailleMax(5000))
    expect(n).toBe(600)
    expect(assainir({ taille: n }).taille).toBe(n)
    expect(assainirTaille(601)).toBeNull()
  })
  it('« + » monte par pas ronds jusqu’à la caisse, « − » redescend jusqu’à « peu importe »', () => {
    const suite = (depart: number | null, geste: (n: number | null) => number | null) => {
      const vus = [depart]
      for (let n = geste(depart); n !== vus.at(-1) && vus.length < 60; n = geste(n)) vus.push(n)
      return vus
    }
    expect(suite(null, (n) => davantage(n, 48))).toEqual([null, 30, 35, 40, 45, 48])
    expect(suite(48, moins)).toEqual([48, 45, 40, 35, 30, 25, 20, 15, 10, 8, null])
    // Une très grande caisse : peu d'appuis, et le même chemin au retour.
    const monte = suite(null, (n) => davantage(n, 480))
    expect(monte.length).toBeLessThan(25)
    expect(suite(480, moins)).toEqual(expect.arrayContaining(monte))
    // Une caisse de moins de trente rails commence à ce qu'elle a.
    expect(davantage(null, 12)).toBe(12)
  })
  it('une taille plus grande que la caisse, retirée depuis, ne descend pas toute seule', () => {
    expect(davantage(200, 48)).toBe(200)
  })
  it('ce qui est relu sur l’appareil est assaini', () => {
    expect([30, 7, 1e9, 30.5, '30', null, undefined].map(assainirTaille)).toEqual([30, null, null, null, null, null, null])
    expect(assainir({}).taille).toBeNull()
    expect(assainir({ taille: 40 }).taille).toBe(40)
    expect(assainir({ taille: 40, grand: true }).taille).toBeNull()
    expect(DONNEES_DEFAUT.taille).toBeNull()
  })
})

describe('« environ 30 rails »', () => {
  const caisses = { CAISSE_50, quatre: caisses50(4), CAISSE_500 }
  for (const [nom, inv] of Object.entries(caisses)) {
    it(`${nom} : six circuits de 30 rails, à trois près, le plus juste en tête`, () => {
      const lot = chercher(inv, { taille: 30 })
      expect(lot).toHaveLength(6)
      for (const p of lot) {
        expect(convient(p.rails, 30)).toBe(true)
      }
      const ecarts = lot.map((p) => Math.abs(p.rails - 30))
      expect(ecarts).toEqual([...ecarts].sort((a, b) => a - b))
    })
  }
  it('une grande caisse sait aussi faire presque tout ce qu’elle a', () => {
    for (const taille of [300, 400, 450]) {
      const lot = chercher(CAISSE_500, { taille })
      expect(lot.length, String(taille)).toBeGreaterThan(0)
      for (const p of lot) expect(convient(p.rails, taille), `${p.rails} pour ${taille}`).toBe(true)
    }
  })
  it('la pièce, les écartés et « Je veux… » valent toujours', () => {
    const piece = { largeur: 2500, profondeur: 2000, meubles: [] }
    const premier = chercher(CAISSE_50, { taille: 30, piece })
    const ecartes = premier.map((p) => signature(p.circuit))
    const lot = chercher(CAISSE_50, { taille: 30, piece, ecartes, voulu: { rampe: 2 } })
    expect(lot.length).toBeGreaterThan(0)
    for (const p of lot) {
      expect(ecartes).not.toContain(p.circuit.id)
      expect(placer(p.circuit, cat, piece, largeur)).not.toBeNull()
      expect(p.avecPont).toBe(true)
      expect(convient(p.rails, 30)).toBe(true)
    }
  })
  it('impossible : on dit le plus proche, et le demander donne bien un circuit de cette taille', () => {
    const cas: Array<[Inventaire, Partial<OptionsSolveur>]> = [
      [CAISSE_45, { taille: 28 }],
      [CAISSE_50, { taille: 48 }],
      [CAISSE_20, { taille: 100 }],
      [caisses50(4), { taille: 180, piece: { largeur: 2500, profondeur: 2000, meubles: [] } }],
      [CAISSE_50, { taille: 10, voulu: { 'courbe-grande': 16 } }],
    ]
    for (const [inv, o] of cas) {
      expect(chercher(inv, o)).toEqual([])
      const e = pourquoi(inv, o)
      expect(e.cause).toBe('nombre')
      expect(e.rails).toBeLessThanOrEqual(totalUtile(inv, cat))
      const lot = chercher(inv, { ...o, taille: e.rails })
      expect(lot.map((p) => p.rails), `${o.taille} puis ${e.rails}`).toContain(e.rails)
    }
    // Quarante-cinq pièces, vingt-huit rails : vingt-quatre avec cette graine ; d'autres trouvent vingt-six.
    expect(pourquoi(CAISSE_45, { taille: 28 }).rails).toBe(24)
  })
  // Une pièce presque pleine : un tirage sur trois seulement y trouve un circuit de cette taille (caisse d'une famille, 66 rails).
  it('une pièce presque pleine : la recherche ne dit pas « rien » sur un mauvais tirage', () => {
    const cotes = { ...COTES_DEFAUT, droiteLongue: 205, droiteCourte: 146, rayon: 205, rampe: 205 }
    const inv: Inventaire = {
      'droite-240': 5, 'droite-longue': 8, 'droite-courte': 5, 'droite-108': 5, 'droite-72': 2, 'droite-54-trous': 2, 'droite-54-tenons': 2,
      'courbe-grande': 21, 'courbe-petite': 10, 'aiguillage-y': 2, 'aiguillage-y-boutons': 2, rampe: 2, tunnel: 1,
    }
    const piece = { largeur: 1200, profondeur: 1500, meubles: [] }
    const mesures = indexer(catalogue(cotes))
    const lot = proposer(inv, mesures, { graine: 1, essais: 2500, nombre: 6, largeur: cotes.largeur, piece, taille: 40 })
    expect(lot.length).toBeGreaterThan(0)
    for (const p of lot) {
      expect(convient(p.rails, 40)).toBe(true)
      expect(placer(p.circuit, mesures, piece, cotes.largeur)).not.toBeNull()
    }
  })
  it('ce n’est pas un cas isolé : d’autres caisses, d’autres pièces, cinq graines chacune', () => {
    const cas: Array<[string, Inventaire, number, number, number]> = [
      ['50 pièces, 120 × 150', CAISSE_50, 1200, 1500, 40],
      ['50 pièces, 100 × 140', CAISSE_50, 1000, 1400, 35],
      ['100 pièces, 150 × 200', caisses50(2), 1500, 2000, 70],
    ]
    for (const [nom, inv, l, profondeur, taille] of cas) {
      const rates = [1, 2, 3, 4, 5].filter((graine) => chercher(inv, { graine, taille, piece: { largeur: l, profondeur, meubles: [] } }).length === 0)
      expect(rates, nom).toEqual([])
    }
  })
  it('la taille n’est pas accusée quand la caisse ou les pièces demandées sont en cause', () => {
    expect(pourquoi({ 'courbe-grande': 4 }, { taille: 10 }).cause).toBe('caisse')
    expect(pourquoi(CAISSE_50, { taille: 30, voulu: { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 2 } }).cause).toBe('demande')
  })
})

describe('le magasin', () => {
  it('la taille et « le plus grand » s’excluent, et relancent la recherche', () => {
    useMagasin.setState({ propositions: [], grand: true, taille: null })
    useMagasin.getState().definirTaille(30)
    expect(useMagasin.getState()).toMatchObject({ taille: 30, grand: false, propositions: null })
    useMagasin.getState().definirGrand(true)
    expect(useMagasin.getState()).toMatchObject({ taille: null, grand: true })
    useMagasin.getState().definirTaille(null)
    expect(useMagasin.getState().grand).toBe(true)
  })
})
