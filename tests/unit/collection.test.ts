import { describe, expect, it } from 'vitest'
import { planches, tousLesCircuits } from '../../src/domaine/collection'
import { avancer, type Element } from '../../src/domaine/circuit'
import { catalogue, COTES_BRIO, COTES_DEFAUT, indexer, type Cotes } from '../../src/domaine/pieces'
import { proposer, signature } from '../../src/domaine/solveur'
import { TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
const G: Element = { piece: 'courbe-grande', sens: 1 }
const D: Element = { piece: 'courbe-grande', sens: -1 }
const L: Element = { piece: 'droite-longue' }

/** L'oracle : toutes les suites jusqu'à `max` rails, sans rien abandonner en route, jugées par la seule validation. */
function forceBrute(courbes: number, droites: number, max: number, largeur: number, c = cat): Set<string> {
  const trouves = new Set<string>()
  const suite: Element[] = []
  const essayer = (x: number, y: number, cap: number, nc: number, nd: number) => {
    if (suite.length > 0 && Math.hypot(x, y) < 20) {
      const circuit = { id: '', nom: '', elements: [...suite] }
      const cle = signature(circuit)
      if (!trouves.has(cle) && valider(circuit, c, { 'courbe-grande': courbes, 'droite-longue': droites }, { tol: TOLERANCE_DEFAUT, largeur }).ok) trouves.add(cle)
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
    const [petite, grande] = planches(COTES_DEFAUT)
    expect(petite!.cases).toHaveLength(7)
    expect(grande!.cases).toHaveLength(27)
    const tous = [...petite!.cases, ...grande!.cases]
    expect(new Set(tous.map((c) => signature(c.circuit))).size).toBe(34)
    expect(tous.map((c) => c.numero)).toEqual(tous.map((_, i) => i + 1))
    // Le premier est le plus petit tour : huit courbes.
    expect(tous[0]!.circuit).toMatchObject({ nom: 'Le petit tour' })
    expect(tous[0]!.circuit.elements).toHaveLength(8)
  })
  it('une mesure corrigée de quelques millimètres ne change ni les circuits ni leurs numéros', () => {
    const cles = (cotes: Cotes) => planches(cotes).flatMap((p) => p.cases.map((c) => c.circuit.id))
    for (const autre of [{ rayon: 200 }, { rayon: 210, droiteLongue: 200 }, { droiteLongue: 210 }, { droiteLongue: 0 }]) expect(cles({ ...COTES_DEFAUT, ...autre })).toEqual(cles(COTES_DEFAUT))
    // D'autres rails, eux, font d'autres circuits.
    expect(cles(COTES_BRIO)).toHaveLength(46)
    expect(cles({ ...COTES_BRIO, rayon: 185 })).toEqual(cles(COTES_BRIO))
  })
  it('n’en oublie aucun : la force brute, sans raccourci, trouve les mêmes', () => {
    const rails = { 'courbe-grande': 12, 'droite-longue': 4 }
    // La voie large fait se toucher des circuits : la validation doit les refuser.
    for (const [c, largeur] of [[cat, 40], [indexer(catalogue(COTES_BRIO)), 40], [cat, 260]] as const)
      expect(new Set(tousLesCircuits(rails, c, largeur).map((x) => x.id))).toEqual(forceBrute(12, 4, 16, largeur, c))
    expect(tousLesCircuits(rails, cat, 260).length).toBeLessThan(34)
  }, 120_000)
  it('le moteur n’y trouve rien qu’elle n’ait pas', () => {
    const rails = { 'courbe-grande': 12, 'droite-longue': 4 }
    const connus = new Set(tousLesCircuits(rails, cat, 40).map((c) => c.id))
    for (let graine = 1; graine <= 8; graine++)
      for (const p of proposer(rails, cat, { graine, essais: 800, nombre: 12, largeur: 40 })) expect(connus).toContain(signature(p.circuit))
  })
  it('chaque circuit se ferme avec les rails de sa planche', () => {
    for (const { rails, cases } of planches(COTES_DEFAUT))
      for (const c of cases) expect(valider(c.circuit, cat, rails, { tol: TOLERANCE_DEFAUT, largeur: 40 }).ok).toBe(true)
  })
  it('sans assez de courbes, aucun circuit', () => {
    expect(tousLesCircuits({ 'courbe-grande': 7, 'droite-longue': 6 }, cat, 40)).toEqual([])
    expect(tousLesCircuits({}, cat, 40)).toEqual([])
  })
  it('se calcule en un clin d’œil', () => {
    const debut = performance.now()
    planches(COTES_DEFAUT)
    expect(performance.now() - debut).toBeLessThan(1500)
  })
})
