import { describe, expect, it } from 'vitest'
import { longueurTotale, type Circuit } from '../../src/domaine/circuit'
import { catalogue, COFFRET_ESSAI, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { depuisFragment } from '../../src/domaine/partage'
import { proposer } from '../../src/domaine/solveur'
import { defautsDeMontage, TOLERANCE_DEFAUT } from '../../src/domaine/validation'
import { niveauLibre } from '../../src/jeu/domaine/niveaux'
import { creerPartie } from '../../src/jeu/domaine/partie'
import { jouable, refusDeJouer } from '../../src/jeu/domaine/libre'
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

  it('refuse un circuit qui se ferme mais se recoupe à plat', () => {
    // Un huit : au croisement, deux trains du même tronçon se traverseraient sans « Boum ! ».
    const boucle = (sens: 1 | -1) => Array.from({ length: 6 }, () => ({ piece: 'courbe-grande', sens }))
    const droites = [{ piece: 'droite-longue' }, { piece: 'droite-longue' }]
    const huit: Circuit = { id: 'h', nom: 'Huit', elements: [...droites, ...boucle(1), ...droites, ...boucle(-1)] }
    expect(defautsDeMontage(huit, cat, COTES_DEFAUT.largeur).map((d) => d.code)).toEqual(['croisement'])
    expect(jouable(huit, cat)).toBe(false)
  })

  it('dit pourquoi il refuse, en dix mots au plus', () => {
    const G = { piece: 'courbe-grande', sens: 1 as const }
    const L = { piece: 'droite-longue' }
    const huit: Circuit['elements'] = [L, L, ...Array(6).fill(G), L, L, ...Array(6).fill({ piece: 'courbe-grande', sens: -1 })]
    // Un rond de rails mesurés tout petits : il se ferme, mais le train se mordrait la queue.
    const petit: Circuit['elements'] = Array(8).fill(G)
    const catMini = indexer(catalogue({ ...COTES_DEFAUT, rayon: 100 }))
    // Deux droites courtes en face d'une longue, 8 mm plus courtes au dernier chiffre près : la fiche arrondit, le jeu non.
    const C = { piece: 'droite-courte' }
    const catCourt = indexer(catalogue({ ...COTES_DEFAUT, droiteCourte: COTES_DEFAUT.droiteLongue / 2 - 4.0000004 }))
    const lire = (lettres: string) => depuisFragment(`#circuit=${lettres}`)!.elements
    const cas: Array<[Circuit['elements'], typeof cat, string]> = [
      [[L, L], cat, 'Le circuit ne se ferme pas.'],
      [huit, cat, 'Deux rails se croisent sans pont.'],
      [petit, catMini, 'Circuit trop petit pour le train.'],
      // L'appui du pont tombe au ras de la voie du dessous ; des courbes entre deux rampes seraient en l'air.
      [lire('LLGGCCCGGGGLLMNCCCDDDDLLDD'), cat, 'Un pilier du pont barre la voie.'],
      [lire('MGGGGNMGGGGN'), cat, 'La hauteur d’un rail est impossible.'],
      [[...Array(4).fill(G), L, ...Array(4).fill(G), C, C], catCourt, 'Deux rails se raccordent mal.'],
    ]
    for (const [elements, catalogueDuCas, phrase] of cas) {
      const refus = refusDeJouer({ id: 'c', nom: 'c', elements }, catalogueDuCas)
      expect(refus).toBe(phrase)
      expect(refus!.split(/\s+/).length).toBeLessThanOrEqual(10)
    }
    expect(refusDeJouer(idees()[0]!, cat)).toBeNull()
  })
})
