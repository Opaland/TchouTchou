import { afterAll, describe, expect, it } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Ray } from '@babylonjs/core/Culling/ray'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Scene } from '@babylonjs/core/scene'
import { tracer, type Circuit, type Element } from '../../src/domaine/circuit'
import { D, DESCEND, G, L, MONTE } from '../../src/domaine/formes'
import { catalogue, COFFRETS, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { NIVEAUX, niveaux, type Niveau } from '../../src/domaine/relief'
import { appuisPoses } from '../../src/domaine/validation'
import { lineaire, U } from '../../src/jeu/rendu/outils'
import { pilier, tissu, tunnel } from '../../src/babylon/voie'

const cat = indexer(catalogue(COTES_DEFAUT))
const fois = (e: Element, n: number) => Array<Element>(n).fill(e)
const HUIT: Circuit = { id: 'h', nom: 'h', elements: [L, L, ...fois(G, 6), MONTE, DESCEND, ...fois(D, 6)] }
/** Un vrai pont : entre les deux rampes, des rails tout en haut. */
const PONT: Circuit = { id: 'b', nom: 'b', elements: [L, MONTE, L, L, DESCEND, L] }
const PLAT: Circuit = { id: 'p', nom: 'p', elements: fois(G, 8) }
const BASE = COFFRETS.find((c) => c.id === 'lillabo-20')!.contenu

const moteur = new NullEngine()
const scene = new Scene(moteur)
const matiere = new StandardMaterial('essai', scene)
afterAll(() => moteur.dispose())

/** Les sommets du tissu : place en millimètres du plan, et couleur. */
const sommets = (c: Circuit, largeur = 40) => {
  const t = tissu(c, cat, largeur)
  return Array.from({ length: t.positions.length / 3 }, (_, i) => ({
    x: t.positions[3 * i]! / U,
    z: t.positions[3 * i + 1]! / U,
    y: t.positions[3 * i + 2]! / U,
    couleur: t.couleurs.slice(4 * i, 4 * i + 3).map((v) => v.toFixed(3)).join(),
  }))
}
const teinte = (c: string) => lineaire(c).asArray().map((v) => v.toFixed(3)).join()

describe('la voie, dessinée par le nouveau moteur', () => {
  it('chaque niveau du circuit porte la couleur de la légende, et un circuit plat n’a que celle du sol', () => {
    const vues = (c: Circuit) => new Set(sommets(c).map((s) => s.couleur))
    const presents = new Set(niveaux(HUIT, cat))
    expect(presents).toEqual(new Set<Niveau>(['sol', 'pente']))
    for (const n of presents) expect(vues(HUIT), n).toContain(teinte(NIVEAUX[n].couleur))
    expect(new Set(niveaux(PONT, cat))).toEqual(new Set<Niveau>(['sol', 'pente', 'haut']))
    expect(vues(PONT)).toContain(teinte(NIVEAUX.haut.couleur))
    expect(vues(PLAT)).toContain(teinte(NIVEAUX.sol.couleur))
    expect(vues(PLAT)).not.toContain(teinte(NIVEAUX.pente.couleur))
  })

  it('les rails passent à la hauteur du circuit : à plat au sol, en haut du pont au sommet', () => {
    const haut = Math.max(...tracer(HUIT, cat).poses.map((p) => p.z))
    const plafond = (c: Circuit) => Math.max(...sommets(c).filter((s) => s.couleur === teinte(NIVEAUX[c === HUIT ? 'pente' : 'sol'].couleur)).map((s) => s.z))
    expect(plafond(PLAT)).toBeCloseTo(12, 0)
    expect(plafond(HUIT)).toBeGreaterThan(haut + 11)
    expect(plafond(HUIT)).toBeLessThan(haut + 13)
  })

  it('seuls les rails en hauteur ont un garde-corps, des deux côtés', () => {
    const bord = (n: Niveau, c: Circuit) => sommets(c).filter((s) => s.couleur === teinte(NIVEAUX[n].bord))
    expect(bord('pente', HUIT).length).toBeGreaterThan(0)
    expect(bord('sol', HUIT)).toEqual([])
    // Le pont est droit, le long de y = 0.
    for (const n of ['pente', 'haut'] as const) expect(new Set(bord(n, PONT).map((s) => Math.sign(s.y))), n).toEqual(new Set([-1, 1]))
  })

  it('la voie a la largeur demandée', () => {
    const large = (l: number) => {
      const ys = sommets({ id: 'd', nom: 'd', elements: [L] }, l).map((s) => s.y)
      return Math.max(...ys) - Math.min(...ys)
    }
    expect(large(40)).toBeCloseTo(40, 3)
    expect(large(44)).toBeCloseTo(44, 3)
  })

  it('les traits en travers s’arrêtent aux rainures : ils ne les traversent pas en clair', () => {
    const hauts = sommets({ id: 'd', nom: 'd', elements: [L] }).filter((s) => Math.abs(s.z - 12.3) < 0.01)
    expect(hauts.length).toBeGreaterThan(0)
    // Les rainures sont entre 9,5 et 16,5 mm de l'axe : aucun trait ne passe d'un bord à l'autre.
    const t = tissu({ id: 'd', nom: 'd', elements: [L] }, cat, 40)
    for (let i = 0; i < t.indices.length; i += 3) {
      const tri = t.indices.slice(i, i + 3).map((k) => ({ z: t.positions[3 * k + 1]! / U, y: t.positions[3 * k + 2]! / U }))
      if (!tri.every((s) => Math.abs(s.z - 12.3) < 0.01)) continue
      const [de, a] = [Math.min(...tri.map((s) => s.y)), Math.max(...tri.map((s) => s.y))]
      for (const cote of [-1, 1]) {
        const [creux, bord] = [cote * 9.5, cote * 16.5].sort((x, y) => x - y)
        expect(a <= creux! + 0.01 || de >= bord! - 0.01, `${de} à ${a}`).toBe(true)
      }
    }
  })

  it('le bout d’une voie qui ne se referme pas est plein, comme du bois', () => {
    const t = tissu({ id: 'd', nom: 'd', elements: [L] }, cat, 40)
    // Un triangle debout, en travers de la voie, à chaque bout.
    const bouts = new Set<number>()
    for (let i = 0; i < t.indices.length; i += 3) {
      const xs = t.indices.slice(i, i + 3).map((k) => Math.round((t.positions[3 * k]! / U) * 100) / 100)
      if (xs.every((x) => x === xs[0])) bouts.add(xs[0]!)
    }
    expect([...bouts].sort((a, b) => a - b)).toEqual([0, cat.get('droite-longue')!.longueur])
  })

  it('un circuit vide ne dessine rien et ne casse rien', () => {
    expect(tissu({ id: 'v', nom: 'v', elements: [] }, cat, 40).positions).toEqual([])
  })
})

/** Combien d'objets rencontre un rayon tiré d'un point du plan, à cette hauteur et dans ce cap, sur 200 mm. */
function touches(objets: AbstractMesh[], x: number, y: number, h: number, cap: number) {
  const a = (cap * Math.PI) / 180
  const rayon = new Ray(new Vector3(x * U, h * U, y * U), new Vector3(Math.cos(a), 0, Math.sin(a)), 200 * U)
  return objets.filter((m) => {
    m.computeWorldMatrix(true)
    return rayon.intersectsMesh(m).hit
  }).length
}
const haut = (objets: AbstractMesh[]) => Math.max(...objets.map((m) => {
  m.computeWorldMatrix(true)
  return m.getBoundingInfo().boundingBox.maximumWorld.y / U
}))

describe('les appuis du pont, dessinés par le nouveau moteur', () => {
  const [appui] = appuisPoses(HUIT, cat, BASE)
  const objets = tunnel(scene, matiere, appui!, 40)
  const depuis = (cap: number, cote = 0) => {
    const a = (cap * Math.PI) / 180
    return [appui!.x - 100 * Math.cos(a) - cote * Math.sin(a), appui!.y - 100 * Math.sin(a) + cote * Math.cos(a)] as const
  }

  it('le train d’en bas passe entre les joues du tunnel, sur toute la largeur de la voie', () => {
    expect(appui!.par).toBe('tunnel')
    for (const cote of [-19, 0, 19]) for (let h = 14; h <= 50; h += 2) expect(touches(objets, ...depuis(appui!.axe, cote), h, appui!.axe), `${cote} mm, ${h} mm`).toBe(0)
  })

  it('en travers, on rencontre bien les deux joues', () => {
    expect(touches(objets, ...depuis(appui!.axe + 90), 30, appui!.axe + 90)).toBe(2)
  })

  it('le tunnel a un toit, qui reste sous les rails du pont', () => {
    const chute = new Ray(new Vector3(appui!.x * U, 200 * U, appui!.y * U), new Vector3(0, -1, 0), 200 * U)
    expect(objets.filter((m) => chute.intersectsMesh(m).hit)).toHaveLength(1)
    expect(haut(objets)).toBeLessThan(appui!.z)
  })

  it('un pilier monte du sol jusque sous le rail, là où est la jonction', () => {
    const bois = pilier(scene, matiere, { x: 300, y: -120, z: 65, cap: 90 }, 40)
    expect(haut(bois)).toBeCloseTo(65, 1)
    expect(touches(bois, 300, -220, 40, 90)).toBe(1)
    expect(touches(bois, 400, -220, 40, 90)).toBe(0)
  })
})
