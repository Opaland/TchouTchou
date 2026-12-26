import { describe, expect, it } from 'vitest'
import { echantillonner, type Circuit, type Element } from '../../src/domaine/circuit'
import { placerDecor } from '../../src/domaine/decor'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'

const cat = indexer(catalogue(COTES_DEFAUT))
const G: Element = { piece: 'courbe-grande', sens: 1 }
const D: Element = { piece: 'courbe-grande', sens: -1 }
const L: Element = { piece: 'droite-longue' }
const C: Element = { piece: 'droite-courte' }
const M: Element = { piece: 'rampe', sens: 1 }
const N: Element = { piece: 'rampe', sens: -1 }
const circuit = (elements: Element[]): Circuit => ({ id: 't', nom: 't', elements })
const boucle = (c: Element) => [c, c, C, c, c, C, c, c]
const huitPont = circuit([M, L, N, ...boucle(D), L, L, L, ...boucle(G)])
const ovale = circuit([G, G, G, G, L, L, G, G, G, G, L, L])
const cercle = circuit(Array<Element>(8).fill(G))
// Un pont posé sur un côté d'un ovale : il ne croise aucune voie. La droite du pont vient en premier.
const ovalePont = circuit([M, L, N, L, G, G, G, G, L, L, L, L, G, G, G, G])
// Une épingle (tracé ouvert) : la voie revient longer son départ à 44 mm, par la gauche.
const epingle = circuit([L, L, L, L, L, L, G, G, G, G, G, D, G, D, G, D, L, L, L])
const ecartDeCap = (a: number, b: number) => Math.abs(((((a - b) % 180) + 270) % 180) - 90)

describe('décor autour de la voie', () => {
  for (const [nom, c] of [['huit à pont', huitPont], ['ovale', ovale], ['cercle', cercle], ['ovale à pont', ovalePont], ['épingle', epingle]] as const) {
    it(`${nom} : rien sur la voie, sauf le tunnel qui l’enjambe loin du pont`, () => {
      const voie = echantillonner(c, cat, 10)
      const decor = placerDecor(c, cat, 40)
      expect(decor.length).toBeGreaterThan(12)
      expect(decor.length).toBeLessThanOrEqual(60)
      for (const d of decor) {
        const proche = Math.min(...voie.map((p) => Math.hypot(p.x - d.x, p.y - d.y)))
        if (d.genre === 'tunnel') {
          expect(proche).toBeLessThan(11)
          const haut = voie.filter((p) => p.z > 1).map((p) => Math.hypot(p.x - d.x, p.y - d.y))
          expect(Math.min(Infinity, ...haut), 'tunnel près du pont').toBeGreaterThan(140)
          // L'arche enjambe sa droite dans le sens de la voie, et ses pieds ne tombent sur aucune autre voie.
          const dessous = voie.reduce((a, p) => (Math.hypot(p.x - d.x, p.y - d.y) < Math.hypot(a.x - d.x, a.y - d.y) ? p : a))
          expect(ecartDeCap(d.cap, dessous.cap), 'tunnel en travers').toBeLessThan(1)
          const n = c.elements.length
          const ailleurs = voie.filter((p) => ![0, 1, n - 1].includes((p.element - dessous.element + n) % n)).map((p) => Math.hypot(p.x - d.x, p.y - d.y))
          expect(Math.min(Infinity, ...ailleurs), 'pied du tunnel dans une autre voie').toBeGreaterThanOrEqual(100)
        } else {
          // Le bord de l'objet reste à plus d'une demi-voie de l'axe des rails.
          expect(proche, `${d.genre} en ${Math.round(d.x)},${Math.round(d.y)}`).toBeGreaterThanOrEqual(d.rayon + 20)
        }
      }
    })
  }

  for (const [nom, c] of [['huit à pont', huitPont], ['ovale à pont', ovalePont], ['épingle', epingle]] as const) {
    it(`${nom} : la gare longe une droite au sol, son quai du côté des rails`, () => {
      const voie = echantillonner(c, cat, 10)
      const gare = placerDecor(c, cat, 40).find((d) => d.genre === 'gare')!
      const jusqua = (x: number, y: number) => voie.reduce((a, p) => (Math.hypot(p.x - x, p.y - y) < Math.hypot(a.x - x, a.y - y) ? p : a))
      const proche = jusqua(gare.x, gare.y)
      // Le quai touche presque la voie : une demi-voie, la marge, et la place de la gare.
      expect(Math.hypot(proche.x - gare.x, proche.y - gare.y)).toBeCloseTo(20 + 6 + 62, 0)
      expect(proche.z, 'gare au pied du pont').toBeLessThanOrEqual(1)
      expect(cat.get(c.elements[proche.element]!.piece)?.genre).toBe('droite')
      // Le quai est à gauche du cap de la gare (voir `gare()` dans src/trois/decor.ts).
      const cap = (gare.cap * Math.PI) / 180
      const quai = { x: gare.x - Math.sin(cap) * 45, y: gare.y + Math.cos(cap) * 45 }
      const versQuai = jusqua(quai.x, quai.y)
      expect(Math.hypot(versQuai.x - quai.x, versQuai.y - quai.y), 'quai dos à la voie').toBeLessThan(45)
    })
  }

  it('sans droite où la poser, la gare trouve quand même sa place', () => {
    const gares = placerDecor(cercle, cat, 40).filter((d) => d.genre === 'gare')
    expect(gares).toHaveLength(1)
  })

  it('le tunnel de verdure se pose sur les circuits qui ont une droite dégagée au sol', () => {
    for (const c of [huitPont, ovale, ovalePont, epingle]) expect(placerDecor(c, cat, 40).filter((d) => d.genre === 'tunnel')).toHaveLength(1)
    expect(placerDecor(cercle, cat, 40).some((d) => d.genre === 'tunnel')).toBe(false)
  })

  it('donne de quoi raconter une histoire : au moins sept sortes de choses', () => {
    const genres = new Set(placerDecor(huitPont, cat, 40).map((d) => d.genre))
    expect(genres.size).toBeGreaterThanOrEqual(7)
    for (const g of ['gare', 'moulin', 'ferme', 'etang', 'maison', 'arbre', 'fleurs']) expect(genres.has(g as never), g).toBe(true)
  })

  it('pose les mêmes choses aux mêmes endroits à chaque ouverture', () => {
    expect(placerDecor(huitPont, cat, 40)).toEqual(placerDecor(huitPont, cat, 40))
  })

  it('deux objets ne se chevauchent pas', () => {
    const decor = placerDecor(huitPont, cat, 40)
    decor.forEach((a, i) =>
      decor.slice(i + 1).forEach((b) => {
        expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.genre} / ${b.genre}`).toBeGreaterThanOrEqual(a.rayon + b.rayon - 0.001)
      }),
    )
  })

  it('un circuit vide ne plante pas', () => {
    expect(placerDecor(circuit([]), cat, 40)).toEqual([])
  })
})
