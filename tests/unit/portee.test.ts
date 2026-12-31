import { describe, expect, it } from 'vitest'
import type { Circuit } from '../../src/domaine/circuit'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { contreLeMur, devinette, enLocomotives, LOCOMOTIVE_MM, portee, repere } from '../../src/domaine/portee'

const cat = indexer(catalogue(COTES_DEFAUT))
const circuit = (code: string): Circuit => ({ id: code, nom: code, elements: decoder(code)! })

describe('la portée', () => {
  it('va d’un bord à l’autre de la voie, dans le sens le plus long', () => {
    // L'ovale : deux droites longues, deux demi-tours de 205 mm, et une voie de 40 mm.
    expect(portee(circuit('LLGGGGLLGGGG'), cat, 40)).toBeCloseTo(410 + 410 + 40, 0)
    expect(portee(circuit('GGLLGGGGLLGG'), cat, 40)).toBeCloseTo(410 + 410 + 40, 0)
    expect(portee(circuit('LLGGGGLLGGGG'), cat, 40, 90)).toBeCloseTo(860, 0)
  })
  it('n’est pas la longueur de voie : le tour est bien plus long', () => {
    const d = devinette(circuit('LLGGGGLLGGGG'), cat, 40)
    expect(d.portee).toEqual({ locomotives: 13, cm: 86 })
    expect(d.voie).toEqual({ locomotives: 33, cm: 211 })
    expect(d.repere).toBe(10)
  })
  it('un croisement repasse sur ses Y : leur voie ne se compte qu’une fois', () => {
    expect(devinette(circuit('XWLCCCTeDDDDDLCGLwxLCCCTEGGGGGLCDL'), cat, 40).voie.cm).toBe(482)
  })
  it('une locomotive en vaut une', () => {
    expect(enLocomotives(LOCOMOTIVE_MM)).toBe(1)
  })
})

describe('le dessin du mur', () => {
  it('le circuit touche le mur par son petit côté, et son rail le plus loin est au bout de la flèche', () => {
    for (const code of ['LLGGGGLLGGGG', 'GGLLGGGGLLGG', 'LLLLGGLLLGGLGGDDLGGLGG', 'GGGGGGGG'])
      for (const rotation of [0, 90, 45]) {
        const c = circuit(code)
        const d = contreLeMur(c, cat, 40, rotation)
        const bornes = (v: number[]) => [Math.min(...v), Math.max(...v)] as const
        const [x0, x1] = bornes(d.points.map((p) => p.x))
        const [y0, y1] = bornes(d.points.map((p) => p.y))
        expect(d.longueur).toBeCloseTo(portee(c, cat, 40, rotation), 5)
        expect(d.longueur).toBeGreaterThanOrEqual(d.hauteur)
        expect(x0).toBeCloseTo(20, 5)
        expect(y0).toBeCloseTo(20, 5)
        expect(x1).toBeCloseTo(d.longueur - 20, 5)
        expect(y1).toBeCloseTo(d.hauteur - 20, 5)
      }
  })
})

describe('le nombre à deviner', () => {
  it('dix, sauf si la réponse est tout près ou très loin', () => {
    expect([13, 7, 12, 25].map(repere)).toEqual([10, 10, 10, 10])
    expect([9, 10, 11].map(repere)).toEqual([5, 5, 5])
    expect([26, 60].map(repere)).toEqual([15, 30])
  })
  it('n’est jamais la réponse, jusqu’à la plus grande pièce', () => {
    for (let n = 4; n <= 320; n++) expect(repere(n), String(n)).not.toBe(n)
  })
})
