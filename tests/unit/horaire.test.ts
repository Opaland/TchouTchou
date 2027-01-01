import { describe, expect, it } from 'vitest'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { decoder } from '../../src/domaine/partage'
import { GARES_MAX, basculerGare, ficheHoraire, gareSuivante, garesProposees, placesDeGare } from '../../src/domaine/horaire'

/** Les gares numérotées et la fiche horaire (issue 60). */

const cat = indexer(catalogue(COTES_DEFAUT))
const ovale = { id: 'o', nom: 'Ovale', elements: decoder('LLGGGGLLGGGG')! }
const places = placesDeGare(ovale, cat, 40)

describe('les gares', () => {
  it('chaque rail au sol peut en porter une, dans le sens du train', () => {
    expect(places.map((p) => p.element)).toEqual(ovale.elements.map((_, i) => i))
    expect(places.every((p, i) => i === 0 || p.chemin > places[i - 1]!.chemin)).toBe(true)
  })

  it('les gares proposées sont écartées, et leurs numéros suivent le train', () => {
    const g = garesProposees(places, 3)
    expect(g).toHaveLength(3)
    expect([...g].sort((a, b) => a - b)).toEqual(g)
    expect(Math.min(g[1]! - g[0]!, g[2]! - g[1]!, 12 - g[2]! + g[0]!)).toBeGreaterThanOrEqual(3)
  })

  it('toucher un rail y pose une gare, le toucher encore l’enlève ; quatre au plus', () => {
    expect(basculerGare([6], 2)).toEqual([2, 6])
    expect(basculerGare([2, 6], 2)).toEqual([6])
    expect(basculerGare([0, 2, 4, 6], 8)).toEqual([0, 2, 4, 6])
    expect(GARES_MAX).toBe(4)
  })

  it('le train va à la gare d’après, et fait le tour après la dernière', () => {
    expect(gareSuivante(null, 3)).toBe(0)
    expect(gareSuivante(0, 3)).toBe(1)
    expect(gareSuivante(2, 3)).toBe(0)
  })
})

describe('la fiche horaire', () => {
  it('on ne descend jamais plus que ce qui est monté, et tout est descendu au bout', () => {
    for (let n = 2; n <= 4; n++)
      for (let graine = 0; graine < 200; graine++) {
        const fiche = ficheHoraire(n, graine)
        expect(fiche).toHaveLength(n)
        const aBord = { voyageurs: 0, valises: 0 }
        for (const gestes of fiche) {
          expect(gestes.length).toBeGreaterThan(0)
          for (const g of gestes) {
            expect(g.combien).toBeGreaterThanOrEqual(1)
            expect(g.combien).toBeLessThanOrEqual(4)
            aBord[g.quoi] += g.monte ? g.combien : -g.combien
            expect(aBord[g.quoi]).toBeGreaterThanOrEqual(0)
          }
        }
        expect(aBord).toEqual({ voyageurs: 0, valises: 0 })
      }
  })

  it('la même histoire pour la même graine, et d’autres pour d’autres', () => {
    expect(ficheHoraire(3, 5)).toEqual(ficheHoraire(3, 5))
    expect(new Set(Array.from({ length: 20 }, (_, g) => JSON.stringify(ficheHoraire(3, g)))).size).toBeGreaterThan(5)
  })
})
