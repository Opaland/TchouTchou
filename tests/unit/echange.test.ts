import { describe, expect, it } from 'vitest'
import { compter, tracer, type Circuit } from '../../src/domaine/circuit'
import { proposerEchange } from '../../src/domaine/echange'
import { assainirAvancement, reprise } from '../../src/domaine/montage'
import { decoder, encoder } from '../../src/domaine/partage'
import { catalogue, COTES_BRIO, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { defautsDeMontage } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
const brio = indexer(catalogue(COTES_BRIO))
const RIEN = new Set<string>()
const G = { piece: 'courbe-grande', sens: 1 as const }
const P = { piece: 'courbe-petite', sens: 1 as const }
const L = { piece: 'droite-longue' }
const C = { piece: 'droite-courte' }
const rond: Circuit = { id: 'r', nom: 'Rond', elements: Array.from({ length: 8 }, () => G) }
/** Un ovale : deux côtés de deux droites longues. */
const ovale: Circuit = { id: 'o', nom: 'Ovale', elements: [L, L, G, G, G, G, L, L, G, G, G, G] }
const ferme = (c: Circuit, k = cat) => defautsDeMontage(c, k, 40).length === 0

describe('l’échange exact d’un rail qu’on n’a pas', () => {
  it('une grande courbe devient deux petites, dans le même sens', () => {
    const e = proposerEchange(rond, cat, 2, { 'courbe-grande': 7, 'courbe-petite': 2 }, RIEN)!
    expect(e.posees).toEqual([P, P])
    expect(e.retirees).toEqual([G])
    expect(e.elements).toHaveLength(9)
    expect(tracer({ ...rond, elements: e.elements }, cat).ecart.distance).toBeLessThan(0.001)
  })

  it('rien à proposer si la caisse n’a pas de quoi, ou si les petites servent déjà au circuit', () => {
    expect(proposerEchange(rond, cat, 2, { 'courbe-grande': 7, 'courbe-petite': 1 }, RIEN)).toBeNull()
    const avec: Circuit = { ...rond, elements: [P, P, ...rond.elements.slice(1)] }
    expect(proposerEchange(avec, cat, 2, { 'courbe-grande': 7, 'courbe-petite': 3 }, RIEN)).toBeNull()
  })

  it('une pièce déjà déclarée introuvable n’est pas reproposée', () => {
    expect(proposerEchange(rond, cat, 2, { 'courbe-petite': 2 }, new Set(['courbe-petite']))).toBeNull()
  })

  it('deux petites courbes qui se suivent deviennent une grande', () => {
    const c: Circuit = { ...rond, elements: [P, P, ...rond.elements.slice(1)] }
    const e = proposerEchange(c, cat, 0, { 'courbe-grande': 8 }, RIEN)!
    expect(e.retirees).toEqual([P, P])
    expect(e.posees).toEqual([G])
    expect(e.elements).toEqual(rond.elements)
  })

  it('cotes Ikea : une droite courte devient une petite et une très petite, et la boucle se ferme encore', () => {
    const c: Circuit = { ...ovale, elements: [C, L, G, G, G, G, C, L, G, G, G, G] }
    const e = proposerEchange(c, cat, 0, { 'droite-108': 1, 'droite-72': 1 }, RIEN)!
    expect(e.posees.map((x) => x.piece).sort()).toEqual(['droite-108', 'droite-72'])
    expect(ferme({ ...c, elements: e.elements })).toBe(true)
  })

  it('cotes Ikea : deux droites longues ne valent pas trois courtes (2,8 cm de trop)', () => {
    expect(proposerEchange(ovale, cat, 0, { 'droite-courte': 9 }, RIEN)).toBeNull()
  })

  it('cotes Brio : deux droites longues deviennent trois courtes', () => {
    const e = proposerEchange(ovale, brio, 0, { 'droite-courte': 3 }, RIEN)!
    expect(e.retirees).toEqual([L, L])
    expect(e.posees).toEqual([C, C, C])
    expect(ferme({ ...ovale, elements: e.elements }, brio)).toBe(true)
  })

  it('les millimètres qui s’ajoutent ont une limite : au-delà du jeu toléré, plus d’échange', () => {
    // Chaque droite courte remplacée allonge le côté de 4 mm ; la boucle en tolère 8.
    let c: Circuit = { ...ovale, elements: [C, C, C, G, G, G, G, C, C, C, G, G, G, G] }
    const caisse = { 'droite-108': 9, 'droite-72': 9 }
    for (let n = 0; n < 2; n++) {
      const rang = c.elements.findIndex((e) => e.piece === 'droite-courte')
      c = { ...c, elements: proposerEchange(c, cat, rang, caisse, RIEN)!.elements }
    }
    expect(ferme(c)).toBe(true)
    expect(proposerEchange(c, cat, c.elements.findIndex((e) => e.piece === 'droite-courte'), caisse, RIEN)).toBeNull()
  })

  it('caisse non saisie : rien n’est proposé, on ne sait pas ce qui reste', () => {
    expect(proposerEchange(rond, cat, 0, {}, RIEN)).toBeNull()
  })

  it('les deux mini-droites s’emboîtent : on n’en remplace jamais une seule', () => {
    const paire = [{ piece: 'droite-54-trous' }, { piece: 'droite-54-tenons' }]
    const c: Circuit = { ...ovale, elements: [...paire, G, G, G, G, ...paire, G, G, G, G] }
    expect(proposerEchange(c, cat, 0, { 'droite-72': 4 }, RIEN)!.retirees).toEqual(paire)
    expect(proposerEchange(c, cat, 1, { 'droite-72': 4 }, RIEN)).toBeNull()
  })

  it('une rampe ne s’échange pas, et rien ne change en haut d’un pont', () => {
    const huit: Circuit = { id: 'h', nom: 'Huit', elements: [L, { piece: 'rampe', sens: 1 }, C, { piece: 'rampe', sens: -1 }] }
    const caisse = { 'droite-108': 4, 'droite-72': 6 }
    expect(proposerEchange(huit, cat, 1, caisse, RIEN)).toBeNull()
    expect(proposerEchange(huit, cat, 2, caisse, RIEN)).toBeNull()
  })
})

describe('l’échange autour d’un pont, sur des circuits qui se ferment', () => {
  const circuit = (code: string): Circuit => ({ id: code, nom: code, elements: decoder(code)! })
  /** Le huit : ses rails 11 et 12 sont en haut, entre la rampe qui monte et celle qui descend. */
  const huit = circuit('CCDDCDDCDDMCCNGGCGGCGGLL')
  /** Un ovale avec une bosse : le premier rail touche la rampe, le dixième non. */
  const bosse = circuit('CMNGGGGLLCGGGG')

  it('au sol la droite s’échange, en haut du pont non : un joint de plus demanderait un pilier', () => {
    expect(ferme(huit)).toBe(true)
    const caisse = { 'droite-108': 9, 'droite-72': 9 }
    expect(proposerEchange(huit, cat, 0, caisse, RIEN)).not.toBeNull()
    expect(proposerEchange(huit, cat, 11, caisse, RIEN)).toBeNull()
  })

  it('pas de passage à niveau contre une rampe', () => {
    expect(ferme(bosse)).toBe(true)
    const caisse = { 'passage-a-niveau': 1, 'droite-72': 1 }
    expect(proposerEchange(bosse, cat, 9, caisse, RIEN)!.posees.map((e) => e.piece).sort()).toEqual(['droite-72', 'passage-a-niveau'])
    expect(proposerEchange(bosse, cat, 0, caisse, RIEN)).toBeNull()
  })
})

describe('le montage qui reprend avec un échange', () => {
  const c = rond
  const adapte: Circuit = { ...rond, elements: [P, P, ...rond.elements.slice(1)] }

  it('retient les pièces échangées, même avant la première pièce posée', () => {
    const a = assainirAvancement({ circuit: encoder(c), etape: 0, absentes: [], adapte: encoder(adapte) })!
    expect(a.adapte).toBe(encoder(adapte))
    expect(reprise(a, c)!.elements).toEqual(adapte.elements)
    expect(compter(c)['courbe-grande']).toBe(8)
  })

  it('compte l’étape sur le circuit adapté, plus long que l’original', () => {
    const a = assainirAvancement({ circuit: encoder(c), etape: 8, absentes: [], adapte: encoder(adapte) })!
    expect(reprise(a, c)).toMatchObject({ etape: 8 })
  })

  it('sans échange, rien ne change', () => {
    expect(assainirAvancement({ circuit: encoder(c), etape: 0, absentes: [] })).toBeNull()
    expect(assainirAvancement({ circuit: encoder(c), etape: 2, absentes: [], adapte: '<x>' })).toEqual({ circuit: encoder(c), etape: 2, absentes: [] })
  })
})
