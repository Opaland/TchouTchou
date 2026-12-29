/** Rien ne part avant l'enfant : ni le train gris, ni le temps compté (issues 912 et 720). */
import { describe, expect, it } from 'vitest'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { NIVEAUX } from '../../src/jeu/domaine/niveaux'
import { aiguillageBloque, avancer, basculer, commander, creerPartie, etoiles, inverser, rame, type Partie } from '../../src/jeu/domaine/partie'
import { aiguillages } from '../../src/jeu/domaine/reseau'
import { poseDuTrain } from '../../src/jeu/domaine/trains'
import { resoudre } from './jeu-pilote'

const cat = indexer(catalogue(COTES_DEFAUT))
const partie = (id: string) => creerPartie(NIVEAUX.find((n) => n.id === id)!, cat)
const durer = (p: Partie, s: number) => {
  for (let i = 0; i < s * 20; i++) avancer(p, 0.05)
}
const ou = (p: Partie) => {
  const { x, y } = poseDuTrain(p.reseau, rame(p, 'gris'), 0)
  return { x, y }
}

const GESTES: Array<[string, (p: Partie) => void]> = [
  ['basculer un aiguillage', (p) => basculer(p, 'p:avant')],
  ['« Doucement »', (p) => commander(p, 'rouge', 1)],
  ['« Vite »', (p) => commander(p, 'rouge', 3)],
  ['« Arrêt »', (p) => commander(p, 'rouge', -1)],
  ['« Demi-tour »', (p) => inverser(p, 'rouge')],
]

for (const id of ['train-lent', 'croisement']) {
  describe(`le premier geste, au niveau « ${id} »`, () => {
    it('le train gris et le temps attendent, aussi longtemps que l’enfant regarde', () => {
      const p = partie(id)
      const depart = ou(p)
      durer(p, 60)
      expect(p.commencee).toBe(false)
      expect(ou(p)).toEqual(depart)
      expect(p.temps).toBe(0)
      expect(p.boums).toBe(0)
    })

    for (const [nom, geste] of GESTES) {
      it(`${nom} fait partir le train gris et le temps`, () => {
        const p = partie(id)
        const depart = ou(p)
        durer(p, 5)
        geste(p)
        durer(p, 2)
        expect(p.commencee).toBe(true)
        expect(p.temps).toBeCloseTo(2, 5)
        expect(Math.hypot(ou(p).x - depart.x, ou(p).y - depart.y)).toBeGreaterThan(50)
      })
    }

    it('toucher un aiguillage qui n’existe pas, ou commander le train gris, n’est pas un geste', () => {
      const p = partie(id)
      expect(basculer(p, 'nulle-part')).toBe(false)
      commander(p, 'gris', 3)
      durer(p, 2)
      expect(p.commencee).toBe(false)
      expect(p.temps).toBe(0)
    })

    it('se réussit avec trois étoiles, même en démarrant après une longue lecture et par « Doucement »', () => {
      const p = partie(id)
      durer(p, 300)
      commander(p, 'rouge', 1)
      resoudre(p)
      expect({ gagnee: p.gagnee, boums: p.boums }).toEqual({ gagnee: true, boums: 0 })
      expect(etoiles(p)).toBe(3)
    })
  })
}

it('toucher l’aiguillage sous le train gris est refusé, mais le fait partir : sans cela, il y resterait pour toujours', () => {
  const p = partie('train-lent')
  const sousLeGris = aiguillages(p.reseau).find((a) => aiguillageBloque(p, a.id))!
  expect(sousLeGris).toBeDefined()
  const voie = p.aiguilles[sousLeGris.id]
  expect(basculer(p, sousLeGris.id)).toBe(false)
  expect(p.aiguilles[sousLeGris.id]).toBe(voie)
  expect(p.commencee).toBe(true)
  // Il finit par passer : attendre, comme l'écran le demande, suffit.
  for (let i = 0; i < 400 && aiguillageBloque(p, sousLeGris.id); i++) avancer(p, 0.05)
  expect(basculer(p, sousLeGris.id)).toBe(true)
})

it('ceux qui attendent devant un train déjà à quai montent sans attendre le premier geste', () => {
  const p = partie('chef-de-gare')
  durer(p, 1)
  expect(rame(p, 'bleu').aBord).toHaveLength(3)
  expect(p.temps).toBe(0)
})
