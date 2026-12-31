import { catalogueAncien } from './anciennes'
import { beforeEach, describe, expect, it } from 'vitest'
import { compter, type Circuit, type Element } from '../../src/domaine/circuit'
import { assainirVoulu, borner, contient, demandables, maximum, reduites, respecte } from '../../src/domaine/demande'
import { ouPoserLesTunnels, placerDecor } from '../../src/domaine/decor'
import { habilleur } from '../../src/domaine/equivalences'
import { additionner, COTES_BRIO, indexer, type Inventaire } from '../../src/domaine/pieces'
import { assainir, DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { expliquer, proposer, type OptionsSolveur } from '../../src/domaine/solveur'
import { aSortir, TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'
import { useMagasin } from '../../src/etat/magasin'
import { CAISSE_20, CAISSE_45, caisses50 } from './caisses'

// Des rails de 216 et 144 mm : deux droites de 108 y font une longue, deux de 72 une courte.
const cat = indexer(catalogueAncien(COTES_BRIO))
const BASE = CAISSE_20
const GRANDE = CAISSE_45
const MAISON: Inventaire = { ...GRANDE, tunnel: 3, 'passage-a-niveau': 2, 'droite-72': 4, 'droite-108': 2 }
const opt: OptionsSolveur = { graine: 7, essais: 2500, nombre: 6, largeur: 40 }
const empreinte = (inv: Inventaire, o: OptionsSolveur = opt) => proposer(inv, cat, o).map((p) => `${p.etiquette}|${p.circuit.id}|${JSON.stringify(p.restantes)}`)

describe('sans demande, les idées restent celles d’avant', () => {
  // Relevées sur le code d’avant le lot 188 : elles ne doivent pas bouger d’une lettre.
  it('coffret de base', () => {
    const avant = [
      'Le galet|CDDDLDCDDDLD|{"rampe":2,"pilier":2}',
      'Le petit tour|DDDDDDDD|{"droite-longue":2,"droite-courte":2,"rampe":2,"pilier":2}',
      'La colline|DDDDLLDDDDMN|{"droite-courte":2,"pilier":1}',
      'Le carré|CDDLDDCDDLDD|{"rampe":2,"pilier":2}',
      'Le stade|DDDDLDDDDL|{"droite-courte":2,"rampe":2,"pilier":2}',
      'Le stade de 55 cm|CDDDDCDDDD|{"droite-longue":2,"rampe":2,"pilier":2}',
    ]
    expect(empreinte(BASE)).toEqual(avant)
    expect(empreinte(BASE, { ...opt, voulu: {} })).toEqual(avant)
  })
  it('caisse avec pièces de la maison et trois tunnels', () => {
    const avant = [
      'Le serpent|CCDCGddLCLLDDDTTTTDPGddLPLLDDD|{"courbe-grande":2,"rampe":2,"pilier":2,"tunnel":2,"gare":1,"arbre":4,"droite-108":2}',
      'Le petit tour|DDDDDDDD|{"courbe-grande":4,"courbe-petite":4,"droite-longue":6,"droite-courte":4,"rampe":2,"pilier":2,"tunnel":3,"gare":1,"arbre":4,"passage-a-niveau":2,"droite-72":4,"droite-108":2}',
      'Le stade|CDDDDPDDDD|{"courbe-grande":4,"courbe-petite":4,"droite-longue":6,"droite-courte":3,"rampe":2,"pilier":2,"tunnel":2,"gare":1,"arbre":4,"passage-a-niveau":1,"droite-72":4,"droite-108":2}',
      'Le huit|CCCDDCDDPDDMLNggggPGGTTGGL|{"courbe-grande":2,"droite-longue":4,"tunnel":2,"gare":1,"arbre":4,"droite-72":2,"droite-108":2}',
      'Le carré|CDDCDDCDDPDD|{"courbe-grande":4,"courbe-petite":4,"droite-longue":6,"droite-courte":1,"rampe":2,"pilier":2,"tunnel":2,"gare":1,"arbre":4,"passage-a-niveau":1,"droite-72":4,"droite-108":2}',
      'Le L|CCCDDCDDPGGDDPDDLTTTTDDL|{"courbe-petite":4,"droite-longue":4,"rampe":2,"pilier":2,"tunnel":2,"gare":1,"arbre":4,"droite-108":2}',
    ]
    expect(empreinte(MAISON)).toEqual(avant)
    expect(empreinte(MAISON, { ...opt, voulu: {} })).toEqual(avant)
  })
})

describe('ce qu’on peut demander', () => {
  it('les rails et le tunnel de la caisse, dans l’ordre de « Mes rails » ; ni pilier ni décor', () => {
    expect(demandables(GRANDE, cat)).toEqual(['droite-longue', 'droite-courte', 'courbe-grande', 'courbe-petite', 'rampe', 'tunnel'])
    expect(demandables({ pilier: 2, arbre: 4 }, cat)).toEqual([])
  })
  it('jamais plus que la caisse', () => {
    expect(maximum(GRANDE, 'droite-longue')).toBe(6)
    expect(maximum(GRANDE, 'aiguillage-droit')).toBe(0)
    // Les deux mini-droites ne se posent qu’ensemble.
    expect(maximum({ 'droite-54-trous': 3, 'droite-54-tenons': 1 }, 'droite-54-trous')).toBe(1)
    expect(borner({ 'droite-longue': 40, tunnel: 5, 'passage-a-niveau': 1 }, GRANDE, cat)).toEqual({ 'droite-longue': 6, tunnel: 1 })
  })
  it('dit quelles sortes la caisse a fait baisser, et de combien', () => {
    const voulu = { tunnel: 5, rampe: 2, 'droite-longue': 2 }
    expect(reduites(voulu, borner(voulu, { ...GRANDE, tunnel: 1, rampe: 0 }, cat))).toEqual([{ id: 'tunnel', avant: 5, reste: 1 }, { id: 'rampe', avant: 2, reste: 0 }])
    expect(reduites({ rampe: 1 }, { rampe: 2 })).toEqual([])
  })
  it('relit une demande abîmée sans rien inventer', () => {
    expect(assainirVoulu({ tunnel: 2.7, rampe: 0, 'droite-longue': -3, x: 'a', 'courbe-grande': 5000 })).toEqual({ tunnel: 2, 'courbe-grande': 999 })
    expect(assainirVoulu('tout')).toEqual({})
    expect(assainirVoulu(undefined)).toEqual({})
  })
})

describe('les circuits respectent la demande', () => {
  const respectes = (inv: Inventaire, voulu: Record<string, number>, o: OptionsSolveur = opt) => {
    const lot = proposer(inv, cat, { ...o, voulu })
    expect(lot.length).toBeGreaterThan(0)
    for (const p of lot) {
      for (const [id, n] of Object.entries(voulu)) expect(contient(p.circuit, cat, id, n), `${p.etiquette} : ${id}`).toBeGreaterThanOrEqual(n)
      expect(respecte(p.circuit, cat, voulu)).toBe(true)
      expect(valider(p.circuit, cat, inv, { tol: TOLERANCE_DEFAUT, largeur: 40 }).ok).toBe(true)
    }
    return lot
  }
  it('au moins autant de droites longues, sur chaque idée', () => {
    respectes(GRANDE, { 'droite-longue': 4 })
  })
  it('toutes les rampes et toutes les grandes courbes', () => {
    respectes(BASE, { rampe: 2, 'courbe-grande': 8 })
  })
  it('« D’autres idées » aussi, quand le premier lot est déjà vu', () => {
    const premier = respectes(GRANDE, { 'droite-longue': 4 })
    respectes(GRANDE, { 'droite-longue': 4 }, { ...opt, graine: 8, dejaVus: premier.map((p) => p.circuit.id) })
  })
  it('les pièces de la maison demandées sont posées, plusieurs fois s’il le faut', () => {
    respectes(MAISON, { 'passage-a-niveau': 2 })
    respectes(MAISON, { 'droite-72': 4 })
    respectes(MAISON, { 'droite-108': 2, 'passage-a-niveau': 1 })
  })
  it('une droite demandée ne cède pas sa place à une pièce qui amuse', () => {
    const G: Element = { piece: 'courbe-grande', sens: 1 }
    const C: Element = { piece: 'droite-courte' }
    const tour = [G, G, G, G, C, G, G, G, G, C]
    const inv = { 'courbe-grande': 8, 'droite-courte': 2, 'passage-a-niveau': 1 }
    const pieces = (voulu: Record<string, number>) => compter({ id: '', nom: '', elements: habilleur(inv, cat, voulu)(tour)! })
    expect(pieces({})['passage-a-niveau']).toBe(1)
    expect(pieces({ 'droite-courte': 2 })['droite-courte']).toBe(2)
  })
  it('une droite qui manque est composée d’abord avec ce qui est demandé', () => {
    for (const piece of ['droite-72', 'pont-arcs']) {
      const inv: Inventaire = piece === 'droite-72' ? { 'courbe-grande': 8, 'droite-72': 2, 'passage-a-niveau': 2 } : { 'courbe-grande': 8, 'droite-72': 2, 'passage-a-niveau': 2, 'pont-arcs': 2 }
      respectes(inv, { [piece]: 2 })
    }
  })
  it('une pièce qui dépasse, même demandée, ne va pas là où la place manque', () => {
    const G: Element = { piece: 'courbe-grande', sens: 1 }
    const C: Element = { piece: 'droite-courte' }
    const tour = [G, G, G, G, C, G, G, G, G, C]
    const habiller = habilleur({ 'courbe-grande': 8, 'droite-courte': 2, 'passage-a-niveau': 1 }, cat, { 'passage-a-niveau': 1 })
    const passages = (degage: boolean) => compter({ id: '', nom: '', elements: habiller(tour, () => degage)! })['passage-a-niveau'] ?? 0
    expect(passages(true)).toBe(1)
    expect(passages(false)).toBe(0)
  })
  it('une demande que le premier tirage manque est cherchée avec d’autres, toujours les mêmes', () => {
    // Cinquante-six grandes courbes en tout : la demande les veut toutes.
    const inv = additionner(caisses50(2), additionner(GRANDE, GRANDE))
    for (let graine = 1; graine <= 5; graine++) respectes(inv, { 'courbe-grande': 56 }, { ...opt, graine })
    expect(empreinte(inv, { ...opt, graine: 1, voulu: { 'courbe-grande': 56 } })).toEqual(empreinte(inv, { ...opt, graine: 1, voulu: { 'courbe-grande': 56 } }))
  })
  it('les rampes se demandent par deux : un pont en prend deux', () => {
    expect(maximum({ rampe: 3 }, 'rampe')).toBe(2)
    expect(maximum({ rampe: 1 }, 'rampe')).toBe(0)
    expect(borner({ rampe: 1 }, { rampe: 4 }, cat)).toEqual({ rampe: 2 })
  })
  it('plusieurs tunnels : chacun sur sa droite, et comptés dans ce qu’on sort de la caisse', () => {
    const inv = { ...GRANDE, tunnel: 3 }
    for (const p of respectes(inv, { tunnel: 3 })) {
      const poses = ouPoserLesTunnels(p.circuit, cat, 3)
      expect(poses).toHaveLength(3)
      for (const a of poses) for (const b of poses) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(105)
      expect(aSortir(p.circuit, cat, inv, 3).tunnel).toBe(3)
      expect(aSortir(p.circuit, cat, inv).tunnel).toBe(1)
      expect(p.restantes.tunnel).toBeUndefined()
      expect(placerDecor(p.circuit, cat, 40, 3).filter((d) => d.genre === 'tunnel')).toHaveLength(3)
      expect(placerDecor(p.circuit, cat, 40).filter((d) => d.genre === 'tunnel')).toHaveLength(1)
    }
  })
  it('compte les pièces, et non les tunnels, pour les rails', () => {
    const c: Circuit = { id: '', nom: '', elements: Array<Element>(8).fill({ piece: 'courbe-grande', sens: 1 }) }
    expect(contient(c, cat, 'courbe-grande', 8)).toBe(compter(c)['courbe-grande'])
    expect(contient(c, cat, 'tunnel', 2)).toBe(0)
  })
})

describe('quand rien ne convient', () => {
  it('dit que c’est la demande, et donne le nombre le plus proche, qui marche', () => {
    const inv = { ...BASE, tunnel: 6 }
    const o = { ...opt, voulu: { tunnel: 6 } }
    expect(proposer(inv, cat, o)).toEqual([])
    const { cause, proche } = expliquer(inv, cat, o)
    expect(cause).toBe('demande')
    expect(proche.tunnel).toBeGreaterThan(0)
    expect(proche.tunnel).toBeLessThan(6)
    expect(proposer(inv, cat, { ...opt, voulu: proche }).length).toBeGreaterThan(0)
    expect(proposer(inv, cat, { ...opt, voulu: { tunnel: proche.tunnel! + 1 } })).toEqual([])
  })
  it('pas un seul : le plus proche est vide', () => {
    const inv = { 'courbe-grande': 8, tunnel: 1 }
    expect(expliquer(inv, cat, { ...opt, voulu: { tunnel: 1 } })).toEqual({ cause: 'demande', proche: {} })
  })
  it('le plus proche tient dans la pièce dessinée', () => {
    const inv = { 'courbe-grande': 8, 'droite-longue': 12, tunnel: 12 }
    const o = { ...opt, graine: 1, piece: { largeur: 800, profondeur: 600, meubles: [] } }
    const { proche } = expliquer(inv, cat, { ...o, voulu: { tunnel: 12 } })
    expect(proche.tunnel).toBeLessThan(12)
    expect(proposer(inv, cat, { ...o, voulu: proche }).length).toBeGreaterThan(0)
  })
  it('le plus proche est un circuit qui se ferme et tient dans l’espace donné', () => {
    const inv = { ...GRANDE, tunnel: 12 }
    const o = { ...opt, graine: 1, espace: { largeur: 1000, profondeur: 700 } }
    const { proche } = expliquer(inv, cat, { ...o, voulu: { tunnel: 12 } })
    expect(proposer(inv, cat, { ...o, voulu: proche }).length).toBeGreaterThan(0)
  })
  it('n’accuse pas la demande quand la caisse ou la pièce ne permettent rien', () => {
    expect(expliquer({ 'courbe-grande': 2 }, cat, { ...opt, voulu: { 'courbe-grande': 2 } }).cause).toBe('caisse')
    expect(expliquer(BASE, cat, { ...opt, voulu: { rampe: 2 }, piece: { largeur: 300, profondeur: 300, meubles: [] } }).cause).toBe('taille')
  })
})

describe('la demande est gardée sur l’appareil', () => {
  beforeEach(() => useMagasin.setState({ ...DONNEES_DEFAUT }))
  const garde = () => JSON.parse(localStorage.getItem('tchoutchou-v1') ?? '{}').state
  it('une sauvegarde d’avant, sans demande, se lit toujours', () => {
    expect(assainir({ inventaire: BASE }).voulu).toEqual({})
    expect(assainir({ inventaire: BASE, voulu: { tunnel: 2 } }).voulu).toEqual({ tunnel: 2 })
  })
  it('s’écrit, relance la recherche, et se retire d’un geste', () => {
    useMagasin.setState({ inventaire: GRANDE, propositions: proposer(GRANDE, cat, opt) })
    useMagasin.getState().definirVoulu({ rampe: 2 })
    expect(garde().voulu).toEqual({ rampe: 2 })
    expect(useMagasin.getState().propositions).toBeNull()
    useMagasin.getState().definirVoulu({})
    expect(garde().voulu).toEqual({})
  })
})
