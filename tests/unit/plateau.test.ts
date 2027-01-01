import { describe, expect, it } from 'vitest'
import { plateauDe } from '../../src/domaine/plateau'
import { silhouette, feuillesDe } from '../../src/domaine/silhouette'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { decoder } from '../../src/domaine/partage'

const cat = indexer(catalogue(COTES_DEFAUT))
const rond = { id: 'r', nom: 'Rond', elements: decoder('GGGGGGGG')! }

describe('le plateau : juste les pièces du circuit (issue 63)', () => {
  it('un rond : ses huit courbes, et rien d’autre', () => {
    expect(plateauDe(rond, cat, {})).toEqual({ 'courbe-grande': 8 })
  })
  it('les tunnels à poser par-dessus sortent aussi', () => {
    expect(plateauDe(rond, cat, {}, 1)).toEqual({ 'courbe-grande': 8, tunnel: 1 })
  })
})

describe('la silhouette à taille réelle (issue 63)', () => {
  const s = silhouette(rond, cat, 40)
  it('ne garde que le bois : ni rainures ni pointillés', () => {
    expect(s.formes.length).toBeGreaterThan(0)
    expect(s.formes.some((f) => f.rainure || f.ouvert)).toBe(false)
  })
  it('se découpe en feuilles de 180 × 240 mm, sans feuille blanche, et sans rien perdre', () => {
    const f = feuillesDe(s, 180, 240)
    const colonnes = Math.ceil((s.boite.maxX - s.boite.minX) / 180)
    const rangs = Math.ceil((s.boite.maxY - s.boite.minY) / 240)
    expect(f.length).toBeGreaterThan(1)
    expect(f.length).toBeLessThanOrEqual(colonnes * rangs)
    for (const forme of s.formes)
      for (const [x, y] of forme.points) expect(f.some((p) => x >= p.x && x <= p.x + 180 && y >= p.y && y <= p.y + 240)).toBe(true)
  })
  it('un grand rond laisse son milieu vide : la feuille blanche du centre ne sort pas', () => {
    expect(feuillesDe(s, 60, 60).length).toBeLessThan(Math.ceil((s.boite.maxX - s.boite.minX) / 60) * Math.ceil((s.boite.maxY - s.boite.minY) / 60))
  })
})
