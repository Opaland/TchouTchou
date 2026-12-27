import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { echantillonner, type Circuit, type Element } from '../../src/domaine/circuit'
import { placerDecor } from '../../src/domaine/decor'
import { catalogue, COTES_DEFAUT, DEPASSEMENT_ROUTE, indexer } from '../../src/domaine/pieces'
import { habitEnRelief } from '../../src/trois/habits'
import { consignes } from '../../src/ia/comptage'
import { Picto } from '../../src/vues/Picto'
import { Plan2D } from '../../src/vues/Plan2D'

/** Le passage à niveau : une route qui traverse la voie, et une barrière de chaque côté. */

const cat = indexer(catalogue(COTES_DEFAUT))
const L = cat.get('passage-a-niveau')!.longueur!
const VOIE = COTES_DEFAUT.largeur
/** Demi-largeur du matériel roulant : les roues, à 15 de l'axe et épaisses de 5. */
const GABARIT = 17.5
const EPAISSEUR = 12
const G: Element = { piece: 'courbe-grande', sens: 1 }
const C: Element = { piece: 'droite-courte' }
const ovale: Circuit = { id: 't', nom: 't', elements: [G, G, G, G, { piece: 'passage-a-niveau' }, G, G, G, G, C] }

/** Les boîtes de ce qui est posé en relief, par couleur. */
function boites(couleur: string): THREE.Box3[] {
  const g = habitEnRelief('passage', L, VOIE, EPAISSEUR)
  g.updateMatrixWorld(true)
  return g.children.filter((m) => `#${((m as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHexString()}` === couleur).map((m) => new THREE.Box3().setFromObject(m))
}
const tout = () => {
  const g = habitEnRelief('passage', L, VOIE, EPAISSEUR)
  g.updateMatrixWorld(true)
  return g.children.map((m) => new THREE.Box3().setFromObject(m))
}

describe('en relief', () => {
  it('une barrière de chaque côté de la voie, en symétrie', () => {
    const rouges = boites('#d63a2f')
    const centres = rouges.map((b) => b.getCenter(new THREE.Vector3()))
    expect(centres.filter((c) => c.z > VOIE / 2).length).toBeGreaterThan(0)
    expect(centres.filter((c) => c.z < -VOIE / 2).length).toBeGreaterThan(0)
    // Demi-tour autour du milieu de la pièce : chaque morceau rouge a son jumeau.
    for (const c of centres) expect(centres.some((d) => Math.abs(d.x + c.x) < 0.1 && Math.abs(d.z + c.z) < 0.1), `${c.x} ${c.z}`).toBe(true)
  })

  it('les poteaux sont hors de la chaussée, à droite de qui arrive par la route', () => {
    const poteaux = boites('#f4f4f0').filter((b) => b.max.y - b.min.y > 20)
    expect(poteaux).toHaveLength(2)
    for (const p of poteaux) {
      const c = p.getCenter(new THREE.Vector3())
      expect(Math.min(Math.abs(p.min.x), Math.abs(p.max.x))).toBeGreaterThanOrEqual((L - 8) / 2)
      // x le long de la voie, z à droite du train : qui arrive du côté z > 0 roule vers z < 0, sa droite est vers x > 0.
      expect(Math.sign(c.x)).toBe(Math.sign(c.z))
    }
  })

  it('la route dépasse de la pièce des deux côtés de la voie, avec une ligne blanche', () => {
    const route = new THREE.Box3()
    for (const b of boites('#6b7078')) route.union(b)
    expect(route.max.z).toBeCloseTo(L / 2 + DEPASSEMENT_ROUTE)
    expect(route.min.z).toBeCloseTo(-L / 2 - DEPASSEMENT_ROUTE)
    expect(route.max.x - route.min.x).toBeGreaterThan(L * 0.9)
    const ligne = boites('#ffffff')
    expect(ligne.some((b) => b.min.z > VOIE / 2)).toBe(true)
    expect(ligne.some((b) => b.max.z < -VOIE / 2)).toBe(true)
  })

  it('rien ne dépasse du dessus du rail dans le passage du train', () => {
    for (const b of tout()) if (b.max.y > EPAISSEUR) expect(Math.min(Math.abs(b.min.z), Math.abs(b.max.z))).toBeGreaterThan(GABARIT + 2)
    for (const b of tout()) expect(b.max.y > EPAISSEUR && b.min.z < 0 && b.max.z > 0).toBe(false)
  })
})

