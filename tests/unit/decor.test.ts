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

describe('décor autour de la voie', () => {
  for (const [nom, c] of [['huit à pont', huitPont], ['ovale', ovale], ['cercle', cercle]] as const) {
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
        } else {
          // Le bord de l'objet reste à plus d'une demi-voie de l'axe des rails.
          expect(proche, `${d.genre} en ${Math.round(d.x)},${Math.round(d.y)}`).toBeGreaterThanOrEqual(d.rayon + 20)
        }
      }
    })
  }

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
