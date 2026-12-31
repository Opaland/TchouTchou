import { describe, expect, it } from 'vitest'
import type { Bilan } from '../../src/domaine/bilan'
import { echantillonner, emprise, type Element } from '../../src/domaine/circuit'
import { habilleur } from '../../src/domaine/equivalences'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { reconnaitre } from '../../src/domaine/reconnaitre'
import { proposer, type OptionsSolveur } from '../../src/domaine/solveur'
import { direBilan } from '../../src/vues/direBilan'

/** Les constats bas du groupe « caisse », relevés aux audits de la version 1.16.0. */
const cat = indexer(catalogue(COTES_DEFAUT))
const lisible = (t: string | null) => t?.replace(/[\u00a0\u202f]/g, ' ') ?? null

describe('une mesure qui ne tombe pas juste (issue 1013)', () => {
  it('17 cm : la droite courte est proposée d’abord, la plaque tournante d’un millimètre plus proche ensuite', () => {
    const r = reconnaitre(170, cat)
    expect(r.juste).toBe(false)
    expect(r.candidates.map((c) => c.id)).toEqual(['droite-courte', 'plaque-tournante'])
  })
  it('à chaque millimètre où rien ne tombe juste, une droite toute simple est du nombre dès qu’il y en a une à portée', () => {
    const simples = [...cat.values()].filter((p) => p.genre === 'droite' && !p.habit)
    for (let mm = 30; mm < 300; mm++) {
      const r = reconnaitre(mm, cat)
      if (r.juste || !simples.some((p) => Math.abs(p.longueur! - mm) <= 30)) continue
      expect(simples.map((p) => p.id), `${mm} mm`).toContain(r.candidates[0]?.id)
    }
  })
})

describe('ce qui ne changerait rien, en bon français (issue 1020)', () => {
  const dire = (sansEffet: string[]) => {
    const b: Bilan = { essayes: 3, record: 20, voie: 30, dorment: [], blocage: null, sansEffet, tropGrosse: false }
    return lisible(direBilan(b).sansEffet)
  }
  it('des virgules, et « ou » avant la dernière sorte seulement', () => {
    expect(dire(['droite-longue', 'droite-courte', 'courbe-petite'])).toBe('Quelques droites longues, droites courtes ou petites courbes de plus n’ont pas agrandi le plus grand circuit.')
    expect(dire(['droite-longue', 'droite-courte'])).toBe('Quelques droites longues ou droites courtes de plus n’ont pas agrandi le plus grand circuit.')
    expect(dire(['droite-longue'])).toBe('Quelques droites longues de plus n’ont pas agrandi le plus grand circuit.')
    expect(dire([])).toBeNull()
  })
})

describe('le bilan va plus vite, au même résultat (issue 1021)', () => {
  const inv: Inventaire = { 'courbe-grande': 40, 'courbe-petite': 12, 'droite-longue': 30, 'droite-courte': 24, rampe: 6, pilier: 8, 'droite-240': 3 }
  const opt: OptionsSolveur = { graine: 1, essais: 1500, nombre: 3, largeur: 40, grand: true }
  it('deux recherches partagent les géants déjà dessinés, et trouvent ce qu’elles trouvent seules', () => {
    const dessines: NonNullable<OptionsSolveur['dessines']> = new Map()
    expect(proposer(inv, cat, { ...opt, dessines })).toEqual(proposer(inv, cat, opt))
    const combien = dessines.size
    expect(combien).toBeGreaterThan(0)
    const demande = { ...opt, bref: true, voulu: { rampe: 6 } }
    expect(proposer(inv, cat, { ...demande, dessines })).toEqual(proposer(inv, cat, demande))
    // Une demande ne change pas le dessin des géants : rien n'est refait.
    expect(dessines.size).toBe(combien)
    // Une autre caisse, si.
    const plus = { ...inv, 'courbe-grande': 44 }
    expect(proposer(plus, cat, { ...opt, dessines })).toEqual(proposer(plus, cat, opt))
    expect(dessines.size).toBeGreaterThan(combien)
  })
  it('la place autour d’une droite ne se mesure pas pour une pièce qui ne peut pas la remplacer', () => {
    const ovale: Element[] = decoder('GGGGLLGGGGLL')!
    let mesures = 0
    habilleur({ ...inv, 'grand-pont': 1 }, cat, { 'grand-pont': 1 })(ovale, () => {
      mesures++
      return true
    })
    expect(mesures).toBe(0)
  })
  it('l’encombrement reste celui des points de la voie, au bit près', () => {
    for (const cle of ['GGGGLLGGGGLL', 'GgLgGCCGGLMNGGGgg', 'DDLCGGGLL', 'gGgGLLMLNCdD']) {
      const c = { id: '', nom: '', elements: decoder(cle)! }
      const pts = echantillonner(c, cat, 30)
      const e = emprise(c, cat, 40)
      expect([e.minX, e.maxX, e.minY, e.maxY], cle).toEqual([
        Math.min(...pts.map((p) => p.x)) - 20, Math.max(...pts.map((p) => p.x)) + 20,
        Math.min(...pts.map((p) => p.y)) - 20, Math.max(...pts.map((p) => p.y)) + 20,
      ])
    }
  })
})
