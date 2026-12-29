import { describe, expect, it } from 'vitest'
import { compteCaisse, decorsASortir } from '../../src/domaine/compte-caisse'
import type { Circuit } from '../../src/domaine/circuit'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { proposer } from '../../src/domaine/solveur'
import { aSortir, manquantes, restantes } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))

describe('j’ai, il prend, il reste', () => {
  it('compte chaque sorte de la caisse et du circuit, dans l’ordre de « Mes rails »', () => {
    expect(compteCaisse({ arbre: 2, 'courbe-grande': 12, 'droite-longue': 4 }, { 'courbe-grande': 8 })).toEqual([
      { id: 'droite-longue', ai: 4, prend: 0, reste: 4 },
      { id: 'courbe-grande', ai: 12, prend: 8, reste: 4 },
      { id: 'arbre', ai: 2, prend: 0, reste: 2 },
    ])
  })

  it('ce qui manque se lit en négatif, et une sorte absente de la caisse a sa ligne', () => {
    expect(compteCaisse({ 'courbe-grande': 6 }, { 'courbe-grande': 8, pilier: 2 })).toEqual([
      { id: 'courbe-grande', ai: 6, prend: 8, reste: -2 },
      { id: 'pilier', ai: 0, prend: 2, reste: -2 },
    ])
  })

  it('une caisse pour deux ronds : le deuxième se fait avec les seuls rails restants', () => {
    const inv = { 'courbe-grande': 24, 'droite-longue': 8 }
    const rond: Circuit = { id: 'r', nom: 'Rond', elements: Array.from({ length: 8 }, () => ({ piece: 'courbe-grande', sens: 1 as const })) }
    const reste = restantes(rond, cat, inv)
    const [second] = proposer(reste, cat, { graine: 1, essais: 500, nombre: 1, largeur: 40 })
    expect(second).toBeDefined()
    expect(manquantes(second!.circuit, cat, reste)).toEqual({})
    const deux = aSortir(second!.circuit, cat, reste)
    for (const [id, n] of Object.entries(deux)) expect(n + (aSortir(rond, cat, inv)[id] ?? 0)).toBeLessThanOrEqual((inv as Record<string, number>)[id] ?? 0)
  })

  it('les tunnels posés à la main sont pris dans la caisse, jusqu’à ce qu’elle en a', () => {
    const ovale: Circuit = { id: 'o', nom: 'Ovale', elements: [...'GGGGLLGGGGLL'].map((l) => (l === 'G' ? { piece: 'courbe-grande', sens: 1 as const } : { piece: 'droite-longue' })) }
    const inv = { 'courbe-grande': 8, 'droite-longue': 4, tunnel: 3 }
    expect(aSortir(ovale, cat, inv).tunnel).toBe(1)
    expect(aSortir(ovale, cat, inv, 1, 2).tunnel).toBe(2)
    expect(restantes(ovale, cat, inv, 1, 2).tunnel).toBe(1)
    // La caisse n'en a que trois : un quatrième dessiné n'en fait pas sortir un de plus.
    expect(aSortir(ovale, cat, inv, 1, 4).tunnel).toBe(3)
    expect(restantes(ovale, cat, inv, 1, 4).tunnel).toBeUndefined()
    expect(aSortir(ovale, cat, { ...inv, tunnel: 0 }, 1, 2).tunnel).toBeUndefined()
  })

  it('la gare et les arbres dessinés sortent de la caisse, au plus ce qu’elle en a ; les bêtes ne sont pas des pièces', () => {
    const poses = ['gare', 'arbre', 'arbre', 'arbre', 'animal', 'tunnel'].map((genre) => ({ genre }))
    expect(decorsASortir(poses, { gare: 2, arbre: 2, tunnel: 1 })).toEqual({ gare: 1, arbre: 2 })
    expect(decorsASortir(poses, { arbre: 6 })).toEqual({ arbre: 3 })
    expect(decorsASortir(poses, {})).toEqual({})
    expect(decorsASortir([], { gare: 1, arbre: 2 })).toEqual({})
  })
})
