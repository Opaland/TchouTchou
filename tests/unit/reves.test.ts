import { describe, expect, it } from 'vitest'
import { catalogue, COTES_BRIO, COTES_DEFAUT, indexer, type Inventaire } from '../../src/domaine/pieces'
import { classerReves, reves } from '../../src/domaine/reves'
import { degagement } from '../../src/domaine/equivalences'
import { defautsDeMontage, valider, TOLERANCE_DEFAUT } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))
const tout: Inventaire = Object.fromEntries(catalogue(COTES_DEFAUT).map((p) => [p.id, 99]))

describe('les circuits de rêve', () => {
  it('une grande caisse a des rêves à sa mesure, sans pièce d’un autre coffret (issue 802)', () => {
    const maison = ['courbe-grande', 'courbe-petite', 'droite-longue', 'droite-courte', 'rampe', 'pilier']
    const grands = reves(cat, COTES_DEFAUT.largeur).filter((r) => r.circuit.elements.every((e) => maison.includes(e.piece)))
    const tailles = grands.map((r) => r.circuit.elements.length).sort((a, b) => a - b)
    expect(tailles.filter((n) => n >= 60).length).toBeGreaterThanOrEqual(2)
    expect(tailles.at(-1)).toBeGreaterThanOrEqual(90)
  })

  it('tous se ferment avec les cotes de départ, quand on a les pièces', () => {
    const liste = reves(cat, COTES_DEFAUT.largeur)
    expect(liste.map((r) => r.cle)).toEqual(['pont', 'voyage', 'etoile', 'gare', 'promenade', 'passerelle', 'geant'])
    for (const r of liste) {
      expect(valider(r.circuit, cat, tout, { tol: TOLERANCE_DEFAUT, largeur: COTES_DEFAUT.largeur }).problemes).toEqual([])
    }
  })

  it('aucun n’est refusé au montage, ni ne serre une pièce qui dépasse du rail', () => {
    for (const { circuit } of reves(cat, COTES_DEFAUT.largeur)) {
      expect(defautsDeMontage(circuit, cat, COTES_DEFAUT.largeur)).toEqual([])
      const libre = degagement(circuit.elements, cat, COTES_DEFAUT.largeur)
      expect(circuit.elements.filter((e, i) => cat.get(e.piece)?.habit && !libre(i))).toEqual([])
    }
  })

  it('résistent à des rails mesurés à deux millimètres près', () => {
    for (const d of [-2, 2]) {
      const mesurees = { ...COTES_DEFAUT, droiteLongue: COTES_DEFAUT.droiteLongue + d }
      expect(reves(indexer(catalogue(mesurees)), mesurees.largeur)).toHaveLength(7)
    }
  })

  it('deux d’entre eux emploient des pièces que les coffrets proposés n’ont pas', () => {
    const speciales = ['grand-pont', 'pont-arcs', 'plaque-tournante', 'passage-a-niveau', 'clochette-brio']
    const avec = reves(cat, COTES_DEFAUT.largeur).filter((r) => r.circuit.elements.some((e) => speciales.includes(e.piece)))
    expect(avec.map((r) => r.cle)).toEqual(['etoile', 'gare'])
  })

  it('un rêve qui ne se refermerait pas avec les mesures de la famille n’est pas montré', () => {
    const brio = indexer(catalogue(COTES_BRIO))
    for (const r of reves(brio, COTES_BRIO.largeur)) {
      expect(valider(r.circuit, brio, tout, { tol: TOLERANCE_DEFAUT, largeur: COTES_BRIO.largeur }).ok).toBe(true)
    }
    expect(reves(brio, COTES_BRIO.largeur).length).toBeLessThan(6)
  })

  it('dit ce qui manque, piliers compris, et met en tête celui qui demande le moins', () => {
    const inv: Inventaire = { 'courbe-grande': 16, 'droite-longue': 8, 'droite-courte': 6, 'droite-72': 1, 'grand-pont': 1, 'pont-arcs': 1 }
    const classes = classerReves(reves(cat, COTES_DEFAUT.largeur), cat, inv)
    expect(classes[0]!.cle).toBe('etoile')
    expect(classes[0]!.manque).toEqual({ 'pont-arcs': 1 })
    const pont = classes.find((r) => r.cle === 'pont')!
    expect(pont.manque['rampe']).toBe(2)
    expect(pont.manque['pilier']).toBeGreaterThan(0)
    expect(classes.map((r) => Object.values(r.manque).reduce((a, b) => a + b, 0))).toEqual([...classes.map((r) => Object.values(r.manque).reduce((a, b) => a + b, 0))].sort((a, b) => a - b))
  })

  it('rien ne manque quand la caisse a tout', () => {
    expect(classerReves(reves(cat, COTES_DEFAUT.largeur), cat, tout).map((r) => r.manque)).toEqual(Array(7).fill({}))
  })
})
