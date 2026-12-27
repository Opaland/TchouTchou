import { describe, expect, it } from 'vitest'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { NIVEAUX } from '../../src/jeu/domaine/niveaux'
import { aiguillages, construireReseau, poseSur } from '../../src/jeu/domaine/reseau'

const cat = indexer(catalogue(COTES_DEFAUT))

describe('le réseau du jeu', () => {
  it('ferme chaque niveau avec de vrais rails', () => {
    for (const n of NIVEAUX) expect(() => construireReseau(n.reseau, cat), n.id).not.toThrow()
  })

  it('refuse deux voies qui ne se rejoignent pas', () => {
    expect(() => construireReseau({ depart: 'a', segments: [{ id: 's', de: 'a', cote: 'avant', vers: 'a', elements: [{ piece: 'droite-longue' }] }] }, cat)).toThrow(/ne rejoint pas/)
  })

  it('fait un aiguillage là où deux voies partent du même côté', () => {
    const r = construireReseau(NIVEAUX.find((n) => n.id === 'aiguillage')!.reseau, cat)
    expect(aiguillages(r).map((a) => a.id).sort()).toEqual(['p:avant', 'q:arriere'])
  })

  it('pose les gares et les trains sur des voies qui existent, à l’intérieur', () => {
    for (const n of NIVEAUX) {
      const r = construireReseau(n.reseau, cat)
      for (const x of [...n.gares, ...n.trains]) {
        const seg = r.segments.get(x.seg)
        expect(seg, `${n.id} ${x.id}`).toBeDefined()
        expect(x.s, `${n.id} ${x.id}`).toBeGreaterThanOrEqual(0)
        expect(x.s, `${n.id} ${x.id}`).toBeLessThanOrEqual(seg!.longueur + 1)
      }
    }
  })

  it('monte à 64 mm sur la colline', () => {
    const r = construireReseau(NIVEAUX.find((n) => n.id === 'colline')!.reseau, cat)
    const haut = r.segments.get('haut')!
    expect(poseSur(haut, haut.longueur / 2).z).toBeCloseTo(64, 0)
  })
})
