import { describe, expect, it } from 'vitest'
import { planches, tousLesCircuits } from '../../src/domaine/collection'
import { avancer, type Element } from '../../src/domaine/circuit'
import { catalogue, COTES_BRIO, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { proposer, signature } from '../../src/domaine/solveur'
import { TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
const G: Element = { piece: 'courbe-grande', sens: 1 }
const D: Element = { piece: 'courbe-grande', sens: -1 }
const L: Element = { piece: 'droite-longue' }

/** L'oracle : toutes les suites jusqu'à `max` rails, sans rien abandonner en route, jugées par la seule validation. */
function forceBrute(courbes: number, droites: number, max: number, c = cat): Set<string> {
  const trouves = new Set<string>()
  const suite: Element[] = []
  const essayer = (x: number, y: number, cap: number, nc: number, nd: number) => {
    if (suite.length > 0 && Math.hypot(x, y) < 20) {
      const circuit = { id: '', nom: '', elements: [...suite] }
      const cle = signature(circuit)
      if (!trouves.has(cle) && valider(circuit, c, { 'courbe-grande': courbes, 'droite-longue': droites }, { tol: TOLERANCE_DEFAUT, largeur: 40 }).ok) trouves.add(cle)
    }
    if (suite.length === max) return
    for (const e of [G, D, L]) {
      const [c2, d2] = e === L ? [nc, nd - 1] : [nc - 1, nd]
      if (c2 < 0 || d2 < 0) continue
      const p = avancer({ x, y, z: 0, cap }, e, c)
      suite.push(e)
      essayer(p.x, p.y, p.cap, c2, d2)
      suite.pop()
    }
  }
  essayer(0, 0, 0, courbes, droites)
  return trouves
}

describe('la collection', () => {
  it('sept circuits avec 12 grandes courbes et 2 droites longues, vingt-sept de plus avec 4', () => {
    const [petite, grande] = planches(cat, 40)
    expect(petite!.circuits).toHaveLength(7)
    expect(grande!.circuits).toHaveLength(27)
    const tous = [...petite!.circuits, ...grande!.circuits]
    expect(new Set(tous.map(signature)).size).toBe(34)
    expect(tous.map((c) => c.nom)).toEqual(tous.map((_, i) => `Circuit n° ${i + 1}`))
    // Le premier est le plus petit tour : huit courbes.
    expect(tous[0]!.elements).toHaveLength(8)
  })
  it('n’en oublie aucun : la force brute, sans raccourci, trouve les mêmes', () => {
    for (const c of [cat, indexer(catalogue(COTES_BRIO))]) {
      const attendus = forceBrute(10, 2, 12, c)
      expect(new Set(tousLesCircuits({ 'courbe-grande': 10, 'droite-longue': 2 }, c, 40).map((x) => x.id))).toEqual(attendus)
      const droites = forceBrute(8, 4, 12, c)
      expect(new Set(tousLesCircuits({ 'courbe-grande': 8, 'droite-longue': 4 }, c, 40).map((x) => x.id))).toEqual(droites)
    }
  }, 60_000)
  it('le moteur n’y trouve rien qu’elle n’ait pas', () => {
    const rails = { 'courbe-grande': 12, 'droite-longue': 4 }
    const connus = new Set(tousLesCircuits(rails, cat, 40).map((c) => c.id))
    for (let graine = 1; graine <= 8; graine++)
      for (const p of proposer(rails, cat, { graine, essais: 800, nombre: 12, largeur: 40 })) expect(connus).toContain(signature(p.circuit))
  })
  it('chaque circuit se ferme avec les rails de sa planche', () => {
    for (const { rails, circuits } of planches(cat, 40))
      for (const c of circuits) expect(valider(c, cat, rails, { tol: TOLERANCE_DEFAUT, largeur: 40 }).ok).toBe(true)
  })
  it('sans assez de courbes, aucun circuit', () => {
    expect(tousLesCircuits({ 'courbe-grande': 7, 'droite-longue': 6 }, cat, 40)).toEqual([])
    expect(tousLesCircuits({}, cat, 40)).toEqual([])
  })
  it('se calcule en un clin d’œil', () => {
    const debut = performance.now()
    planches(cat, 40)
    expect(performance.now() - debut).toBeLessThan(1500)
  })
})
