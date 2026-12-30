import { describe, expect, it } from 'vitest'
import { amenerMeuble, type Piece } from '../../src/domaine/piece'

const piece: Piece = {
  largeur: 3000,
  profondeur: 4000,
  meubles: [
    { id: 'a', genre: 'table', x: 0, y: 0, largeur: 1200, profondeur: 800 },
    { id: 'b', genre: 'lit', x: 1600, y: 2000, largeur: 1400, profondeur: 1900 },
  ],
}
const ou = (p: Piece, id = 'a') => {
  const m = p.meubles.find((x) => x.id === id)!
  return { x: m.x, y: m.y }
}

describe('un meuble amené là où l’on touche', () => {
  it('son milieu arrive sous le doigt, au centimètre ; les autres ne bougent pas', () => {
    const p = amenerMeuble(piece, 'a', { x: 1503.4, y: 2006 })
    expect(ou(p)).toEqual({ x: 900, y: 1610 })
    expect(p.meubles[1]).toEqual(piece.meubles[1])
    expect(ou(piece)).toEqual({ x: 0, y: 0 })
  })

  it('près d’un mur, ou même au-delà, il se range contre lui sans changer de taille', () => {
    expect(ou(amenerMeuble(piece, 'a', { x: 2990, y: 3990 }))).toEqual({ x: 1800, y: 3200 })
    expect(ou(amenerMeuble(piece, 'a', { x: 5000, y: -300 }))).toEqual({ x: 1800, y: 0 })
    expect(amenerMeuble(piece, 'a', { x: 5000, y: -300 }).meubles[0]).toMatchObject({ largeur: 1200, profondeur: 800 })
  })

  it('rien à bouger : la pièce est rendue telle quelle, il n’y aura rien à défaire', () => {
    expect(amenerMeuble(piece, 'a', { x: 600, y: 400 })).toBe(piece)
    expect(amenerMeuble(piece, 'a', { x: 10, y: 10 })).toBe(piece)
    expect(amenerMeuble(piece, 'zz', { x: 1500, y: 1500 })).toBe(piece)
    expect(amenerMeuble(piece, 'a', { x: Number.NaN, y: 1500 })).toBe(piece)
  })
})
