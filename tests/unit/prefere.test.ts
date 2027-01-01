import { describe, expect, it } from 'vitest'
import { lePrefere } from '../../src/domaine/montes'

const f = (id: string, fois?: number, dernier = 0) => ({ circuit: { id, nom: id, elements: [] }, ajoute: 0, ...(fois ? { monte: { fois, dernier } } : {}) })

describe('lePrefere', () => {
  it('le plus souvent monté ; à égalité, le plus récent', () => {
    expect(lePrefere([f('a', 2, 9), f('b', 3, 1), f('c', 3, 5)])?.id).toBe('c')
  })
  it('personne tant qu’aucun n’a été refait', () => {
    expect(lePrefere([f('a', 1), f('b')])).toBeNull()
    expect(lePrefere([])).toBeNull()
  })
})
