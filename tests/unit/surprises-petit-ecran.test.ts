import { describe, expect, it } from 'vitest'
import { bienVue, type Projection, type Rectangle } from '../../src/babylon/bien-vue'
import { bornes } from '../../src/babylon/solides'
import { surpriseEnPlace } from '../../src/babylon/surprises'
import { creerAlea } from '../../src/domaine/alea'
import { echantillonner, type Circuit } from '../../src/domaine/circuit'
import { placerCoffret } from '../../src/domaine/coffret'
import { placerDecor, type Decor } from '../../src/domaine/decor'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { placerSurprise, RAYON, type GenreSurprise } from '../../src/domaine/surprises'

/** Un téléphone debout (issue 1037) : les commandes relevées dans le navigateur, et le point de vue d'ouverture à quelques pixels près. */
const cat = indexer(catalogue(COTES_DEFAUT))
const OVALE: Circuit = { id: 't', nom: 't', elements: decoder('LGGGGLGGGG')! }
const decor = placerDecor(OVALE, cat, 40, 1, [])
const jouets = placerCoffret(OVALE, cat, 40, decor)
const cadre = (gauche: number, haut: number, droite: number, bas: number): Rectangle => ({ gauche, haut, droite, bas })
const RANGEES = [cadre(15, 9, 345, 69), cadre(9, 76, 166, 140), cadre(173, 76, 248, 140)]
const vue = (hauteur: number, origine: number, bas: number): { image: { largeur: number; hauteur: number }; commandes: Rectangle[]; projeter: Projection } => ({
  image: { largeur: 354, hauteur },
  commandes: [...RANGEES, cadre(9, bas, 216, bas + 30), cadre(9, bas + 39, 232, bas + 104), cadre(241, bas + 43, 309, bas + 104)],
  projeter: ([x, haut, z]) => ({ x: 106 + 0.529 * x - 0.121 * z - 0.054 * haut, y: origine + 0.05 * x + 0.347 * z - 0.41 * haut }),
})
const HAUT = vue(520, 300, 407)
const BAS = vue(376, 229, 263)
const tirer = (genre: GenreSurprise, v: typeof HAUT, graine: number) => placerSurprise(genre, OVALE, cat, 40, decor, jouets, creerAlea(graine), (s) => bienVue(s, v.image, v.commandes, v.projeter))
const GRAINES = Array.from({ length: 12 }, (_, i) => i)

describe('les surprises sur un téléphone', () => {
  it('l’arc-en-ciel vient, plus petit, posé dans l’herbe : entier, hors des boutons, jamais sur la voie ni sur un décor', () => {
    const venus = GRAINES.flatMap((g) => tirer('arc-en-ciel', HAUT, g) ?? [])
    expect(venus.length).toBeGreaterThan(8)
    const voie = echantillonner(OVALE, cat, 6)
    for (const s of venus) {
      expect(s.rayon).toBeGreaterThan(RAYON)
      expect(bienVue(s, HAUT.image, HAUT.commandes, HAUT.projeter)).toBe(true)
      for (const p of voie) expect(Math.hypot(p.x - s.x, p.y - s.y)).toBeGreaterThan(s.rayon + 20)
      for (const d of [...decor, ...jouets]) expect(Math.hypot(d.x - s.x, d.y - s.y), d.genre).toBeGreaterThan(s.rayon + d.rayon)
    }
  })

  it('sur un petit écran et un petit ovale, le robot vient aussi, un peu plus petit ; ailleurs il garde sa taille', () => {
    const venus = GRAINES.flatMap((g) => tirer('robot', BAS, g) ?? [])
    expect(venus.length).toBeGreaterThan(6)
    expect(Math.min(...venus.map((s) => s.rayon))).toBeLessThan(RAYON)
    for (const s of venus) {
      expect(s.rayon).toBeLessThanOrEqual(RAYON)
      // Ce qui est peint tient dans la place annoncée, posé sur l'herbe.
      const { min, max } = bornes(surpriseEnPlace(s))
      expect(Math.max(s.x - min[0], max[0] - s.x)).toBeLessThanOrEqual(s.rayon + 1e-6)
      expect(Math.abs(min[1])).toBeLessThan(1)
      expect(max[1]).toBeGreaterThan(s.rayon * 2)
    }
    for (const g of GRAINES) expect(placerSurprise('robot', OVALE, cat, 40, decor, jouets, creerAlea(g))!.rayon).toBe(RAYON)
  })

  it('un arc-en-ciel vu par la tranche ne compte pas comme vu', () => {
    const arc = { genre: 'arc-en-ciel' as const, x: 0, y: 0, cap: 0, rayon: 60 }
    const face: Projection = ([x, haut]) => ({ x: 200 + x, y: 200 - haut })
    expect(bienVue(arc, HAUT.image, [], face)).toBe(true)
    expect(bienVue(arc, HAUT.image, [], ([x, haut, z]) => ({ x: 200 + z + x * 0.1, y: 200 - haut }))).toBe(false)
  })

  it('à choisir, pas derrière un arbre ni une maison', () => {
    // Une rangée d'arbres dans l'ovale : sans précaution, une graine sur huit posait la surprise juste derrière.
    const voie = echantillonner(OVALE, cat, 6)
    const arbres = Array.from({ length: 10 }, (_, i): Decor => ({ genre: 'arbre', x: -240 + i * 60, y: 100, cap: 0, rayon: 20, variante: 0 }))
    const nus = arbres.filter((d) => voie.every((p) => Math.hypot(p.x - d.x, p.y - d.y) > 40))
    for (let g = 0; g < 24; g++) {
      const s = placerSurprise('ours', OVALE, cat, 40, nus, [], creerAlea(g))!
      expect(nus.some((d) => d.y < s.y && s.y - d.y < d.rayon + s.rayon + 40 && Math.abs(d.x - s.x) < d.rayon), `${g}`).toBe(false)
    }
  })
})
