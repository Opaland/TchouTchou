import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import { creerNature, placerLeLac, semer, type OptionsNature } from '../../src/babylon/nature'
import { echantillonner, emprise, type Circuit } from '../../src/domaine/circuit'
import { placerCoffret } from '../../src/domaine/coffret'
import { placerDecor } from '../../src/domaine/decor'
import { G, L } from '../../src/domaine/formes'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { peinture, U } from '../../src/jeu/rendu/outils'
import { EAU } from '../../src/babylon/decors'

const cat = indexer(catalogue(COTES_DEFAUT))
const moteur = new NullEngine()
beforeAll(() => void (window.devicePixelRatio = 1))
afterAll(() => moteur.dispose())

const OVALE: Circuit = { id: 'o', nom: 'o', elements: [L, G, G, G, G, L, G, G, G, G] }
const decor = placerDecor(OVALE, cat, 40)
const jouets = placerCoffret(OVALE, cat, 40, decor)
const e = emprise(OVALE, cat, 40)
const centre = { x: (e.minX + e.maxX) / 2, y: (e.minY + e.maxY) / 2 }
const taille = Math.max(e.largeur, e.profondeur, 400)

const monter = (o: Partial<OptionsNature> = {}) => {
  const scene = new Scene(moteur)
  const sol = MeshBuilder.CreateGround('pre', { width: 100, height: 100 }, scene)
  sol.material = peinture(scene, '#86c878', { genre: 'mat' })
  const nature = creerNature(scene, { circuit: OVALE, cat, largeur: 40, decor, jouets, centre, taille, sol, nuit: false, calme: false, ...o })
  return { scene, sol, nature }
}
const nommee = (l: readonly Mesh[], nom: string) => l.find((m) => m.name === nom)!
const triangles = (m: Mesh) => m.getTotalIndices() / 3

describe('la végétation semée autour de la voie', () => {
  const brins = semer(OVALE, cat, 40, decor, jouets, centre, taille)

  it('pousse en nombre, herbes et fleurs, toujours à la même place', () => {
    expect(brins.filter((b) => b.genre === 'herbe').length).toBeGreaterThan(150)
    expect(brins.filter((b) => b.genre === 'fleur').length).toBeGreaterThan(30)
    expect(semer(OVALE, cat, 40, decor, jouets, centre, taille)).toEqual(brins)
  })

  it('jamais sur la voie, ni dans un décor, ni sous un jouet', () => {
    const voie = echantillonner(OVALE, cat, 10)
    for (const b of brins) {
      expect(Math.min(...voie.map((p) => Math.hypot(p.x - b.x, p.y - b.y)))).toBeGreaterThan(20 + 10)
      for (const d of [...decor, ...jouets]) expect(Math.hypot(d.x - b.x, d.y - b.y), d.genre).toBeGreaterThan(d.rayon)
    }
  })

  it('le lac est au-delà du circuit et de son pays, et rien n’y pousse', () => {
    const lac = placerLeLac(OVALE, cat, 40, centre, taille)
    for (const d of [...decor, ...jouets]) expect(Math.hypot(d.x - lac.x, d.y - lac.y)).toBeGreaterThan(lac.rayon + d.rayon)
    expect(lac.y - lac.rayon).toBeGreaterThan(e.maxY)
    for (const b of brins) expect(Math.hypot(b.x - lac.x, b.y - lac.y)).toBeGreaterThan(lac.rayon)
  })
})

describe('la nature de la nouvelle vue', () => {
  it('tient dans le budget : quatre objets au plus, moins de 2 200 triangles, aucune ombre portée', () => {
    const { nature } = monter()
    expect(nature.maillages.length).toBeLessThanOrEqual(4)
    expect(nature.maillages.reduce((s, m) => s + triangles(m), 0)).toBeLessThan(2200)
    for (const m of nature.maillages) {
      expect((m.metadata as { ombre: boolean }).ombre).toBe(false)
      expect(m.isPickable).toBe(false)
    }
  })

  it('a son vent, ses vols et ses rides sur l’eau, qui avancent avec le temps', () => {
    const { scene, sol, nature } = monter()
    const plugins = (m: { pluginManager?: unknown }) => (m as unknown as { pluginManager?: { _plugins: { name: string }[] } }).pluginManager?._plugins.map((p) => p.name) ?? []
    expect(plugins(sol.material as never)).toContain('Prairie')
    expect(plugins(peinture(scene, EAU.couleur, { genre: 'eau' }) as never)).toContain('Rides')
    expect(plugins(nommee(nature.maillages, 'vegetation').material as never)).toContain('Vent')
    expect(plugins(nommee(nature.maillages, 'vols').material as never)).toContain('Vols')
    expect(nature.temps()).toBe(0)
    nature.animer(0.5)
    nature.animer(0.25)
    expect(nature.temps()).toBeCloseTo(0.75)
  })

  it('en mouvements réduits, le temps ne passe pas', () => {
    const { nature } = monter({ calme: true })
    nature.animer(1)
    expect(nature.temps()).toBe(0)
  })

  it('la nuit, les crêtes et la forêt s’assombrissent et les papillons rentrent ; le jour revient tel quel', () => {
    const { nature } = monter()
    const horizon = nommee(nature.maillages, 'horizon')
    const couleurs = () => Array.from(horizon.getVerticesData(VertexBuffer.ColorKind)!)
    const jour = couleurs()
    nature.definirNuit(true)
    const somme = (l: number[]) => l.reduce((s, v) => s + v, 0)
    expect(somme(couleurs())).toBeLessThan(somme(jour) * 0.8)
    expect(nommee(nature.maillages, 'vols').isEnabled()).toBe(false)
    nature.definirNuit(false)
    expect(couleurs()).toEqual(jour)
    expect(nommee(nature.maillages, 'vols').isEnabled()).toBe(true)
  })

  it('les crêtes du fond ne se voient que de l’intérieur : reculé très loin, l’œil ne les a jamais devant le circuit', () => {
    const { nature } = monter()
    const m = nommee(nature.maillages, 'horizon')
    const [p, n] = [m.getVerticesData(VertexBuffer.PositionKind)!, m.getVerticesData(VertexBuffer.NormalKind)!]
    const loin = []
    for (let i = 0; i < p.length; i += 9) {
      const x = (p[i]! + p[i + 3]! + p[i + 6]!) / 3 - centre.x * U
      const z = (p[i + 2]! + p[i + 5]! + p[i + 8]!) / 3 - centre.y * U
      if (Math.hypot(x, z) > taille * U * 3) loin.push(n[i]! * x + n[i + 2]! * z)
    }
    expect(loin.length).toBeGreaterThan(40)
    for (const dehors of loin) expect(dehors).toBeLessThan(0)
  })
})
