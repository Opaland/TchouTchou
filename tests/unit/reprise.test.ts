import { describe, expect, it } from 'vitest'
import type { Circuit, Element } from '../../src/domaine/circuit'
import { assainirAvancement, reprise } from '../../src/domaine/montage'
import { LETTRES } from '../../src/domaine/partage'
import { assainir, DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { useMagasin } from '../../src/etat/magasin'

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
  it('un circuit qui emploie n’importe quelle pièce connue se reprend, aiguillages et petites droites compris', () => {
    const circuit = Object.keys(LETTRES).join('')
    expect(assainirAvancement({ circuit, etape: 3, absentes: [] })?.circuit).toBe(circuit)
  })
  it('un guide pas commencé n’est pas un montage en cours', () => {
    expect(assainirAvancement({ circuit: 'GGGGGGGG', etape: 0, absentes: [] })).toBeNull()
  })
  it('ne retient comme introuvables que des pièces déjà passées, une fois chacune, dans l’ordre', () => {
    expect(assainirAvancement({ circuit: 'GGGGGGGG', etape: 4, absentes: [3, 1, 1, 7, -2, 2.5, 'x'] })).toEqual({ circuit: 'GGGGGGGG', etape: 4, absentes: [1, 3] })
    expect(assainirAvancement({ circuit: 'GGGGGGGG', etape: 4, absentes: 'tout' })).toEqual({ circuit: 'GGGGGGGG', etape: 4, absentes: [] })
  })
  it('trie les rangs comme des nombres, garde le rang 0 et écarte la pièce en cours', () => {
    expect(assainirAvancement({ circuit: 'G'.repeat(12), etape: 12, absentes: [10, 2, 0] })?.absentes).toEqual([0, 2, 10])
    expect(assainirAvancement({ circuit: 'GGGGGGGG', etape: 4, absentes: [4] })?.absentes).toEqual([])
  })
  it('accepte la dernière pièce posée, et un circuit de 600 pièces mais pas de 601', () => {
    expect(assainirAvancement({ circuit: 'GGGGGGGG', etape: 8, absentes: [] })).toEqual({ circuit: 'GGGGGGGG', etape: 8, absentes: [] })
    expect(assainirAvancement({ circuit: 'G'.repeat(600), etape: 1, absentes: [] })).not.toBeNull()
    expect(assainirAvancement({ circuit: 'G'.repeat(601), etape: 1, absentes: [] })).toBeNull()
  })
  it('passe par la sauvegarde, et son absence ne casse pas les données d’avant', () => {
    expect(assainir({ montage: { circuit: 'GGGGGGGG', etape: 3, absentes: [0] } }).montage).toEqual({ circuit: 'GGGGGGGG', etape: 3, absentes: [0] })
    expect(assainir({ montage: { circuit: 12 } }).montage).toBeNull()
    expect(assainir({ inventaire: {} }).montage).toBeNull()
  })
})

describe('l’appui du pont a son étape, gardée elle aussi', () => {
  it('retient l’appui posé, même avant le premier rail, et les appuis introuvables', () => {
    expect(assainirAvancement({ circuit: 'GGGGGGGG', etape: 0, absentes: [], appui: true })).toEqual({ circuit: 'GGGGGGGG', etape: 0, absentes: [], appui: true })
    expect(assainirAvancement({ circuit: 'GGGGGGGG', etape: 4, absentes: [], appui: true, sansAppui: [4, 1, 1, 6, 'x'] })).toEqual({ circuit: 'GGGGGGGG', etape: 4, absentes: [], appui: true, sansAppui: [1, 4] })
    expect(assainirAvancement({ circuit: 'GGGGGGGG', etape: 4, absentes: [], appui: 'oui', sansAppui: [4] })).toEqual({ circuit: 'GGGGGGGG', etape: 4, absentes: [] })
  })
  it('les rend à la reprise', () => {
    expect(reprise({ circuit: 'GGGGGGGG', etape: 0, absentes: [], appui: true, sansAppui: [0] }, rond)).toEqual({ etape: 0, absentes: [], appui: true, sansAppui: [0] })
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

describe('« On l’a monté ! » et le guide laissé en route', () => {
  it('monté : plus rien à reprendre ; « Annuler » rend le guide où il en était', () => {
    useMagasin.setState({ ...DONNEES_DEFAUT, marquage: null })
    const m = () => useMagasin.getState()
    m().noterMontage(rond, 5, [2])
    expect(m().montage).toEqual({ circuit: 'GGGGGGGG', etape: 5, absentes: [2] })
    m().marquerMonte(rond)
    expect(m().montage).toBeNull()
    m().annulerMarquage()
    expect(m().montage).toEqual({ circuit: 'GGGGGGGG', etape: 5, absentes: [2] })
  })
  it('monter un autre circuit ne touche pas au guide en route', () => {
    useMagasin.setState({ ...DONNEES_DEFAUT, marquage: null })
    const m = () => useMagasin.getState()
    m().noterMontage(rond, 5, [])
    m().marquerMonte({ id: 'b', nom: 'Autre', elements: Array<Element>(8).fill({ piece: 'courbe-grande', sens: -1 }) })
    expect(m().montage?.etape).toBe(5)
  })
})

describe('les pièces de la maison', () => {
  it('un guide laissé en route sur un circuit à aiguillage ou à pont se reprend comme les autres', () => {
    for (const l of Object.keys(LETTRES)) {
      const circuit = `GG${l}G`
      expect(assainirAvancement({ circuit, etape: 2, absentes: [] }), l).toEqual({ circuit, etape: 2, absentes: [] })
    }
    expect(assainirAvancement({ circuit: 'GG?G', etape: 2, absentes: [] })).toBeNull()
  })
})
