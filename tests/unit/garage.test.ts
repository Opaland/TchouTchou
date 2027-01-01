import { describe, expect, it } from 'vitest'
import type { Circuit, Element } from '../../src/domaine/circuit'
import { garagePossible, voieDeGarage } from '../../src/domaine/garage'
import { emprise } from '../../src/domaine/circuit'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { proposer } from '../../src/domaine/solveur'
import { restantes, TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
const virages: Element[] = Array.from({ length: 4 }, () => ({ piece: 'courbe-grande', sens: 1 as const }))
/** Un ovale qui tourne à gauche, l'aiguillage en bas face à une droite courte. */
const ovale = (aiguillage: string): Circuit => ({ id: 'o', nom: 'o', elements: [{ piece: aiguillage }, ...virages, { piece: 'droite-courte' }, ...virages] })
const RESTE = { 'droite-longue': 1, 'droite-courte': 1, 'courbe-grande': 1, rampe: 1, pilier: 1 }
const noms = (e: Element[]) => e.map((x) => `${x.piece}${x.sens === undefined ? '' : x.sens > 0 ? '+' : '-'}`)

describe('voie de garage (issue 84)', () => {
  it('part de la sortie libre, vers l’extérieur, se redresse et finit par une rampe portée', () => {
    const g = voieDeGarage(ovale('aiguillage-droit'), cat, RESTE)!
    expect(g.aiguillage).toBe(0)
    expect(g.cote).toBe('droite')
    // À droite de la marche, la branche part à droite ; la contre-courbe la remet le long de la voie.
    expect(noms(g.elements)).toEqual(['courbe-grande+', 'droite-longue', 'rampe+'])
    expect(g.appui).toBe('pilier')
    expect(g.besoin).toEqual({ 'courbe-grande': 1, 'droite-longue': 1, rampe: 1, pilier: 1 })
    expect(g.depart.y).toBeLessThan(-40)
    expect(g.fin.cap).toBeCloseTo(0, 5)
    expect(g.fin.z).toBeCloseTo(COTES_DEFAUT.hauteurPont, 5)
  })

  it('sans courbe de reste, la voie part de biais ; le tunnel libre porte la rampe', () => {
    const g = voieDeGarage(ovale('aiguillage-droit'), cat, { 'droite-courte': 1, rampe: 1, tunnel: 1 })!
    expect(noms(g.elements)).toEqual(['droite-courte', 'rampe+'])
    expect(g.appui).toBe('tunnel')
  })

  it.each([
    ['rampe', { 'droite-longue': 1, pilier: 1 }],
    ['droite où garer un wagon', { rampe: 1, pilier: 1, 'courbe-grande': 1 }],
    ['rien pour porter la rampe', { rampe: 1, 'droite-longue': 1 }],
  ])('sans %s, pas de voie de garage', (_, reste) => {
    expect(voieDeGarage(ovale('aiguillage-droit'), cat, reste)).toBeNull()
  })

  it('sans aiguillage, ou quand la voie tomberait sur le circuit, rien', () => {
    expect(voieDeGarage(ovale('droite-courte'), cat, RESTE)).toBeNull()
    // À gauche d’un petit ovale qui tourne à gauche : la branche rentre à l’intérieur, où il n’y a pas la place.
    expect(voieDeGarage(ovale('aiguillage-gauche'), cat, RESTE)).toBeNull()
  })

  it('un aiguillage en hauteur ne porte pas de voie de garage : elle serait en l’air, sur un seul pilier compté', () => {
    const haut: Circuit = { id: 'h', nom: 'h', elements: [{ piece: 'rampe', sens: 1 }, { piece: 'aiguillage-droit' }, { piece: 'rampe', sens: -1 }, ...virages, { piece: 'droite-longue' }, { piece: 'droite-longue' }, { piece: 'droite-longue' }, ...virages] }
    expect(voieDeGarage(haut, cat, RESTE)).toBeNull()
  })

  describe('avec « Ma pièce »', () => {
    const c = ovale('aiguillage-droit')
    const e = emprise(c, cat)
    // Juste la place du circuit, sans rien autour.
    const juste = { largeur: Math.ceil(e.largeur) + 20, profondeur: Math.ceil(e.profondeur) + 20 }

    it('la voie qui sortirait des murs n’est pas proposée', () => {
      expect(voieDeGarage(c, cat, RESTE, 40, { largeur: 6000, profondeur: 6000, meubles: [] })).not.toBeNull()
      expect(voieDeGarage(c, cat, RESTE, 40, { ...juste, meubles: [] })).toBeNull()
    })

    it('ni celle qui traverserait un meuble', () => {
      const meuble = (id: string, x: number, y: number, largeur: number, profondeur: number) => ({ id, genre: 'autre' as const, x, y, largeur, profondeur })
      // Un coin libre de la taille du circuit, des meubles partout ailleurs.
      const meubles = [meuble('m1', juste.largeur, 0, 6000 - juste.largeur, 6000), meuble('m2', 0, juste.profondeur, juste.largeur, 6000 - juste.profondeur)]
      expect(voieDeGarage(c, cat, RESTE, 40, { largeur: 6000, profondeur: 6000, meubles })).toBeNull()
    })
  })

  it('la caisse : un aiguillage, une rampe, une droite et de quoi porter la rampe', () => {
    const base = { 'aiguillage-droit': 1, rampe: 1, 'droite-courte': 1, pilier: 1 }
    expect(garagePossible(base)).toBe(true)
    for (const id of Object.keys(base)) expect(garagePossible({ ...base, [id]: 0 })).toBe(false)
  })
})

describe('les idées « avec une voie de garage »', () => {
  const inv = { 'courbe-grande': 12, 'droite-longue': 4, 'droite-courte': 2, rampe: 2, pilier: 2, 'aiguillage-droit': 1 }
  const opt = { graine: 1, essais: 800, nombre: 6, largeur: 40 }

  it('chaque idée a la place et les pièces pour sa voie de garage, prises dans la caisse', () => {
    const lot = proposer(inv, cat, { ...opt, garage: true })
    expect(lot.length).toBeGreaterThan(0)
    for (const p of lot) {
      expect(valider(p.circuit, cat, inv, { tol: TOLERANCE_DEFAUT, largeur: 40 }).ok).toBe(true)
      expect(voieDeGarage(p.circuit, cat, restantes(p.circuit, cat, inv))).not.toBeNull()
      expect(p.restantes).toEqual(restantes(p.circuit, cat, inv))
    }
  })

  it('caisse insuffisante : rien, sans chercher', () => {
    expect(proposer({ ...inv, 'aiguillage-droit': 0 }, cat, { ...opt, garage: true })).toEqual([])
  })
})
