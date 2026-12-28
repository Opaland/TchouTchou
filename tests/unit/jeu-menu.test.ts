import { describe, expect, it } from 'vitest'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { NIVEAUX } from '../../src/jeu/domaine/niveaux'
import { construireReseau } from '../../src/jeu/domaine/reseau'
import { cadre, grandeBoucle, trace } from '../../src/jeu/domaine/vignette'
import { niveauCourant } from '../../src/jeu/progression'

const cat = indexer(catalogue(COTES_DEFAUT))

describe('le menu des niveaux', () => {
  it('pose le train sur le premier niveau pas encore réussi, puis sur le dernier quand tout l’est', () => {
    const ids = ['a', 'b', 'c']
    expect(niveauCourant(ids, {})).toBe(0)
    expect(niveauCourant(ids, { a: 2 })).toBe(1)
    expect(niveauCourant(ids, { a: 2, b: 1, c: 3 })).toBe(2)
  })

  it('fait faire à la vignette de chaque niveau un tour qui se referme', () => {
    for (const n of NIVEAUX) {
      const voies = grandeBoucle(n.reseau)
      const bout = (id: string) => n.reseau.segments.find((s) => s.id === id)!
      expect(bout(voies.at(-1)!).vers, n.nom).toBe(bout(voies[0]!).de)
      const d = trace(construireReseau(n.reseau, cat), voies)
      expect(d.match(/M/g), n.nom).toHaveLength(1)
    }
  })

  it('cadre tout le réseau', () => {
    for (const n of NIVEAUX) {
      const r = construireReseau(n.reseau, cat)
      const [x, y, l, h] = cadre(r, 100).split(' ').map(Number) as [number, number, number, number]
      for (const s of r.segments.values()) for (const p of s.points) {
        expect(p.x > x && p.x < x + l && p.y > y && p.y < y + h, n.nom).toBe(true)
      }
    }
  })
})
