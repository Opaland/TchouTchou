/** Les anciens constats bas du groupe « idées » : le dessin de l'atelier. */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Circuit } from '../../src/domaine/circuit'
import { decoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { useMagasin } from '../../src/etat/magasin'
import { Plan2D } from '../../src/vues/Plan2D'

const cat = indexer(catalogue(COTES_DEFAUT))
/** Une grande boucle en cours, d'environ trois mètres : il lui manque le retour. */
const grand: Circuit = { id: '', nom: '', elements: decoder('LLLLLLLLLLLLGGGGLLLLLLLLLLL')! }
const petit: Circuit = { id: '', nom: '', elements: decoder('LLGGGG')! }
const plan = (circuit: Circuit, ici?: { x: number; y: number }) => {
  const svg = renderToStaticMarkup(createElement(Plan2D, { circuit, cat, largeur: 40, titre: 't', etape: circuit.elements.length - 1, atelier: { ici } }))
  const [x, y, l, h] = /viewBox="([^"]+)"/.exec(svg)![1]!.split(' ').map(Number) as [number, number, number, number]
  return { svg, x, y, l, h }
}

describe('le plan de l’atelier sur un grand circuit (issue 165)', () => {
  it('le rond « ici » fait au moins 24 pixels sur un plan de 330 pixels', () => {
    for (const [c, cote] of [[grand, 330], [petit, 330]] as const) {
      const p = plan(c, { x: 500, y: 0 })
      const r = Number(/data-chevauchement[^>]*><circle[^>]* r="([\d.]+)"/.exec(p.svg)![1])
      expect((2 * r * cote) / Math.max(p.l, p.h)).toBeGreaterThanOrEqual(24)
    }
    // Sur un petit circuit, il ne change pas.
    expect(plan(petit, { x: 500, y: 0 }).svg).toMatch(/data-chevauchement[^>]*><circle[^>]* r="60"/)
  })
  it('le drapeau de départ et la flèche du bout tiennent en entier dans le cadre', () => {
    const p = plan(grand)
    const depart = Number(/data-depart="true" transform="scale\(([\d.]+)\)/.exec(p.svg)![1])
    expect(depart).toBeGreaterThan(2)
    // Le rond du drapeau : 24,8 mm de rayon et 3 mm de trait, grossis.
    const rayon = 27.8 * depart
    expect(p.x).toBeLessThanOrEqual(-rayon)
    expect(p.y).toBeLessThanOrEqual(-rayon)
    expect(p.y + p.h).toBeGreaterThanOrEqual(rayon)
    const [, bx, by, cap, gros] = /translate\(([-\d.e]+) ([-\d.e]+)\) rotate\(([-\d.e]+)\) scale\(([\d.]+)\) translate\(0 0\)" data-fleche/.exec(p.svg)!.map(Number) as [number, number, number, number, number]
    for (const [px, py] of [[-33, -27], [17, 0], [-33, 27]] as const) {
      const a = (cap * Math.PI) / 180
      const x = bx + gros * (px * Math.cos(a) - py * Math.sin(a))
      const y = by + gros * (px * Math.sin(a) + py * Math.cos(a))
      expect(x).toBeGreaterThanOrEqual(p.x)
      expect(x).toBeLessThanOrEqual(p.x + p.l)
      expect(y).toBeGreaterThanOrEqual(p.y)
      expect(y).toBeLessThanOrEqual(p.y + p.h)
    }
  })
})

describe('une pièce effacée (issue 286)', () => {
  beforeEach(() => localStorage.clear())
  it('s’oublie pour de bon : elle quitte l’appareil', () => {
    const m = useMagasin.getState
    m().definirPiece({ largeur: 3000, profondeur: 2500, meubles: [] })
    m().definirPiece(null)
    expect(localStorage.getItem('tchoutchou-v1')).toContain('"pieceAvant":{')
    m().oublierPiece()
    expect(localStorage.getItem('tchoutchou-v1')).toContain('"pieceAvant":null')
    expect(m().piece).toBeNull()
  })
})
