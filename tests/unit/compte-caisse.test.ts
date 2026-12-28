import { describe, expect, it } from 'vitest'
import { compteCaisse } from '../../src/domaine/compte-caisse'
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
})
