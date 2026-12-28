import { describe, expect, it } from 'vitest'
import { avancerPartiel, echantillonner, tracer, type Circuit, type Element } from '../../src/domaine/circuit'
import { ouPoserLesTunnels, placerDecor } from '../../src/domaine/decor'
import { decoder } from '../../src/domaine/partage'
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

describe('les coins qui répondent au doigt', () => {
  for (const [nom, c] of [['huit à pont', huitPont], ['ovale', ovale], ['cercle', cercle]] as const) {
    it(`${nom} : la ferme, le moulin et l’étang tiennent dans l’image d’ouverture, tournés vers nous`, () => {
      const voie = echantillonner(c, cat, 10)
      const xs = voie.map((p) => p.x)
      const ys = voie.map((p) => p.y)
      const vivants = placerDecor(c, cat, 40).filter((d) => ['ferme', 'moulin', 'etang'].includes(d.genre))
      expect(vivants.map((d) => d.genre).sort()).toEqual(['etang', 'ferme', 'moulin'])
      for (const d of vivants) {
        // Entre la gauche et la droite de la voie, à 1 cm près : un téléphone debout coupe ce qui dépasse, et le
        // cadrage laisse un dixième de marge autour du circuit (2 cm de chaque côté du plus petit rond).
        expect(d.x, d.genre).toBeGreaterThan(Math.min(...xs) - 10)
        expect(d.x, d.genre).toBeLessThan(Math.max(...xs) + 10)
        expect(d.y, d.genre).toBeGreaterThan(Math.min(...ys) - 100)
        expect(d.y, d.genre).toBeLessThan(Math.max(...ys) + 100)
        // L'avant du moulin et de la ferme est du côté du fond quand le cap vaut 0.
        expect(Math.cos((d.cap * Math.PI) / 180), d.genre).toBeLessThan(0)
      }
    })
  }
})

describe('les coins vivants vus de l’ouverture', () => {
  it('aucun arbre planté juste devant, sur vingt ovales de plus en plus longs', () => {
    for (let n = 1; n <= 20; n++) {
      const droites = Array<Element>(n).fill(L)
      const decor = placerDecor(circuit([...droites, G, G, G, G, ...droites, G, G, G, G]), cat, 40)
      for (const v of decor.filter((d) => ['ferme', 'moulin', 'etang'].includes(d.genre)))
        for (const a of decor.filter((d) => d.genre === 'arbre'))
          expect(Math.abs(a.x - v.x) < v.rayon * 0.6 && a.y < v.y && v.y - a.y < v.rayon + 130, `${n} droites : arbre devant ${v.genre}`).toBe(false)
    }
  })
  // La profondeur compte pour 0,64 : la vue plonge de biais.
  for (const [nom, c] of [['huit à pont', huitPont], ['ovale', ovale], ['ovale à pont', ovalePont]] as const) {
    it(`${nom} : ils ne se masquent pas, et la gare non plus`, () => {
      const coins = placerDecor(c, cat, 40).filter((d) => ['ferme', 'moulin', 'etang', 'gare'].includes(d.genre))
      for (const a of coins) for (const b of coins) {
        if (a.genre < b.genre) expect(Math.hypot(a.x - b.x, (a.y - b.y) * 0.64), `${a.genre} et ${b.genre}`).toBeGreaterThan(120)
      }
    })
  }
})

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

describe('le paysage et la voie qui s’écarte d’un aiguillage (#627)', () => {
  const Y: Element = { piece: 'aiguillage-gauche' }
  const y: Element = { piece: 'aiguillage-droit' }
  /** La branche, refaite ici : le début d'une grande courbe, du côté de la pièce. */
  const branches = (c: Circuit) => {
    const { poses } = tracer(c, cat)
    return c.elements.flatMap((el, i) =>
      el.piece.startsWith('aiguillage') ? Array.from({ length: 13 }, (_, k) => avancerPartiel(poses[i]!, { piece: 'courbe-grande', sens: el.piece === Y.piece ? 1 : -1 }, cat, k / 12)) : [],
    )
  }
  const circuits = [
    ['deux aiguillages vers l’extérieur', circuit([G, G, G, G, y, y, G, G, G, G, y, y])],
    ['deux aiguillages vers l’intérieur', circuit([G, G, G, G, Y, Y, G, G, G, G, Y, Y])],
    ['grand ovale', circuit([G, G, G, G, L, y, L, L, G, G, G, G, L, Y, L, L])],
    ['grand ovale, l’autre main', circuit([G, G, G, G, y, L, L, y, G, G, G, G, Y, L, L, Y])],
    ['rond coupé', circuit([G, G, y, G, G, G, G, y, G, G])],
  ] as const

  it.each(circuits)('%s : rien n’est planté sur la branche', (_, c) => {
    const voie = branches(c)
    const dessus = placerDecor(c, cat, 40, 4)
      .filter((d) => d.genre !== 'tunnel')
      .filter((d) => voie.some((p) => Math.hypot(p.x - d.x, p.y - d.y) < d.rayon + 20))
    expect(dessus.map((d) => `${d.genre} ${Math.round(d.x)} ${Math.round(d.y)}`)).toEqual([])
  })

  it('un tunnel ne se pose pas sur une droite que la branche vient longer', () => {
    // La dernière pièce est un aiguillage : sa branche passe à 94 mm du milieu de la sixième, loin de toute autre voie.
    const c = circuit(decoder('CLLDDCggggGGGGY')!)
    const voie = branches(c)
    const ou = ouPoserLesTunnels(c, cat, 8)
    expect(ou.length).toBeGreaterThan(0)
    for (const t of ou) expect(Math.min(...voie.map((p) => Math.hypot(p.x - t.x, p.y - t.y)))).toBeGreaterThanOrEqual(105)
  })
})
