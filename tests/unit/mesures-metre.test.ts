import { describe, expect, it } from 'vitest'
import { compter } from '../../src/domaine/circuit'
import { depuisLienCaisse, versLienCaisse } from '../../src/domaine/lien-caisse'
import { catalogue, COTES_DEFAUT, indexer, longueurAffichee, RANGEMENT, totalVoie } from '../../src/domaine/pieces'
import { proposer } from '../../src/domaine/solveur'
import { TOLERANCE_DEFAUT, valider } from '../../src/domaine/validation'

const cat = indexer(catalogue(COTES_DEFAUT))

describe('les longueurs relevées au mètre le 27/12/2026', () => {
  it.each([
    ['droite-240', 240],
    ['droite-108', 100],
    ['droite-72', 50],
    ['droite-54-trous', 50],
    ['droite-54-tenons', 50],
    ['clochette-brio', 50],
    ['passage-a-niveau', 100],
    ['grand-pont', 240],
  ])('%s fait %i mm', (id, longueur) => {
    expect(cat.get(id)?.longueur).toBe(longueur)
  })

  it('la droite de 24 cm se compte, rangée en tête des droites, parmi les rails', () => {
    const droite = cat.get('droite-240')!
    expect(RANGEMENT[0]!.pieces[0]).toBe('droite-240')
    expect(droite.voie).toBe(true)
    expect(longueurAffichee(droite)).toBe('environ 24 cm')
    expect(totalVoie({ 'droite-240': 3 }, cat)).toBe(3)
  })

  // 100 + 50 font 150 pour une courte de 146 ; 100 + 100 font 200 pour une longue de 205.
  it.each(['droite-108', 'droite-72'])('les idées emploient encore la %s, et chaque circuit ferme', (id) => {
    const inv = { 'courbe-grande': 20, 'droite-longue': 2, 'droite-108': 8, 'droite-72': 8 }
    const idees = proposer(inv, cat, { graine: 1, essais: 1200, nombre: 6, largeur: 40, voulu: { [id]: 2 } })
    expect(idees.length).toBeGreaterThan(0)
    for (const idee of idees) {
      expect(compter(idee.circuit)[id]).toBeGreaterThanOrEqual(2)
      expect(valider(idee.circuit, cat, inv, { tol: TOLERANCE_DEFAUT, largeur: 40 }).problemes).toEqual([])
    }
  })
})

describe('le lien qui remplit « Mes rails »', () => {
  const caisse = { inventaire: { 'courbe-grande': 12, 'droite-240': 3, tunnel: 2 }, materiel: { locomotive: 1 } }

  it('rend la caisse qu’on y a mise', () => {
    expect(depuisLienCaisse(versLienCaisse(caisse))).toEqual(caisse)
  })

  it('borne les nombres et oublie les pièces inconnues', () => {
    expect(depuisLienCaisse('#caisse=courbe-grande.5000,licorne.3,rampe.0,pilier.x&trains=locomotive.500,avion.1')).toEqual({
      inventaire: { 'courbe-grande': 999 },
      materiel: { locomotive: 99 },
      illisibles: 3,
    })
  })

  it.each(['', '#circuit=GGGG', '#caisse=', '#caisse=licorne.3'])('ne lit rien dans « %s »', (fragment) => {
    expect(depuisLienCaisse(fragment)).toBeNull()
  })
})
