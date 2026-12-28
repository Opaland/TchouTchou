import { describe, expect, it } from 'vitest'
import { piecesEmployees } from '../../src/domaine/couverture'
import { catalogue, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { proposer, type Proposition } from '../../src/domaine/solveur'

/** « Idées de circuits » doit employer les pièces de la caisse (issue 726). */

const cat = indexer(catalogue(COTES_DEFAUT))

/** Les lots successifs d'une famille qui redemande des idées, avec la mémoire de ce qu'elle a vu. */
function lots(inv: Inventaire, combien = 6): Proposition[][] {
  const vus: string[] = []
  return Array.from({ length: combien }, (_, k) => {
    const lot = proposer(inv, cat, { graine: k + 1, essais: 2500, nombre: 6, largeur: 40, dejaVus: [...vus] })
    vus.push(...lot.map((p) => p.circuit.id))
    return lot
  })
}

const employees = (lot: Proposition[], inv: Inventaire) => new Set(lot.flatMap((p) => [...piecesEmployees(p.circuit, cat, inv)]))

const PONTS: Inventaire = { 'droite-longue': 8, 'droite-courte': 8, 'courbe-grande': 20, 'courbe-petite': 10, rampe: 4, pilier: 4, tunnel: 2 }

describe('le tunnel et les piliers', () => {
  it('sont employés par chaque lot, pas seulement de temps en temps', () => {
    for (const lot of lots(PONTS, 10)) {
      const ids = employees(lot, PONTS)
      expect([...ids]).toContain('pilier')
      expect([...ids]).toContain('tunnel')
    }
  })
})
