import { describe, expect, it } from 'vitest'
import { pasEmployees, piecesEmployees, totalUtile } from '../../src/domaine/couverture'
import { echangeSansElle, proposerEchange } from '../../src/domaine/echange'
import { consigne } from '../../src/domaine/montage'
import { demandables } from '../../src/domaine/demande'
import { degagement } from '../../src/domaine/equivalences'
import { catalogue, COTES_BRIO, COTES_DEFAUT, indexer, totalVoie, type Inventaire } from '../../src/domaine/pieces'
import { decoder, proposer, signature, type Proposition } from '../../src/domaine/solveur'
import { tracer } from '../../src/domaine/circuit'
import { depuisFragment, versFragment } from '../../src/domaine/partage'
import { TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

/** « Idées de circuits » doit employer les pièces de la caisse (issue 726). */

const cat = indexer(catalogue(COTES_DEFAUT))

/** Les lots successifs d'une famille qui redemande des idées, avec la mémoire de ce qu'elle a vu. */
function lots(inv: Inventaire, combien = 6): Proposition[][] {
  const vus: string[] = []
  return Array.from({ length: combien }, (_, k) => {
    const lot = proposer(inv, cat, { graine: k + 1, essais: 2500, nombre: 6, largeur: 40, dejaVus: [...vus] })
    vus.push(...lot.map((p) => p.circuit.id))
    return lot
  })
}

const employees = (lot: Proposition[], inv: Inventaire) => new Set(lot.flatMap((p) => [...piecesEmployees(p.circuit, cat, inv)]))

const PONTS: Inventaire = { 'droite-longue': 8, 'droite-courte': 8, 'courbe-grande': 20, 'courbe-petite': 10, rampe: 4, pilier: 4, tunnel: 2 }

describe('le tunnel et les piliers', () => {
  it('sont employés par chaque lot, pas seulement de temps en temps', () => {
    for (const lot of lots(PONTS, 10)) {
      const ids = employees(lot, PONTS)
      expect([...ids]).toContain('pilier')
      expect([...ids]).toContain('tunnel')
    }
  })
})

/** Chaque circuit qui emploie la pièce se monte, se referme dans le jeu des joints et se relit à l'identique. */
function eprouver(lot: Proposition[], inv: Inventaire): void {
  for (const p of lot) {
    expect(valider(p.circuit, cat, inv, { tol: TOLERANCE_DEFAUT, largeur: 40 }).problemes, p.etiquette).toEqual([])
    expect(tracer(p.circuit, cat).ecart.distance).toBeLessThanOrEqual(TOLERANCE_DEFAUT.distance + 1e-6)
    expect(p.circuit.id).toBe(signature(p.circuit))
    const relu = depuisFragment(versFragment(p.circuit))!
    expect(relu.elements.map((e) => e.piece)).toEqual(p.circuit.elements.map((e) => e.piece))
  }
}

const RAILS: Inventaire = { 'droite-longue': 8, 'droite-courte': 8, 'courbe-grande': 20, 'courbe-petite': 10 }

describe('les grandes droites', () => {
  it('se demandent dans « Je veux… »', () => {
    const inv: Inventaire = { ...RAILS, 'grand-pont': 1, 'droite-240': 2 }
    expect(demandables(inv, cat)).toEqual(expect.arrayContaining(['grand-pont', 'droite-240']))
    const lot = proposer(inv, cat, { graine: 1, essais: 2500, nombre: 6, largeur: 40, voulu: { 'grand-pont': 1, 'droite-240': 2 } })
    expect(lot.length).toBeGreaterThan(0)
    for (const p of lot) expect(p.circuit.elements.filter((e) => e.piece === 'droite-240')).toHaveLength(2)
    eprouver(lot, inv)
  })

  for (const [nom, inv] of [
    ['le grand pont seul avec des droites Ikea', { ...RAILS, 'grand-pont': 1 }],
    ['le grand pont et une très petite droite', { ...RAILS, 'grand-pont': 1, 'droite-72': 1 }],
    ['une seule très grande droite', { ...RAILS, 'droite-240': 1 }],
    ['cinq très grandes droites', { ...RAILS, 'droite-240': 5, 'droite-108': 5 }],
    ['le grand pont et une très grande droite', { ...RAILS, 'grand-pont': 1, 'droite-240': 1 }],
  ] as const) {
    it(`sont employées : ${nom}`, () => {
      for (const lot of lots(inv, 3)) {
        const ids = [...employees(lot, inv)]
        for (const id of ['grand-pont', 'droite-240']) if (id in inv) expect(ids, id).toContain(id)
        eprouver(lot, inv)
      }
    })
  }
})

const Y: Inventaire = { 'aiguillage-y': 1, 'aiguillage-y-boutons': 1 }
const MAISON: Inventaire = {
  ...RAILS,
  'droite-240': 5,
  'droite-108': 5,
  'droite-72': 2,
  'droite-54-trous': 2,
  'droite-54-tenons': 2,
  rampe: 4,
  pilier: 4,
  tunnel: 2,
  'grand-pont': 1,
  'pont-arcs': 1,
  ...{ 'aiguillage-y': 2, 'aiguillage-y-boutons': 2 },
  'plaque-tournante': 1,
  'aiguillage-gauche': 1,
  'aiguillage-droit': 1,
  'passage-a-niveau': 1,
  'clochette-brio': 1,
}

describe('les Y et la plaque tournante', () => {
  it('les deux Y se posent ensemble, bouts larges l’un contre l’autre : deux creux reçoivent deux boutons', () => {
    for (const lot of lots({ ...RAILS, ...Y }, 3)) {
      expect([...employees(lot, { ...RAILS, ...Y })]).toEqual(expect.arrayContaining(['aiguillage-y', 'aiguillage-y-boutons']))
      eprouver(lot, { ...RAILS, ...Y })
      for (const { circuit } of lot) {
        const ids = circuit.elements.map((e) => e.piece)
        const i = ids.indexOf('aiguillage-y-boutons')
        if (i < 0) expect(ids).not.toContain('aiguillage-y')
        // Le bout large à deux boutons entre dans le bout large à deux creux.
        else expect(ids[(i + 1) % ids.length]).toBe('aiguillage-y')
      }
    }
  })

  it('la plaque tournante se traverse tout droit', () => {
    const inv: Inventaire = { ...RAILS, 'plaque-tournante': 1 }
    for (const lot of lots(inv, 3)) {
      expect([...employees(lot, inv)]).toContain('plaque-tournante')
      eprouver(lot, inv)
    }
  })

  it('un Y sans son partenaire reste dans la caisse, et l’on dit pourquoi', () => {
    const inv: Inventaire = { ...RAILS, 'aiguillage-y': 2 }
    const lot = lots(inv, 1)[0]!
    expect([...employees(lot, inv)]).not.toContain('aiguillage-y')
    expect(pasEmployees(lot.map((p) => p.circuit), cat, inv)).toEqual([{ id: 'aiguillage-y', raison: 'il ne referme la boucle qu’avec un Y à deux boutons, et la caisse n’en a pas.' }])
  })

  it('avec toute la caisse, chaque lot emploie chaque pièce à part', () => {
    for (const lot of lots(MAISON, 6)) {
      expect(pasEmployees(lot.map((p) => p.circuit), cat, MAISON)).toEqual([])
      eprouver(lot, MAISON)
    }
  })

  it('« Je ne la trouve pas » ne sépare jamais les deux Y', () => {
    const c = lots({ ...RAILS, ...Y }, 1)[0]!.find((p) => p.circuit.elements.some((e) => e.piece === 'aiguillage-y'))!.circuit
    const rang = c.elements.findIndex((e) => e.piece === 'aiguillage-y-boutons')
    const echange = proposerEchange(c, cat, rang, { ...RAILS, ...Y }, new Set())
    const restent = (echange?.elements ?? c.elements).filter((e) => e.piece.startsWith('aiguillage-y'))
    expect(restent.length % 2).toBe(0)
  })

  it('sans l’un ou l’autre Y, le même échange enlève les deux, tant que le premier n’est pas posé', () => {
    const inv: Inventaire = { ...RAILS, ...Y }
    const cote = [{ piece: 'droite-longue' }, { piece: 'aiguillage-y-boutons' }, { piece: 'aiguillage-y' }]
    const demi = [...cote, ...Array.from({ length: 4 }, () => ({ piece: 'courbe-grande', sens: 1 as const }))]
    const ovale = { id: '', nom: '', elements: [...demi, ...demi] }
    const premier = echangeSansElle(ovale, cat, 1, inv, new Set(), 0)
    expect(premier).not.toBeNull()
    const second = echangeSansElle(ovale, cat, 2, inv, new Set(), 0)
    expect(second?.retirees.map((e) => e.piece)).toEqual(['aiguillage-y-boutons', 'aiguillage-y'])
    expect(second?.posees.map((e) => e.piece)).not.toContain('aiguillage-y')
    // Le premier Y déjà posé : on ne propose pas de le reprendre.
    expect(echangeSansElle(ovale, cat, 2, inv, new Set(), 2)).toBeNull()
  })

  it('un Y sans partenaire ne compte pas dans les rails qui peuvent servir', () => {
    expect(totalUtile({ 'droite-longue': 4, 'aiguillage-y': 1 }, cat)).toBe(4)
    expect(totalUtile({ 'droite-longue': 4, 'aiguillage-y': 1, 'aiguillage-y-boutons': 3 }, cat)).toBe(6)
    expect(totalUtile({ 'droite-longue': 4, ...Y }, cat)).toBe(totalVoie({ 'droite-longue': 4, ...Y }, cat))
  })

  it('le guide dit par où poser chaque Y et que la plaque se tourne dans le sens de la voie', () => {
    const c = { id: '', nom: '', elements: [{ piece: 'aiguillage-y-boutons' }, { piece: 'aiguillage-y' }, { piece: 'plaque-tournante' }] }
    expect(consigne(c, cat, 0)).toBe('Y à deux boutons : le bout étroit d’abord. La voie se sépare en deux.')
    expect(consigne(c, cat, 1)).toBe('Y à un bouton : le bout large d’abord. Les deux voies se rejoignent.')
    expect(consigne(c, cat, 2)).toBe('Plaque tournante : tourne le rail du milieu dans le sens de la voie.')
  })
})

describe('relecture avant livraison', () => {
  it('faire entrer une grande pièce ne rapproche pas une autre voie d’une pièce qui dépasse, déjà posée', () => {
    const brio = indexer(catalogue(COTES_BRIO))
    const inv: Inventaire = {
      'droite-longue': 8, 'droite-courte': 8, 'courbe-grande': 28, 'courbe-petite': 8, rampe: 4, pilier: 6, tunnel: 2,
      'droite-240': 1, 'droite-72': 1, 'grand-pont': 3, 'passage-a-niveau': 3, 'clochette-brio': 1,
    }
    for (const { circuit } of proposer(inv, brio, { graine: 4, essais: 2500, nombre: 6, largeur: 40 })) {
      // Deux millimètres de marge : remplacer une droite par ses morceaux déplace déjà la voie d’autant.
      const libre = degagement(circuit.elements, brio, 36)
      expect(circuit.elements.filter((e, i) => brio.get(e.piece)?.habit && !libre(i)), circuit.id).toEqual([])
    }
  })

  it('relu depuis sa signature (la collection), le Y à deux boutons précède toujours le Y à un bouton', () => {
    for (const lot of lots({ ...RAILS, ...Y }, 3)) {
      for (const { circuit } of lot) {
        const ids = decoder(circuit.id).elements.map((e) => e.piece)
        const i = ids.indexOf('aiguillage-y-boutons')
        if (i >= 0) expect(ids[(i + 1) % ids.length], circuit.id).toBe('aiguillage-y')
      }
    }
  })

  it('« Je veux… » deux paires de Y : la caisse les a, des circuits les prennent', () => {
    const inv: Inventaire = { ...RAILS, 'aiguillage-y': 2, 'aiguillage-y-boutons': 2 }
    const lot = proposer(inv, cat, { graine: 1, essais: 2500, nombre: 6, largeur: 40, voulu: { 'aiguillage-y': 2 } })
    expect(lot.length).toBeGreaterThan(0)
    for (const p of lot) expect(p.circuit.elements.filter((e) => e.piece === 'aiguillage-y')).toHaveLength(2)
    eprouver(lot, inv)
  })

  for (const [nom, inv, raison] of [
    ['une seule rampe', { ...RAILS, rampe: 1 }, 'un pont demande deux rampes : une qui monte et une qui descend.'],
    ['des rampes sans pilier ni tunnel', { ...RAILS, rampe: 2 }, 'un pont tient sur des piliers, et la caisse n’en a pas.'],
  ] as const) {
    it(`dit pourquoi les rampes restent : ${nom}`, () => {
      const lot = lots(inv, 1)[0]!
      expect(pasEmployees(lot.map((p) => p.circuit), cat, inv)).toEqual([{ id: 'rampe', raison }])
    })
  }
})
