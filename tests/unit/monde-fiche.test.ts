import { describe, expect, it } from 'vitest'
import { longueurTotale, type Circuit } from '../../src/domaine/circuit'
import { LOCOMOTIVES } from '../../src/domaine/locomotives'
import { decoder } from '../../src/domaine/partage'
import { branches } from '../../src/domaine/decor'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { mondeFiche, siegesDessines, type ChoixFamille } from '../../src/jeu/domaine/monde-fiche'
import { niveauLibre } from '../../src/jeu/domaine/niveaux'
import { avancer, creerPartie } from '../../src/jeu/domaine/partie'
import { aller } from './jeu-pilote'
import type { DecorPose } from '../../src/domaine/decor-pose'

const cat = indexer(catalogue(COTES_DEFAUT))
const circuit = (code: string): Circuit => ({ id: code, nom: 'essai', elements: decoder(code)! })
const grand = circuit('GGGGYyPKAMNLLLGGGGOFHQVVVL')
const rond: Circuit = { id: 'r', nom: 'r', elements: Array.from({ length: 8 }, () => ({ piece: 'courbe-grande', sens: 1 as const })) }
const pose: DecorPose = { genre: 'arbre', x: 300, y: 200, variante: 1 }
const choix = (c: Circuit, plus: Partial<ChoixFamille> = {}): ChoixFamille => ({
  origine: c,
  decors: [],
  caisse: { pilier: 4, tunnel: 2 },
  tunnels: 1,
  materiel: { locomotive: 1, wagon: 2, voiture: 1 },
  modele: 'diesel',
  melodie: null,
  ...plus,
})
const monde = (c: Circuit, plus?: Partial<ChoixFamille>) => mondeFiche(c, cat, COTES_DEFAUT.largeur, choix(c, plus))

describe('le circuit de la famille dans le jeu', () => {
  it('annonce ce qui est posé, à sa place, et le garde dans le pays', () => {
    const m = monde(grand, { decors: [pose] })
    const arbres = [...m.annonces].filter((d) => d.genre === 'arbre')
    expect(arbres).toHaveLength(1)
    expect(Math.hypot(arbres[0]!.x - 300, arbres[0]!.y - 200)).toBeLessThan(2)
    expect(m.pays).toContain(arbres[0])
  })

  it('arrête le train à la gare de la fiche, et met la seconde en face sans rien recouvrir', () => {
    const m = monde(grand, { decors: [pose] })
    const tour = longueurTotale(grand, cat)
    const ecart = Math.abs(m.plage - m.ville)
    expect(Math.min(ecart, tour - ecart)).toBeGreaterThan(tour / 4 - 1)
    const g = m.secondeGare!
    for (const d of [...m.pays, ...m.jouets]) expect(Math.hypot(d.x - g.x, d.y - g.y)).toBeGreaterThanOrEqual(g.rayon + d.rayon - 1)
  })

  it('attelle les wagons de « Mes rails » derrière la locomotive choisie', () => {
    expect(monde(grand).train).toEqual(['locomotive', 'wagon', 'wagon', 'voiture'])
    expect(monde(grand, { modele: 'autorail' }).train).toEqual(['locomotive'])
  })

  it('reste jouable avec chaque locomotive sur le plus petit rond', () => {
    for (const { id: modele } of LOCOMOTIVES) {
      const m = monde(rond, { modele, materiel: { locomotive: 1, wagon: 6, voiture: 6 } })
      expect(() => creerPartie(niveauLibre(rond, true, longueurTotale(rond, cat), m), cat)).not.toThrow()
    }
  })
})

describe('le départ sur le circuit de la famille', () => {
  it('ne se fait jamais à quai : personne ne monte avant d’avoir roulé', () => {
    const tour = longueurTotale(grand, cat)
    for (let ville = 0; ville < tour; ville += tour / 12) {
      const p = creerPartie(niveauLibre(grand, false, tour, { ville, plage: (ville + tour / 2) % tour, train: ['locomotive', 'wagon', 'wagon', 'voiture'] }), cat)
      for (let i = 0; i < 20; i++) avancer(p, 0.05)
      expect(p.rames[0]!.aBord, `gare à ${Math.round(ville)} mm`).toHaveLength(0)
    }
  })
})

describe('la partie sur le circuit de la famille', () => {
  it('se gagne où que soit la gare de la fiche, raccord du tour compris, avec ou sans wagon', () => {
    const tour = longueurTotale(grand, cat)
    for (const train of [['locomotive', 'wagon', 'wagon', 'voiture'], ['locomotive']])
      for (const ville of [0, 40, tour / 3, tour - 40]) {
        const p = creerPartie(niveauLibre(grand, false, tour, { ville, plage: (ville + tour / 2) % tour, train }), cat)
        for (let i = 0; i < 6 && !p.gagnee; i++) aller(p, 'rouge', i % 2 ? 'plage' : 'ville')
        expect(p.gagnee, `${train.length} véhicule(s), gare à ${Math.round(ville)} mm`).toBe(true)
        expect(p.boums).toBe(0)
      }
  })
})

describe('ce que la revue a trouvé', () => {
  const six = { locomotive: 1, wagon: 3, voiture: 3 }
  const petit = circuit('GGGGGGGG')

  it('garde tous les wagons de la fiche sur un petit rond', () => {
    const m = monde(petit, { materiel: six })
    expect(m.train).toEqual(['locomotive', 'wagon', 'wagon', 'wagon', 'voiture', 'voiture', 'voiture'])
  })

  it('ne se heurte pas au départ avec ce long train et le train gris', () => {
    const m = monde(petit, { materiel: six })
    const p = creerPartie(niveauLibre(petit, true, longueurTotale(petit, cat), m), cat)
    for (let i = 0; i < 40; i++) avancer(p, 0.05)
    expect(p.boums).toBe(0)
    expect(p.rames[0]!.aBord).toHaveLength(0)
  })

  it('se gagne avec ce long train sur ce petit rond', () => {
    const m = monde(petit, { materiel: six })
    const p = creerPartie(niveauLibre(petit, false, longueurTotale(petit, cat), m), cat)
    for (let i = 0; i < 6 && !p.gagnee; i++) aller(p, 'rouge', i % 2 ? 'plage' : 'ville')
    expect(p.gagnee).toBe(true)
    expect(p.boums).toBe(0)
  })

  it('ne met pas la seconde gare sur la branche d’un aiguillage', () => {
    const temoin = circuit('LGGYGGPPGGyGG')
    const g = monde(temoin).secondeGare
    for (const q of g ? branches(temoin, cat) : []) expect(Math.hypot(q.x - g!.x, q.y - g!.y)).toBeGreaterThanOrEqual(g!.rayon + COTES_DEFAUT.largeur / 2)
  })

  it('ne dessine personne sur la locomotive seule d’un niveau', () => {
    expect(siegesDessines('locomotive', 1, false)).toBe(0)
    expect(siegesDessines('locomotive', 1, true)).toBe(2)
    expect(siegesDessines('wagon', 2, false)).toBe(4)
  })
})
