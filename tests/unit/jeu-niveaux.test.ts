/**
 * Chaque niveau est réussi ici par un pilote qui n'a que les gestes du joueur : avancer, arrêter,
 * changer de sens, basculer un aiguillage. Un niveau impossible ne peut pas partir en ligne.
 */
import { describe, expect, it } from 'vitest'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { NIVEAUX } from '../../src/jeu/domaine/niveaux'
import { etoiles, type Partie } from '../../src/jeu/domaine/partie'
import { creerPartie } from '../../src/jeu/domaine/partie'
import { resoudre } from './jeu-pilote'

const cat = indexer(catalogue(COTES_DEFAUT))

describe('chaque niveau se réussit', () => {
  for (const n of NIVEAUX) {
    it(`${n.id} : avec trois étoiles`, () => {
      const p: Partie = creerPartie(n, cat)
      resoudre(p)
      expect({ gagnee: p.gagnee, boums: p.boums, temps: Math.round(p.temps) }).toMatchObject({ gagnee: true, boums: 0 })
      expect(etoiles(p)).toBe(3)
    })
  }
})
