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

/** `lance` : le geste fait rouler le train de l'enfant, et le temps compté part avec lui. */
const GESTES: Array<[string, lance: boolean, (p: Partie) => void]> = [
  ['basculer un aiguillage', false, (p) => basculer(p, 'p:avant')],
  ['« Doucement »', true, (p) => commander(p, 'rouge', 1)],
  ['« Vite »', true, (p) => commander(p, 'rouge', 3)],
  ['« Demi-tour »', false, (p) => inverser(p, 'rouge')],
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

    for (const [nom, lance, geste] of GESTES) {
      it(`${nom} fait partir le train gris${lance ? ' et le temps' : ', mais pas encore le temps'}`, () => {
        const p = partie(id)
        const depart = ou(p)
        durer(p, 5)
        geste(p)
        durer(p, 2)
        expect(p.commencee).toBe(true)
        expect(p.temps).toBeCloseTo(lance ? 2 : 0, 5)
        expect(p.enRoute).toBe(lance)
        expect(Math.hypot(ou(p).x - depart.x, ou(p).y - depart.y)).toBeGreaterThan(50)
      })
    }

    it('« Arrêt », sur un train qui n’est jamais parti, n’est pas un premier geste', () => {
      const p = partie(id)
      const depart = ou(p)
      commander(p, 'rouge', -1)
      durer(p, 5)
      expect(p.commencee).toBe(false)
      expect(ou(p)).toEqual(depart)
    })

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

it('au niveau 4, suivre la consigne ne coûte rien : le temps attend que le train parte, puis court même à l’arrêt', () => {
  const p = partie('aiguillage')
  expect(p.niveau.dAbord).toBe(aiguillages(p.reseau)[0]!.id)
  basculer(p, p.niveau.dAbord!)
  durer(p, 200)
  expect(p.temps).toBe(0)
  commander(p, 'rouge', 1)
  durer(p, 1)
  commander(p, 'rouge', -1)
  durer(p, 9)
  expect(p.temps).toBeCloseTo(10, 5)
  resoudre(p)
  expect(etoiles(p)).toBe(3)
})
