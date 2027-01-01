import { describe, expect, it } from 'vitest'
import { bilan } from '../../src/domaine/atelier'
import { compter } from '../../src/domaine/circuit'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { aLaPlaceDe, remplacements } from '../../src/domaine/remplacer'

/** « Remplace ce rail par… » sans rouvrir la boucle (issue 67). */

const cat = indexer(catalogue(COTES_DEFAUT))
const G = { piece: 'courbe-grande', sens: 1 as const }
const L = { piece: 'droite-longue' }
/** Un ovale : deux côtés de deux droites longues. */
const ovale = [L, L, G, G, G, G, L, L, G, G, G, G]
const CAISSE = { 'droite-longue': 4, 'droite-108': 4, 'courbe-grande': 8, rampe: 2, pilier: 4 }
const ferme = (elements: typeof ovale) => bilan(elements, cat, 40).etat === 'ferme'

describe('les échanges qui gardent la boucle fermée', () => {
  it('une longue devient deux moyennes, et la boucle reste fermée', () => {
    const r = remplacements(ovale, 0, cat, CAISSE, 40).find((x) => !x.pont)!
    expect(r.pieces.map((e) => e.piece)).toEqual(['droite-108', 'droite-108'])
    expect(r.elements).toHaveLength(13)
    expect(ferme(r.elements)).toBe(true)
  })

  it('deux droites qui se suivent deviennent un pont, monté puis redescendu', () => {
    const r = remplacements(ovale, 1, cat, CAISSE, 40).find((x) => x.pont)!
    expect(r.pieces).toEqual([{ piece: 'rampe', sens: 1 }, { piece: 'rampe', sens: -1 }])
    expect([r.debut, r.combien]).toEqual([0, 2])
    expect(compter({ id: '', nom: '', elements: r.elements })['rampe']).toBe(2)
    expect(ferme(r.elements)).toBe(true)
  })

  it('seuls les échanges que la caisse permet', () => {
    expect(remplacements(ovale, 0, cat, { 'droite-longue': 4, 'courbe-grande': 8, 'droite-108': 1 }, 40)).toEqual([])
    // Sans rien pour porter le pont, pas de pont.
    expect(remplacements(ovale, 0, cat, { ...CAISSE, pilier: 0 }, 40).some((r) => r.pont)).toBe(false)
  })

  it('rien sur une courbe, ni sur une boucle ouverte', () => {
    expect(remplacements(ovale, 2, cat, CAISSE, 40)).toEqual([])
    expect(remplacements(ovale.slice(0, -1), 0, cat, CAISSE, 40)).toEqual([])
  })

  it('jamais plus de quatre propositions, et toutes différentes', () => {
    const tout = { ...CAISSE, 'droite-courte': 8, 'droite-72': 8, 'droite-240': 4, 'droite-54-trous': 4, 'droite-54-tenons': 4, 'passage-a-niveau': 2 }
    const r = remplacements(ovale, 0, cat, tout, 40)
    expect(r.length).toBeGreaterThan(1)
    expect(r.length).toBeLessThanOrEqual(4)
    expect(new Set(r.map((x) => x.cle)).size).toBe(r.length)
    for (const x of r) expect(ferme(x.elements)).toBe(true)
  })
})

describe('à la place de quels rails', () => {
  it('dit lesquels partent, à partir de celui qui est surligné', () => {
    const dire = (debut: number, combien: number, bloc: [number, number] = [3, 4]) => aLaPlaceDe({ debut, combien }, bloc)
    expect(dire(3, 1)).toBe('à la place de ce rail')
    expect(dire(3, 2)).toBe('à la place de ce rail et du suivant')
    expect(dire(2, 2)).toBe('à la place de ce rail et du précédent')
    expect(dire(3, 3)).toBe('à la place de ce rail et des 2 suivants')
    expect(dire(1, 3)).toBe('à la place de ce rail et des 2 précédents')
    expect(dire(2, 3)).toBe('à la place de ce rail, du précédent et du suivant')
    expect(dire(3, 2, [3, 5])).toBe('à la place de ces 2 rails')
    expect(dire(3, 3, [3, 5])).toBe('à la place de ces 2 rails et du suivant')
  })
})
