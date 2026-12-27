import { describe, expect, it } from 'vitest'
import { echantillonner, type Circuit, type Element } from '../../src/domaine/circuit'
import { placerCoffret } from '../../src/domaine/coffret'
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
const CIRCUITS = {
  'huit à pont': circuit([M, L, N, ...boucle(D), L, L, L, ...boucle(G)]),
  ovale: circuit([G, G, G, G, L, L, G, G, G, G, L, L]),
  rond: circuit(Array<Element>(8).fill(G)),
}

/**
 * Depuis la locomotive, on regarde le point de la voie 23 cm plus loin. Dit si une chose de
 * demi-largeur `r` est en plein dans ce regard et tout près : elle bouche la vue.
 */
function bouche(c: Circuit, x: number, y: number, r: number): boolean {
  const voie = echantillonner(c, cat, 4)
  return voie.some((p, i) => {
    if (p.z > 1) return false
    const q = voie[(i + 58) % voie.length]!
    const n = Math.hypot(q.x - p.x, q.y - p.y)
    const devant = ((x - p.x) * (q.x - p.x) + (y - p.y) * (q.y - p.y)) / n
    const cote = Math.abs((x - p.x) * (q.y - p.y) - (y - p.y) * (q.x - p.x)) / n
    // Le milieu de l'image (18° de part et d'autre), à moins de 3,5 fois sa demi-largeur.
    return devant > 0 && devant < 3.5 * r && cote < devant * Math.tan((18 * Math.PI) / 180)
  })
}

const DEMI_LARGEURS = { pompiers: 33, camion: 35, bus: 35, sapin: 17, boule: 17, voiture: 27 } as const

/** Ce qui monte plus haut que l'œil du conducteur, ou presque : collé à la voie, il remplit le bord de l'image. */
const HAUTS = new Set(['grue', 'eglise', 'boutique', 'camion', 'bus', 'pompiers', 'voiture', 'promeneurs', 'sapin', 'boule', 'feu'])

describe('la vue depuis la locomotive reste dégagée', () => {
  for (const [nom, c] of Object.entries(CIRCUITS)) {
    it(`${nom} : rien de haut collé à la voie, qui remplirait le bord de l’image au passage`, () => {
      const voie = echantillonner(c, cat, 4).filter((p) => p.z <= 1)
      for (const j of placerCoffret(c, cat, 40, placerDecor(c, cat, 40)).filter((j) => HAUTS.has(j.genre))) {
        const proche = Math.min(...voie.map((p) => Math.hypot(p.x - j.x, p.y - j.y)))
        // 3 cm d'air au moins entre le bord du rail et la place du jouet.
        expect(proche - j.rayon - 20, j.genre).toBeGreaterThanOrEqual(30)
      }
    })
  }

  for (const [nom, c] of Object.entries(CIRCUITS)) {
    it(`${nom} : le feuillage des arbres s’arrête avant le rail, les grands bien avant`, () => {
      const voie = echantillonner(c, cat, 4).filter((p) => p.z <= 1)
      for (const d of placerDecor(c, cat, 40).filter((d) => d.genre === 'arbre')) {
        const feuillage = (62 + (d.variante % 46)) * (d.variante % 3 === 0 ? 0.36 : 0.4)
        const proche = Math.min(...voie.map((p) => Math.hypot(p.x - d.x, p.y - d.y)))
        // Les grands, plus hauts que 8 cm, se tiennent à 5 cm du rail : de près, ils remplissaient la moitié de l'image.
        expect(proche - feuillage - 20, `${Math.round(d.x)},${Math.round(d.y)}`).toBeGreaterThanOrEqual(62 + (d.variante % 46) >= 80 ? 50 : 20)
      }
    })
  }

  for (const [nom, c] of Object.entries(CIRCUITS)) {
    it(`${nom} : ni camion ni bus ni petit arbre en plein devant, tout près`, () => {
      for (const j of placerCoffret(c, cat, 40, placerDecor(c, cat, 40))) {
        const r = DEMI_LARGEURS[j.genre as keyof typeof DEMI_LARGEURS]
        if (r) expect(bouche(c, j.x, j.y, r), `${j.genre} en ${Math.round(j.x)},${Math.round(j.y)}`).toBe(false)
      }
    })

    it(`${nom} : ni grand sapin ni grand pommier en plein devant, et le paysage garde ses arbres`, () => {
      const arbres = placerDecor(c, cat, 40).filter((d) => d.genre === 'arbre')
      expect(arbres.length).toBeGreaterThanOrEqual(12)
      for (const d of arbres) {
        const haut = 62 + (d.variante % 46)
        expect(bouche(c, d.x, d.y, haut * (d.variante % 3 === 0 ? 0.36 : 0.4)), `arbre de ${haut} mm en ${Math.round(d.x)},${Math.round(d.y)}`).toBe(false)
      }
    })
  }
})
