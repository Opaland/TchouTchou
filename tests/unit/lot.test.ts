import { describe, expect, it } from 'vitest'
import { catalogue, COTES_DEFAUT, indexer, COTES_BRIO } from '../../src/domaine/pieces'
import { proposer } from '../../src/domaine/solveur'
import { compacter, relire } from '../../src/etat/lot'
import { useMagasin } from '../../src/etat/magasin'

const cat = indexer(catalogue(COTES_DEFAUT))
const lot = proposer({ 'courbe-grande': 10, 'courbe-petite': 10, 'droite-longue': 5, 'droite-courte': 5 }, cat, { graine: 1, essais: 800, nombre: 6, largeur: 40 }).map((p, i) => (i === 2 ? { ...p, dejaVue: true } : p))

describe('le lot d’idées gardé sur l’appareil', () => {
  it('revient tel qu’il était affiché, circuits redessinés d’après leur signature', () => {
    expect(lot.length).toBe(6)
    const garde = JSON.parse(JSON.stringify(compacter(lot)))
    expect(relire(garde)).toEqual(lot)
  })

  it('garde aussi un lot qui emploie les pièces de la maison : passage à niveau, aiguillage, clochette', () => {
    const caisse = { 'courbe-grande': 12, 'droite-longue': 6, 'droite-courte': 2, 'passage-a-niveau': 1, 'aiguillage-gauche': 1, 'clochette-brio': 1, 'droite-72': 3 }
    const maison = proposer(caisse, cat, { graine: 1, essais: 800, nombre: 6, largeur: 40, voulu: { 'passage-a-niveau': 1 } })
    expect(maison.length).toBeGreaterThan(0)
    expect(maison.every((p) => p.circuit.elements.some((e) => e.piece === 'passage-a-niveau'))).toBe(true)
    expect(relire(JSON.parse(JSON.stringify(compacter(maison))))).toEqual(maison)
  })

  it('ne garde de chaque circuit que son nom, sa signature et la suite de ses pièces', () => {
    const garde = compacter(lot)!
    expect(Object.keys(garde[0]!.circuit).sort()).toEqual(['id', 'nom', 'suite'])
    expect(compacter(null)).toBeNull()
  })

  it('au moindre doute, rien n’est repris : les idées seront recalculées', () => {
    const garde = () => JSON.parse(JSON.stringify(compacter(lot))) as Array<Record<string, unknown>>
    const abime = (change: (l: Array<Record<string, unknown>>) => unknown) => {
      const l = garde()
      return relire(change(l) ?? l)
    }
    expect(relire(null)).toBeNull()
    expect(relire('lot')).toBeNull()
    expect(relire([])).toBeNull()
    expect(abime((l) => [...l, ...l, ...l])).toBeNull()
    expect(abime((l) => void (l[0]!.circuit = { id: '<script>', nom: 'x', suite: 'GGGGGGGG' }))).toBeNull()
    expect(abime((l) => void (l[1]!.circuit = { id: 'GGGGGGGG', suite: 'GGGGGGGG' }))).toBeNull()
    expect(abime((l) => void (l[1]!.circuit = { id: 'GGGGGGGG', nom: 'x', suite: 'GGGG' }))).toBeNull()
    expect(abime((l) => void (l[1]!.difficulte = 4))).toBeNull()
    expect(abime((l) => void (l[1]!.rails = 'beaucoup'))).toBeNull()
    expect(abime((l) => void (l[1]!.emprise = { largeur: 10 }))).toBeNull()
    expect(abime((l) => void (l[1]!.restantes = { 'droite-longue': 'deux' }))).toBeNull()
    expect(abime((l) => void delete l[3]!.etiquette)).toBeNull()
  })

  it('un lot calculé avec les anciennes cotes de départ ne se remontre pas : il est recherché de nouveau', () => {
    const lire = (cotes: object, plus: object = {}) => {
      const lu = { cotes, lot: compacter(lot), dejaVus: lot.map((p) => p.circuit.id), recentes: ['papillon'], ...plus }
      return useMagasin.persist.getOptions().merge!(lu, useMagasin.getState()) as ReturnType<typeof useMagasin.getState>
    }
    expect(lire(COTES_DEFAUT).propositions).toHaveLength(6)
    expect(lire(COTES_BRIO, { cotesRevues: true }).propositions).toHaveLength(6)
    const migre = lire(COTES_BRIO)
    expect(migre.propositions).toBeNull()
    expect([migre.dejaVus, migre.recentes]).toEqual([[], []])
  })
})