describe('sur le plan et dans « Mes rails »', () => {
  const plan = (vignette: boolean) => renderToStaticMarkup(createElement(Plan2D, { circuit: ovale, cat, largeur: VOIE, titre: 't', vignette }))
  const attribut = (balise: string, nom: string) => Number(new RegExp(` ${nom}="(-?[\\d.]+)"`).exec(balise)?.[1])

  it('le plan montre une route qui dépasse de la pièce et deux barrières en symétrie', () => {
    for (const vignette of [false, true]) {
      const svg = plan(vignette)
      const route = /<g [^>]*data-dessous="passage">(.*?)<\/g>/.exec(svg)![1]!
      expect(attribut(/<rect[^>]*>/.exec(route)![0], 'height')).toBe(L + 2 * DEPASSEMENT_ROUTE)
      expect(route).toContain('data-ligne-blanche')
      const dessus = /data-habit="passage">(.*?)<\/g><\/g>/.exec(svg)![1]!
      const pivots = dessus.match(/<circle[^>]*>/g)!.map((c) => [attribut(c, 'cx'), attribut(c, 'cy'), attribut(c, 'r')] as const)
      expect(pivots).toHaveLength(2)
      expect(pivots[0]![0]).toBeCloseTo(-pivots[1]![0])
      expect(pivots[0]![1]).toBeCloseTo(-pivots[1]![1])
      for (const [x, y, r] of pivots) {
        // Hors de la chaussée, et à droite de qui arrive : à l'écran comme en relief, x et y de même signe.
        expect(Math.abs(x) - r).toBeGreaterThanOrEqual((L - 8) / 2)
        expect(Math.sign(x)).toBe(Math.sign(y))
      }
      // Même grossie sur une carte, une barrière ne mord pas sur la voie.
      for (const [, y, r] of pivots) expect(Math.abs(y) - r).toBeGreaterThan(VOIE / 2)
    }
  })

  it('le petit dessin montre aussi la route et les deux barrières', () => {
    const svg = renderToStaticMarkup(createElement(Picto, { id: 'passage-a-niveau' }))
    expect(svg.match(/<circle/g)).toHaveLength(2)
    expect(svg).toContain('data-ligne-blanche')
    // La route va de 17 à 47, l'axe est à (32, 24) : les poteaux sont dehors, en diagonale.
    for (const c of svg.match(/<circle[^>]*>/g)!) {
      const [x, y, r] = ['cx', 'cy', 'r'].map((n) => Number(new RegExp(` ${n}="([\\d.]+)"`).exec(c)![1])) as [number, number, number]
      expect(Math.abs(x - 32) - r).toBeGreaterThanOrEqual(15)
      expect(Math.sign(x - 32)).toBe(Math.sign(y - 24))
    }
  })

  it('le comptage par photo décrit la route et les deux barrières', () => {
    const ligne = consignes([...cat.values()]).split('\n').find((l) => l.startsWith('- passage-a-niveau'))!
    expect(ligne).toMatch(/route/)
    expect(ligne).toMatch(/barrière.*de chaque côté de la voie/)
  })
})

describe('le pays autour', () => {
  it('ni arbre ni maison sur la route', () => {
    const points = echantillonner(ovale, cat, 12).filter((p) => p.element === 4)
    const milieu = { x: (points[0]!.x + points.at(-1)!.x) / 2, y: (points[0]!.y + points.at(-1)!.y) / 2 }
    const cap = (points[0]!.cap * Math.PI) / 180
    for (const d of placerDecor(ovale, cat, VOIE)) {
      const long = (d.x - milieu.x) * Math.cos(cap) + (d.y - milieu.y) * Math.sin(cap)
      const travers = -(d.x - milieu.x) * Math.sin(cap) + (d.y - milieu.y) * Math.cos(cap)
      const dehors = Math.hypot(Math.max(0, Math.abs(long) - L / 2), Math.max(0, Math.abs(travers) - L / 2 - DEPASSEMENT_ROUTE))
      expect(dehors, `${d.genre} à ${long.toFixed(0)}, ${travers.toFixed(0)}`).toBeGreaterThanOrEqual(d.rayon)
    }
  })
})
