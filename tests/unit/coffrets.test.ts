import { describe, expect, it } from 'vitest'
import { tracer, type Circuit, type Element } from '../../src/domaine/circuit'
import { D, DESCEND, G, L, MONTE } from '../../src/domaine/formes'
import { catalogue, COFFRETS, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { proposer } from '../../src/domaine/solveur'
import { manquantes, supports, TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
const opt = { tol: TOLERANCE_DEFAUT, largeur: COTES_DEFAUT.largeur }
const fois = (e: Element, n: number) => Array<Element>(n).fill(e)
const circuit = (elements: Element[]): Circuit => ({ id: 'essai', nom: 'essai', elements })

/** Le circuit imprimé sur la boîte du train de base : un huit, le pont posé sur le tunnel. */
const HUIT_DE_LA_BOITE = circuit([L, L, ...fois(G, 6), MONTE, DESCEND, ...fois(D, 6)])
const BASE = COFFRETS.find((c) => c.id === 'lillabo-20')!.contenu

describe('le coffret de 20 pièces', () => {
  it('contient ce que montre la boîte : douze courbes, deux droites, deux rampes, un tunnel qui porte le pont', () => {
    expect(BASE).toMatchObject({ 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, tunnel: 1 })
    expect(BASE['pilier'] ?? 0).toBe(0)
    expect(BASE['droite-courte'] ?? 0).toBe(0)
  })

  it('le huit de la boîte se referme avec les cotes de départ', () => {
    const { ecart } = tracer(HUIT_DE_LA_BOITE, cat)
    expect(ecart.distance).toBeLessThan(1)
    expect(ecart.angle).toBeLessThan(0.1)
  })

  it('le huit de la boîte est un circuit valable avec le coffret', () => {
    expect(valider(HUIT_DE_LA_BOITE, cat, BASE, opt)).toEqual({ ok: true, problemes: [] })
  })

  it('le solveur propose un huit à qui n’a que ce coffret', () => {
    const familles = new Set<string>()
    for (let graine = 1; graine <= 3; graine++) {
      for (const p of proposer(BASE, cat, { graine, essais: 2500, nombre: 6, largeur: 40 })) familles.add(p.famille)
    }
    expect([...familles]).toContain('huit')
  })
})

describe('le tunnel qui porte le pont', () => {
  it('un pilier plein ne peut pas se poser sur la voie : le huit de la boîte demande le tunnel', () => {
    const sansTunnel: Inventaire = { ...BASE, tunnel: 0, pilier: 3 }
    expect(manquantes(HUIT_DE_LA_BOITE, cat, sansTunnel)).toEqual({ tunnel: 1 })
    expect(valider(HUIT_DE_LA_BOITE, cat, sansTunnel, opt).ok).toBe(false)
  })

  it('sait quel appui enjambe une voie', () => {
    expect(supports(HUIT_DE_LA_BOITE, cat, 40).map((s) => s.genre)).toEqual(['tunnel'])
  })

  it('un tunnel en trop sert de pilier ordinaire', () => {
    // Un pont droit au-dessus de rien : la jonction du haut veut un appui, peu importe lequel.
    const ovale = circuit([MONTE, DESCEND, ...fois(G, 4), L, L, ...fois(G, 4)])
    expect(supports(ovale, cat, 40).map((s) => s.genre)).toEqual(['pilier'])
    expect(manquantes(ovale, cat, { 'courbe-grande': 8, 'droite-longue': 2, rampe: 2, tunnel: 1 })).toEqual({})
    expect(manquantes(ovale, cat, { 'courbe-grande': 8, 'droite-longue': 2, rampe: 2 })).toEqual({ pilier: 1 })
  })

  it('une voie qui passe de travers sous l’appui reste refusée, tunnel ou pas', () => {
    // Le pont longe la voie du dessous à trois centimètres : aucun appui ne tient là.
    const pts = supports(HUIT_DE_LA_BOITE, cat, 40)
    expect(pts.every((s) => s.genre !== 'gene')).toBe(true)
  })
})
