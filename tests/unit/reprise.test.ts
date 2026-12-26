import { describe, expect, it } from 'vitest'
import type { Circuit, Element } from '../../src/domaine/circuit'
import { assainirAvancement, reprise } from '../../src/domaine/montage'
import { assainir } from '../../src/domaine/sauvegarde'

const G: Element = { piece: 'courbe-grande', sens: 1 }
const rond: Circuit = { id: 'a', nom: 'Le rond', elements: Array<Element>(8).fill(G) }

describe('le montage en cours, relu sur l’appareil', () => {
  it('garde un avancement sain tel quel', () => {
    expect(assainirAvancement({ circuit: 'GGGGGGGG', etape: 3, absentes: [1] })).toEqual({ circuit: 'GGGGGGGG', etape: 3, absentes: [1] })
  })
  it('écarte ce qui n’est pas un avancement', () => {
    expect(assainirAvancement(null)).toBeNull()
    expect(assainirAvancement('GGGG')).toBeNull()
    expect(assainirAvancement({ circuit: 'GG<script>', etape: 1, absentes: [] })).toBeNull()
    expect(assainirAvancement({ circuit: 'GGGGGGGG', etape: 2.5, absentes: [] })).toBeNull()
    expect(assainirAvancement({ circuit: 'GGGGGGGG', etape: -1, absentes: [] })).toBeNull()
    expect(assainirAvancement({ circuit: 'GGGGGGGG', etape: 9, absentes: [] })).toBeNull()
  })
  it('un guide pas commencé n’est pas un montage en cours', () => {
    expect(assainirAvancement({ circuit: 'GGGGGGGG', etape: 0, absentes: [] })).toBeNull()
  })
  it('ne retient comme introuvables que des pièces déjà passées, une fois chacune, dans l’ordre', () => {
    expect(assainirAvancement({ circuit: 'GGGGGGGG', etape: 4, absentes: [3, 1, 1, 7, -2, 2.5, 'x'] })).toEqual({ circuit: 'GGGGGGGG', etape: 4, absentes: [1, 3] })
    expect(assainirAvancement({ circuit: 'GGGGGGGG', etape: 4, absentes: 'tout' })).toEqual({ circuit: 'GGGGGGGG', etape: 4, absentes: [] })
  })
  it('passe par la sauvegarde, et son absence ne casse pas les données d’avant', () => {
    expect(assainir({ montage: { circuit: 'GGGGGGGG', etape: 3, absentes: [0] } }).montage).toEqual({ circuit: 'GGGGGGGG', etape: 3, absentes: [0] })
    expect(assainir({ montage: { circuit: 12 } }).montage).toBeNull()
    expect(assainir({ inventaire: {} }).montage).toBeNull()
  })
})

describe('reprendre le montage', () => {
  it('reprend le circuit qu’on montait, à sa pièce', () => {
    expect(reprise({ circuit: 'GGGGGGGG', etape: 5, absentes: [2] }, rond)).toEqual({ etape: 5, absentes: [2] })
  })
  it('ne reprend pas sur un autre circuit, même de même longueur', () => {
    const autre: Circuit = { ...rond, elements: Array<Element>(8).fill({ piece: 'courbe-grande', sens: -1 }) }
    expect(reprise({ circuit: 'GGGGGGGG', etape: 5, absentes: [] }, autre)).toBeNull()
    expect(reprise(null, rond)).toBeNull()
  })
  it('un guide mené jusqu’au bout ne se reprend pas : il se rouvre au début', () => {
    expect(reprise({ circuit: 'GGGGGGGG', etape: 8, absentes: [1] }, rond)).toBeNull()
  })
  it('le même circuit rouvert sous un autre nom ou par un lien reprend aussi', () => {
    expect(reprise({ circuit: 'GGGGGGGG', etape: 5, absentes: [] }, { ...rond, id: 'lien', nom: 'Reçu' })).toEqual({ etape: 5, absentes: [] })
  })
})
