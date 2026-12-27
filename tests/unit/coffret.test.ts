import { describe, expect, it } from 'vitest'
import { avancerPartiel, echantillonner, tracer, type Circuit, type Element } from '../../src/domaine/circuit'
import { placerCoffret, type GenreJouet } from '../../src/domaine/coffret'
import { placerDecor, type Decor } from '../../src/domaine/decor'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'

const cat = indexer(catalogue(COTES_DEFAUT))
const G: Element = { piece: 'courbe-grande', sens: 1 }
const D: Element = { piece: 'courbe-grande', sens: -1 }
const L: Element = { piece: 'droite-longue' }
const C: Element = { piece: 'droite-courte' }
const M: Element = { piece: 'rampe', sens: 1 }
const N: Element = { piece: 'rampe', sens: -1 }
const P: Element = { piece: 'passage-a-niveau' }
const A: Element = { piece: 'aiguillage-gauche' }
const circuit = (elements: Element[]): Circuit => ({ id: 't', nom: 't', elements })
const boucle = (c: Element) => [c, c, C, c, c, C, c, c]
const CIRCUITS = {
  'huit à pont': circuit([M, L, N, ...boucle(D), L, L, L, ...boucle(G)]),
  ovale: circuit([G, G, G, G, L, L, G, G, G, G, L, L]),
  cercle: circuit(Array<Element>(8).fill(G)),
  'ovale à passage à niveau et aiguillage': circuit([G, G, G, G, P, L, G, G, G, G, A, L]),
  épingle: circuit([L, L, L, L, L, L, G, G, G, G, G, D, G, D, G, D, L, L, L]),
}
/** La place que prend vraiment au sol ce qui est dessiné : la gare et la ferme débordent du rond annoncé. */
const place = (d: Decor) => (d.genre === 'gare' ? 84 : d.genre === 'ferme' ? 82 : d.rayon)

describe('les jouets du coffret de décor', () => {
  for (const [nom, c] of Object.entries(CIRCUITS)) {
    const decor = placerDecor(c, cat, 40)
    const jouets = placerCoffret(c, cat, 40, decor)

    it(`${nom} : aucun jouet sur les rails, le pont ni les pièces qui débordent`, () => {
      const voie = echantillonner(c, cat, 4)
      const { poses } = tracer(c, cat)
      expect(jouets.length).toBeGreaterThan(8)
      for (const j of jouets) {
        const proche = Math.min(...voie.map((p) => Math.hypot(p.x - j.x, p.y - j.y)))
        expect(proche, `${j.genre} sur la voie`).toBeGreaterThanOrEqual(j.rayon + 20)
        c.elements.forEach((el, i) => {
          if (!cat.get(el.piece)?.habit) return
          // La route et les barrières du passage vont à 72 mm de l'axe, de chaque côté de la pièce.
          const m = avancerPartiel(poses[i]!, el, cat, 0.5)
          expect(Math.hypot(m.x - j.x, m.y - j.y), `${j.genre} sur ${el.piece}`).toBeGreaterThanOrEqual(j.rayon + (cat.get(el.piece)!.longueur ?? 0) * 0.7)
        })
      }
    })

    it(`${nom} : ni dans la gare, la ferme, le tunnel et le reste, ni les uns dans les autres`, () => {
      jouets.forEach((j, i) => {
        for (const d of decor) expect(Math.hypot(d.x - j.x, d.y - j.y), `${j.genre} / ${d.genre}`).toBeGreaterThanOrEqual(j.rayon + place(d) - 0.001)
        for (const k of jouets.slice(i + 1)) expect(Math.hypot(k.x - j.x, k.y - j.y), `${j.genre} / ${k.genre}`).toBeGreaterThanOrEqual(j.rayon + k.rayon - 0.001)
      })
    })

    it(`${nom} : aucun jouet juste devant la gare, la ferme, le moulin ou l’étang`, () => {
      for (const d of decor.filter((d) => ['gare', 'ferme', 'moulin', 'etang'].includes(d.genre)))
        for (const j of jouets) expect(Math.abs(d.x - j.x) < d.rayon * 0.6 + j.rayon && d.y > j.y && d.y - j.y < d.rayon + 130, `${j.genre} devant ${d.genre}`).toBe(false)
    })
  }

  it('rien de haut juste devant la voie : ni la grue ni l’église ne la cachent', () => {
    for (const [nom, c] of Object.entries(CIRCUITS)) {
      const voie = echantillonner(c, cat, 4)
      // La vue s'ouvre du côté des y négatifs : un grand jouet placé là cache la voie qui est derrière lui.
      for (const j of placerCoffret(c, cat, 40, placerDecor(c, cat, 40)).filter((j) => j.genre === 'grue' || j.genre === 'eglise'))
        expect(voie.some((p) => Math.abs(p.x - j.x) < j.rayon && p.y > j.y && p.y - j.y < j.rayon + 100), `${nom} : ${j.genre}`).toBe(false)
    }
  })

  it('de quoi rêver : grue, véhicules, personnages, maisons et arbres sur les circuits courants', () => {
    const attendus: GenreJouet[] = ['grue', 'eglise', 'boutique', 'voiture', 'camion', 'bus', 'pompiers', 'promeneurs', 'sapin', 'boule']
    for (const c of [CIRCUITS['huit à pont'], CIRCUITS.ovale]) {
      const genres = new Set(placerCoffret(c, cat, 40, placerDecor(c, cat, 40)).map((j) => j.genre))
      for (const g of attendus) expect(genres.has(g), g).toBe(true)
    }
  })

  it('les mêmes jouets aux mêmes places à chaque ouverture, et rien sans voie', () => {
    const c = CIRCUITS.ovale
    const decor = placerDecor(c, cat, 40)
    expect(placerCoffret(c, cat, 40, decor)).toEqual(placerCoffret(c, cat, 40, decor))
    expect(placerCoffret(circuit([]), cat, 40, [])).toEqual([])
  })
})
