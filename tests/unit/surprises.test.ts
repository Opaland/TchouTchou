import { describe, expect, it } from 'vitest'
import { bornes } from '../../src/babylon/solides'
import { construireSurprise, surpriseEnPlace, TRIANGLES } from '../../src/babylon/surprises'
import { creerAlea } from '../../src/domaine/alea'
import { echantillonner, type Circuit, type Element } from '../../src/domaine/circuit'
import { placerCoffret } from '../../src/domaine/coffret'
import { branches, placerDecor, type Decor } from '../../src/domaine/decor'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { ATTENTE, donnerSurprises, DUREE, FONDU, placerSurprise, RAYON, SURPRISES, tirerSurprises, type GenreSurprise, type Surprise } from '../../src/domaine/surprises'

const cat = indexer(catalogue(COTES_DEFAUT))
const G: Element = { piece: 'courbe-grande', sens: 1 }
const L: Element = { piece: 'droite-longue' }
const C: Element = { piece: 'droite-courte' }
const D: Element = { piece: 'courbe-grande', sens: -1 }
const boucle = (c: Element) => [c, c, C, c, c, C, c, c]
const circuit = (elements: Element[]): Circuit => ({ id: 't', nom: 't', elements })
const CIRCUITS = {
  ovale: circuit([G, G, G, G, L, L, G, G, G, G, L, L]),
  rond: circuit(Array<Element>(8).fill(G)),
  huit: circuit([{ piece: 'rampe', sens: 1 }, L, { piece: 'rampe', sens: -1 }, ...boucle(D), L, L, L, ...boucle(G)]),
}
/** Une vache et une maison posées à la main, tout près de la voie. */
const POSES: Decor[] = [{ genre: 'animal', x: 60, y: 260, cap: 0, rayon: 34, variante: 0 }, { genre: 'maison', x: -150, y: 200, cap: 0, rayon: 36, variante: 1 }]

describe('la place des surprises', () => {
  for (const [nom, c] of Object.entries(CIRCUITS)) {
    for (const genre of SURPRISES) {
      it(`${nom}, ${genre} : jamais sur la voie, un décor posé ou un jouet, quel que soit le tirage`, () => {
        const decor = placerDecor(c, cat, 40, 1, POSES)
        const jouets = placerCoffret(c, cat, 40, decor)
        const voie = [...echantillonner(c, cat, 6), ...branches(c, cat)]
        const vues = new Set<string>()
        for (let graine = 0; graine < 12; graine++) {
          const s = placerSurprise(genre, c, cat, 40, decor, jouets, creerAlea(graine))
          if (!s) continue
          vues.add(`${Math.round(s.x)},${Math.round(s.y)}`)
          // Ce qui est dessiné, et non la place annoncée : la distance de chaque chose à la boîte de la surprise.
          const { min, max } = bornes(surpriseEnPlace(s))
          const loin = (p: { x: number; y: number }) => Math.hypot(Math.max(0, min[0] - p.x, p.x - max[0]), Math.max(0, min[2] + p.y, -p.y - max[2]))
          for (const p of voie) expect(loin(p), 'la voie').toBeGreaterThan(20)
          for (const d of [...decor, ...jouets]) expect(loin(d), d.genre).toBeGreaterThan(d.rayon * 0.7)
        }
        expect(vues.size, 'elle trouve sa place, et pas toujours la même').toBeGreaterThan(1)
      })
    }
  }

  it('sans voie, il n’y en a pas', () => {
    for (const genre of SURPRISES) expect(placerSurprise(genre, circuit([]), cat, 40, [], [], creerAlea(1))).toBeNull()
  })
})

describe('les formes', () => {
  it.each(SURPRISES)('%s : posé sur l’herbe, dans sa place, et léger', (genre) => {
    const solides = construireSurprise(genre, genre === 'arc-en-ciel' ? 300 : RAYON)
    const { min, max } = bornes(solides)
    expect(min[1]).toBeGreaterThanOrEqual(-1)
    expect(min[1]).toBeLessThan(1)
    if (genre !== 'arc-en-ciel') {
      expect(max[1]).toBeGreaterThan(50)
      expect(Math.max(-min[0], max[0], -min[2], max[2])).toBeLessThanOrEqual(RAYON)
    }
    expect(solides.reduce((n, s) => n + s.positions.length / 9, 0)).toBeLessThanOrEqual(TRIANGLES)
    // Aucune ombre portée : elle coûterait autant une seconde fois.
    expect(solides.every((s) => !s.ombre)).toBe(true)
  })
})

