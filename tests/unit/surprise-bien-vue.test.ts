import { describe, expect, it } from 'vitest'
import { bienVue, type Projection, type Rectangle } from '../../src/babylon/bien-vue'
import { creerAlea } from '../../src/domaine/alea'
import type { Circuit, Element } from '../../src/domaine/circuit'
import { placerDecor } from '../../src/domaine/decor'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { placerSurprise, RAYON, SURPRISES, tirerSurprises, type GenreSurprise, type Surprise } from '../../src/domaine/surprises'

const cat = indexer(catalogue(COTES_DEFAUT))
const G: Element = { piece: 'courbe-grande', sens: 1 }
const L: Element = { piece: 'droite-longue' }
const OVALE: Circuit = { id: 't', nom: 't', elements: [G, G, G, G, L, L, G, G, G, G, L, L] }
/** Vu d'en haut et un peu de biais, un pixel pour quatre millimètres ; le milieu du pays au milieu de l'image. */
const IMAGE = { largeur: 360, hauteur: 420 }
const projeter: Projection = ([x, haut, z]) => ({ x: 180 + (x - 150) / 4, y: 210 + (z + 200) / 4 - haut / 8 })
const ours = (x: number, y: number): Surprise => ({ genre: 'ours', x, y, cap: 0, rayon: RAYON })
const BOUTON: Rectangle = { gauche: 0, haut: 0, droite: 360, bas: 120 }

describe('une surprise se voit entière', () => {
  it('au milieu de l’image oui ; coupée par un bord, sous un bouton ou derrière l’œil, non', () => {
    expect(bienVue(ours(150, 200), IMAGE, [], projeter)).toBe(true)
    expect(bienVue(ours(150, 200), IMAGE, [BOUTON], projeter)).toBe(true)
    expect(bienVue(ours(150 + 4 * 178, 200), IMAGE, [], projeter), 'à cheval sur le bord').toBe(false)
    // À huit pixels du bas du bouton, ses pieds dépassent mais pas sa tête.
    expect(bienVue(ours(150, 200 + 4 * 82), IMAGE, [], projeter)).toBe(true)
    expect(bienVue(ours(150, 200 + 4 * 82), IMAGE, [BOUTON], projeter), 'la tête sous le bouton').toBe(false)
    expect(bienVue(ours(150, 200), IMAGE, [], () => null)).toBe(false)
  })

  it('un bouton sous l’arche ne cache pas l’arc-en-ciel ; sur l’arc, si', () => {
    const arc: Surprise = { genre: 'arc-en-ciel', x: 150, y: 200, cap: 0, rayon: 500 }
    const la = (x: number, y: number): Rectangle => ({ gauche: x - 15, haut: y - 10, droite: x + 15, bas: y + 10 })
    expect(bienVue(arc, IMAGE, [la(180, 200)], projeter)).toBe(true)
    expect(bienVue(arc, IMAGE, [la(180, 210 - (500 * 0.86) / 8)], projeter)).toBe(false)
  })

  it.each(SURPRISES)('%s : la place tirée est toujours bien vue, et sans aucune place elle ne vient pas', (genre) => {
    const decor = placerDecor(OVALE, cat, 40, 1, [])
    let venues = 0
    for (let graine = 0; graine < 12; graine++) {
      const s = placerSurprise(genre, OVALE, cat, 40, decor, [], creerAlea(graine), (x) => bienVue(x, IMAGE, [BOUTON], projeter))
      if (!s) continue
      venues++
      expect(bienVue(s, IMAGE, [BOUTON], projeter)).toBe(true)
    }
    if (genre !== 'arc-en-ciel') expect(venues).toBeGreaterThan(6)
    expect(placerSurprise(genre, OVALE, cat, 40, decor, [], creerAlea(1), () => false)).toBeNull()
  })
})

describe('une surprise sans place attend le tour suivant', () => {
  const jouer = (refuser: (genre: GenreSurprise, essai: number) => boolean) => {
    const demandes: GenreSurprise[] = []
    const venues: GenreSurprise[] = []
    const tirage = tirerSurprises(creerAlea(7))
    for (let t = 0; t < 3600; t += 0.5)
      tirage.avancer(0.5, (g) => {
        demandes.push(g)
        if (refuser(g, demandes.length)) return false
        venues.push(g)
        return true
      })
    return { demandes, venues }
  }

  it('refusée une fois, c’est elle qui vient au tour d’après', () => {
    const { demandes, venues } = jouer((_, essai) => essai === 1)
    expect(venues[0]).toBe(demandes[0])
    expect(demandes[1]).toBe(demandes[0])
  })

  it('jamais possible, elle ne bloque pas les autres', () => {
    const { venues } = jouer((g) => g === 'arc-en-ciel')
    expect(new Set(venues)).toEqual(new Set(['robot', 'dinosaure', 'ours']))
    expect(venues.length).toBeGreaterThan(10)
  })
})
