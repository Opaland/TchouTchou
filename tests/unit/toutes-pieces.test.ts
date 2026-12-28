import { describe, expect, it } from 'vitest'
import { piecesEmployees } from '../../src/domaine/couverture'
import { demandables } from '../../src/domaine/demande'
import { catalogue, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { proposer, signature, type Proposition } from '../../src/domaine/solveur'
import { tracer } from '../../src/domaine/circuit'
import { depuisFragment, versFragment } from '../../src/domaine/partage'
import { TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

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

/** Chaque circuit qui emploie la pièce se monte, se referme dans le jeu des joints et se relit à l'identique. */
function eprouver(lot: Proposition[], inv: Inventaire): void {
  for (const p of lot) {
    expect(valider(p.circuit, cat, inv, { tol: TOLERANCE_DEFAUT, largeur: 40 }).problemes, p.etiquette).toEqual([])
    expect(tracer(p.circuit, cat).ecart.distance).toBeLessThanOrEqual(TOLERANCE_DEFAUT.distance + 1e-6)
    expect(p.circuit.id).toBe(signature(p.circuit))
    const relu = depuisFragment(versFragment(p.circuit))!
    expect(relu.elements.map((e) => e.piece)).toEqual(p.circuit.elements.map((e) => e.piece))
  }
}

const RAILS: Inventaire = { 'droite-longue': 8, 'droite-courte': 8, 'courbe-grande': 20, 'courbe-petite': 10 }

describe('les grandes droites', () => {
  it('se demandent dans « Je veux… »', () => {
    const inv: Inventaire = { ...RAILS, 'grand-pont': 1, 'droite-240': 2 }
    expect(demandables(inv, cat)).toEqual(expect.arrayContaining(['grand-pont', 'droite-240']))
    const lot = proposer(inv, cat, { graine: 1, essais: 2500, nombre: 6, largeur: 40, voulu: { 'grand-pont': 1, 'droite-240': 2 } })
    expect(lot.length).toBeGreaterThan(0)
    for (const p of lot) expect(p.circuit.elements.filter((e) => e.piece === 'droite-240')).toHaveLength(2)
    eprouver(lot, inv)
  })

  for (const [nom, inv] of [
    ['le grand pont seul avec des droites Ikea', { ...RAILS, 'grand-pont': 1 }],
    ['le grand pont et une très petite droite', { ...RAILS, 'grand-pont': 1, 'droite-72': 1 }],
    ['une seule très grande droite', { ...RAILS, 'droite-240': 1 }],
    ['cinq très grandes droites', { ...RAILS, 'droite-240': 5, 'droite-108': 5 }],
    ['le grand pont et une très grande droite', { ...RAILS, 'grand-pont': 1, 'droite-240': 1 }],
  ] as const) {
    it(`sont employées : ${nom}`, () => {
      for (const lot of lots(inv, 3)) {
        const ids = [...employees(lot, inv)]
        for (const id of ['grand-pont', 'droite-240']) if (id in inv) expect(ids, id).toContain(id)
        eprouver(lot, inv)
      }
    })
  }
})