/** Une vue qui note ce qu'on lui demande. */
function vueDEssai() {
  const vus: { genre: GenreSurprise; parts: number[] }[] = []
  let retraits = 0
  return {
    vus,
    retraits: () => retraits,
    montrer: (s: Surprise) => void vus.push({ genre: s.genre, parts: [] }),
    voiler: (part: number) => void vus.at(-1)!.parts.push(part),
    retirer: () => void retraits++,
  }
}
const PAS = 0.1
const place = (genre: GenreSurprise): Surprise => ({ genre, x: 0, y: 0, cap: 0, rayon: RAYON })
function passer(minutes: number, { coupees = false, nuit = false, leger = true, graine = 7 } = {}) {
  const vue = vueDEssai()
  const surprises = donnerSurprises(vue, place, coupees, creerAlea(graine))
  for (let i = 0; i < (minutes * 60) / PAS; i++) surprises.avancer(PAS, nuit, leger)
  return vue
}

describe('le hasard des surprises', () => {
  it('la même graine donne les mêmes surprises, une autre en donne d’autres', () => {
    const suite = (graine: number) => passer(30, { graine }).vus.map((v) => v.genre).join()
    expect(suite(3)).toBe(suite(3))
    expect(suite(3)).not.toBe(suite(4))
  })

  it('en une heure, les quatre passent ; jamais deux fois de suite la même, et on n’en voit pas la plupart du temps', () => {
    const { vus } = passer(60)
    expect(new Set(vus.map((v) => v.genre)).size).toBe(4)
    vus.forEach((v, i) => expect(v.genre).not.toBe(vus[i - 1]?.genre))
    expect((vus.length * DUREE) / 3600).toBeLessThan(0.4)
  })

  it('jamais avant les premières secondes, et jamais plus tard que promis', () => {
    for (let graine = 0; graine < 40; graine++) {
      const tirage = tirerSurprises(creerAlea(graine))
      let t = 0
      while (!tirage.avancer(PAS, () => true)) t += PAS
      expect(t).toBeGreaterThanOrEqual(ATTENTE.min - 2 * PAS)
      expect(t).toBeLessThanOrEqual(ATTENTE.max + 2 * PAS)
    }
  })

  it('rien de brusque : elle vient et repart en fondu', () => {
    const vue = passer(20)
    expect(vue.retraits()).toBeGreaterThan(3)
    const { parts } = vue.vus[0]!
    expect(parts[0]).toBeLessThan(0.01)
    expect(Math.max(...parts)).toBe(1)
    expect(parts.at(-1)).toBeLessThan(0.01)
    for (let i = 1; i < parts.length; i++) expect(Math.abs(parts[i]! - parts[i - 1]!)).toBeLessThan((2 * PAS) / FONDU)
  })

  it('coupées, il n’y en a aucune ; et aucune ne vient sur une image déjà trop lourde', () => {
    expect(passer(60, { coupees: true }).vus).toHaveLength(0)
    expect(passer(60, { leger: false }).vus).toHaveLength(0)
  })

  it('la nuit, pas d’arc-en-ciel ; et celui qui est là s’éteint avec le soleil', () => {
    expect(passer(60, { nuit: true }).vus.map((v) => v.genre)).not.toContain('arc-en-ciel')
    const vue = vueDEssai()
    const surprises = donnerSurprises(vue, place, false, creerAlea(1))
    for (let i = 0; i < 1e5 && !(surprises.etat()?.genre === 'arc-en-ciel' && surprises.etat()!.part === 1); i++) surprises.avancer(PAS, false, true)
    surprises.avancer(PAS, true, true)
    expect(surprises.etat()).toMatchObject({ genre: 'arc-en-ciel', part: 0 })
  })
})
