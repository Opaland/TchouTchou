import { describe, expect, it } from 'vitest'
import { longueurTotale, type Circuit } from '../../src/domaine/circuit'
import { catalogue, COFFRET_ESSAI, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { proposer } from '../../src/domaine/solveur'
import { TOLERANCE_DEFAUT } from '../../src/domaine/validation'
import { niveauLibre } from '../../src/jeu/domaine/niveaux'
import { creerPartie } from '../../src/jeu/domaine/partie'
import { jouable } from '../../src/jeu/domaine/libre'
import { aller } from './jeu-pilote'

const cat = indexer(catalogue(COTES_DEFAUT))
const idees = () => proposer({ ...COFFRET_ESSAI.contenu }, cat, { graine: 1, essais: 2500, nombre: 6, tol: TOLERANCE_DEFAUT, largeur: COTES_DEFAUT.largeur }).map((p) => p.circuit)

describe('le jeu libre', () => {
  it('accepte les circuits proposés par l’application', () => {
    const lot = idees()
    expect(lot.length).toBeGreaterThan(2)
    for (const c of lot) expect(jouable(c, cat), c.nom).toBe(true)
  })

  it('se réussit sur un circuit proposé', () => {
    const c = idees()[0]!
    const p = creerPartie(niveauLibre(c, false, longueurTotale(c, cat)), cat)
    for (const g of ['ville', 'plage', 'ville']) aller(p, 'rouge', g)
    expect(p.gagnee).toBe(true)
    expect(p.boums).toBe(0)
  })

  it('refuse un circuit ouvert ou trop court pour le train', () => {
    const ouvert: Circuit = { id: 'o', nom: 'o', elements: [{ piece: 'droite-longue' }, { piece: 'droite-longue' }] }
    expect(jouable(ouvert, cat)).toBe(false)
    expect(jouable({ id: 'v', nom: 'v', elements: [] }, cat)).toBe(false)
  })
})
