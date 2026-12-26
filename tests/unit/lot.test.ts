import { describe, expect, it } from 'vitest'
import { catalogue, COTES_DEFAUT, indexer, inventaireDepuisCoffrets } from '../../src/domaine/pieces'
import { proposer } from '../../src/domaine/solveur'
import { compacter, relire } from '../../src/etat/lot'

const cat = indexer(catalogue(COTES_DEFAUT))
const lot = proposer(inventaireDepuisCoffrets({ 'lillabo-50': 1 }), cat, { graine: 1, essais: 800, nombre: 6, largeur: 40 }).map((p, i) => (i === 2 ? { ...p, dejaVue: true } : p))

describe('le lot d’idées gardé sur l’appareil', () => {
  it('revient tel qu’il était affiché, circuits redessinés d’après leur signature', () => {
    expect(lot.length).toBe(6)
    const garde = JSON.parse(JSON.stringify(compacter(lot)))
    expect(relire(garde)).toEqual(lot)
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
})
