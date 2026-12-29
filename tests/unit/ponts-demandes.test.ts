import { describe, expect, it } from 'vitest'
import { compter, type Circuit, type Element } from '../../src/domaine/circuit'
import { borner, contient, type Voulu } from '../../src/domaine/demande'
import { catalogue, COTES_BRIO, COTES_DEFAUT, indexer, totalVoie, type Inventaire } from '../../src/domaine/pieces'
import { ajouterPonts } from '../../src/domaine/ponts'
import { proposer } from '../../src/domaine/solveur'
import { aSortir, TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))

/** La demande qui ne donnait rien, le 29/12/2026, avec une caisse de 209 rails. */
const DEMANDE: Voulu = {
  rampe: 10, 'pont-arcs': 1, 'grand-pont': 1, tunnel: 20, 'aiguillage-y': 4, 'aiguillage-y-boutons': 4,
  'passage-a-niveau': 1, 'clochette-brio': 1, 'plaque-tournante': 1,
}
/** Le détail de la vraie caisse n'est pas connu : trois répartitions plausibles de 209 rails. */
const PETITES: Inventaire = {
  ...DEMANDE, 'aiguillage-gauche': 2, 'aiguillage-droit': 2, 'droite-240': 5, 'droite-108': 5, 'droite-72': 4, 'droite-54-trous': 2, 'droite-54-tenons': 2,
}
const CAISSES: Array<[string, Inventaire]> = [
  ['beaucoup de droites', { ...PETITES, 'courbe-grande': 64, 'courbe-petite': 20, 'droite-longue': 50, 'droite-courte': 30, pilier: 10 }],
  ['beaucoup de courbes', { ...PETITES, 'courbe-grande': 74, 'courbe-petite': 40, 'droite-longue': 25, 'droite-courte': 25, pilier: 10 }],
  ['aucun pilier, les tunnels portent les ponts', { ...PETITES, 'courbe-grande': 64, 'courbe-petite': 20, 'droite-longue': 50, 'droite-courte': 30 }],
]

const contreUneRampe = (c: Circuit, k: typeof cat) =>
  c.elements.some((e, i) => {
    const n = c.elements.length
    return k.get(e.piece)?.habit && [i - 1, i + 1].some((j) => c.elements[(j + n) % n]!.piece === 'rampe')
  })

describe('« Je veux… » le plus grand circuit, avec beaucoup de rampes', () => {
  it.each(CAISSES)('209 rails, %s : dix rampes et vingt tunnels, avec les trois quarts de la caisse', (_, inv) => {
    expect(totalVoie(inv, cat)).toBe(209)
    // La caisse permet la demande entière : rien n'en est rogné.
    expect(borner(DEMANDE, inv, cat)).toEqual(DEMANDE)
    const lot = proposer(inv, cat, { graine: 1, essais: 2500, nombre: 6, largeur: 40, grand: true, voulu: DEMANDE })
    expect(lot.length).toBeGreaterThan(0)
    expect(lot[0]!.rails).toBeGreaterThanOrEqual(0.75 * 209)
    for (const { circuit } of lot) {
      for (const [id, n] of Object.entries(DEMANDE)) expect(contient(circuit, cat, id, n), id).toBeGreaterThanOrEqual(n)
      expect(valider(circuit, cat, inv, { tol: TOLERANCE_DEFAUT, largeur: 40 }).problemes).toEqual([])
      // Tunnels posés et tunnels qui portent un pont sortent de la même caisse.
      for (const [id, n] of Object.entries(aSortir(circuit, cat, inv, DEMANDE['tunnel']))) expect(n, id).toBeLessThanOrEqual(inv[id] ?? 0)
      expect(contreUneRampe(circuit, cat)).toBe(false)
    }
  })

  it('un géant couvert de ponts s’annonce avec ses ponts', () => {
    const lot = proposer(CAISSES[0]![1], cat, { graine: 1, essais: 2500, nombre: 6, largeur: 40, grand: true, voulu: DEMANDE })
    for (const p of lot) expect([p.avecPont, p.etiquette.startsWith('Le géant à ponts')]).toEqual([true, true])
  })

  it('une bosse ne va pas sur la voie qui passe sous un pont : le plus fourni des géants n’est pas perdu', () => {
    const inv: Inventaire = { 'courbe-grande': 78, 'courbe-petite': 16, 'droite-longue': 20, 'droite-courte': 31, rampe: 14, pilier: 7, tunnel: 7 }
    const lot = proposer(inv, cat, { graine: 5, essais: 2500, nombre: 6, largeur: 40, grand: true, voulu: { rampe: 8 } })
    expect(lot[0]!.rails).toBeGreaterThanOrEqual(142)
  })

  it('avec les mesures Brio aussi', () => {
    const brio = indexer(catalogue(COTES_BRIO))
    const inv = CAISSES[0]![1]
    const lot = proposer(inv, brio, { graine: 1, essais: 2500, nombre: 6, largeur: 40, grand: true, voulu: { rampe: 10 } })
    expect(lot[0]!.rails).toBeGreaterThanOrEqual(0.75 * 209)
    expect(compter(lot[0]!.circuit)['rampe']).toBe(10)
    expect(valider(lot[0]!.circuit, brio, inv, { tol: TOLERANCE_DEFAUT, largeur: 40 }).problemes).toEqual([])
  })
})

describe('ajouter des ponts à un circuit fermé', () => {
  const G: Element = { piece: 'courbe-grande', sens: 1 }
  const L: Element = { piece: 'droite-longue' }
  const fois = (e: Element, n: number) => Array<Element>(n).fill(e)
  const STADE = [...fois(L, 8), ...fois(G, 4), ...fois(L, 8), ...fois(G, 4)]
  const inv: Inventaire = { 'droite-longue': 20, 'courbe-grande': 8, rampe: 6, pilier: 6 }
  const bon = (elements: Element[], i: Inventaire) => valider({ id: '', nom: '', elements }, cat, i, { tol: TOLERANCE_DEFAUT, largeur: 40 }).ok

  it('pose les rampes demandées, et la boucle reste fermée', () => {
    const avec = ajouterPonts(STADE, inv, cat, { rampe: 6 })!
    expect(avec.filter((e) => e.piece === 'rampe')).toHaveLength(6)
    expect(bon(avec, inv)).toBe(true)
  })

  it('avec trois piliers, joint les rampes au sommet : un appui par pont', () => {
    const court = { ...inv, pilier: 3 }
    const avec = ajouterPonts(STADE, court, cat, { rampe: 6 })!
    expect(avec.filter((e) => e.piece === 'rampe')).toHaveLength(6)
    expect(bon(avec, court)).toBe(true)
  })

  it('ne change rien quand la demande est déjà tenue, ou que la caisse n’y suffit pas', () => {
    expect(ajouterPonts(STADE, inv, cat, {})).toBeNull()
    expect(ajouterPonts(STADE, inv, cat, { rampe: 8 })).toBeNull()
    expect(ajouterPonts(STADE, { ...inv, pilier: 2 }, cat, { rampe: 6 })).toBeNull()
    expect(ajouterPonts([...fois(G, 8)], inv, cat, { rampe: 2 })).toBeNull()
  })
})
