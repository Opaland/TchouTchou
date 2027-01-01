import { describe, expect, it } from 'vitest'
import { avancerPartiel, echantillonner, tracer, type Circuit } from '../../src/domaine/circuit'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { patronArche, portiques } from '../../src/domaine/portiques'

const cat = indexer(catalogue(COTES_DEFAUT))
const circuit = (code: string): Circuit => ({ id: 'c', nom: 'c', elements: decoder(code)! })
const RAMPES = new Set(['rampe'])

describe('portiques (issue 53)', () => {
  it('quatre, numérotés dans le sens du train, à peu près à un quart de tour les uns des autres', () => {
    const p = portiques(circuit('GGGGGGGG'), cat, COTES_DEFAUT.largeur)
    expect(p.map((x) => x.n)).toEqual([1, 2, 3, 4])
    expect(p.map((x) => x.element)).toEqual([0, 2, 4, 6])
  })
  it('chacun au milieu de son rail', () => {
    const c = circuit('GGGGLGGGGL')
    const { poses } = tracer(c, cat)
    for (const p of portiques(c, cat, COTES_DEFAUT.largeur)) {
      const m = avancerPartiel(poses[p.element]!, c.elements[p.element]!, cat, 0.5)
      expect([p.x, p.y]).toEqual([m.x, m.y])
    }
  })
  it('jamais en l’air ni sous un pont : la rampe et le dessous du pont sont laissés', () => {
    const c = circuit('LLGGGGMNGGGG')
    const hauts = echantillonner(c, cat, 10).filter((q) => q.z > 0.5)
    const p = portiques(c, cat, COTES_DEFAUT.largeur)
    expect(p).toHaveLength(4)
    for (const x of p) {
      expect(RAMPES.has(c.elements[x.element]!.piece)).toBe(false)
      expect(x.z).toBe(0)
      expect(hauts.every((q) => Math.hypot(q.x - x.x, q.y - x.y) >= COTES_DEFAUT.largeur)).toBe(true)
    }
    expect(new Set(p.map((x) => x.element)).size).toBe(4)
  })
  it('aucun quand le circuit n’a pas quatre rails au sol', () => {
    expect(portiques(circuit('GG'), cat, COTES_DEFAUT.largeur)).toEqual([])
  })
})

describe('patronArche', () => {
  it('quel que soit le calibrage, la bande tient sur la feuille ou n’est pas proposée', () => {
    for (let hauteurPont = 30; hauteurPont <= 150; hauteurPont++)
      for (let largeur = 25; largeur <= 60; largeur++) {
        const a = patronArche(largeur, hauteurPont)
        if (a) expect(a.longueur, `pont ${hauteurPont}, rail ${largeur}`).toBeLessThanOrEqual(279 - 16 - 6)
      }
  })
  it('un pont un peu plus haut : les pieds raccourcissent ; un pont très haut : pas d’arche', () => {
    const a = patronArche(40, 70)!
    expect(a.pied).toBeGreaterThanOrEqual(12)
    expect(a.pied).toBeLessThan(20)
    expect(patronArche(40, 150)).toBeNull()
  })
  it('enjambe le rail, laisse passer ce qui passe sous le pont, et tient sur une feuille A4 ou américaine', () => {
    const a = patronArche(COTES_DEFAUT.largeur, COTES_DEFAUT.hauteurPont)!
    expect(a.pied).toBe(20)
    expect(a.ouverture).toBe(COTES_DEFAUT.largeur + 16)
    expect(a.hauteur).toBe(COTES_DEFAUT.hauteurPont + 16)
    expect(a.longueur).toBe(2 * a.pied + 2 * a.hauteur + a.ouverture)
    expect(a.longueur + 6).toBeLessThanOrEqual(279 - 16)
    expect(a.plis).toEqual([a.pied, a.pied + a.hauteur, a.pied + a.hauteur + a.ouverture, a.pied + 2 * a.hauteur + a.ouverture])
  })
})
