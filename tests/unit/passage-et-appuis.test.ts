import { describe, expect, it } from 'vitest'
import { avancerPartiel, tracer, type Circuit } from '../../src/domaine/circuit'
import { ouPoserLesTunnels } from '../../src/domaine/decor'
import { catalogue, COFFRETS, COTES_DEFAUT, DEPASSEMENT_ROUTE, indexer, type Inventaire } from '../../src/domaine/pieces'
import { proposer } from '../../src/domaine/solveur'
import { appuisPoses } from '../../src/domaine/validation'

/** Avec les cotes Lillabo : ni le tunnel qui porte le pont, ni un pilier, ni un tunnel posé, ne mord sur la route. */

const cat = indexer(catalogue(COTES_DEFAUT))
const LARGEUR = 40

interface Rectangle { x: number; y: number; cap: number; long: number; travers: number }

/** Les quatre coins d'un rectangle tourné de `cap` degrés. */
function coins({ x, y, cap, long, travers }: Rectangle): [number, number][] {
  const a = (cap * Math.PI) / 180
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => [x + u! * long * Math.cos(a) - v! * travers * Math.sin(a), y + u! * long * Math.sin(a) + v! * travers * Math.cos(a)])
}

/** Deux rectangles se touchent si aucun de leurs côtés ne les sépare. */
function seTouchent(a: Rectangle, b: Rectangle): boolean {
  return [a.cap, a.cap + 90, b.cap, b.cap + 90].every((cap) => {
    const r = (cap * Math.PI) / 180
    const ombre = (q: Rectangle) => coins(q).map(([x, y]) => x * Math.cos(r) + y * Math.sin(r))
    const [p, s] = [ombre(a), ombre(b)]
    return Math.max(...p) > Math.min(...s) && Math.max(...s) > Math.min(...p)
  })
}

/** La route et ses poteaux : la pièce en long (quatre millimètres de plus pour les poteaux), le débord en travers. */
function routes(c: Circuit): Rectangle[] {
  const { poses } = tracer(c, cat)
  return c.elements.flatMap((e, i) => {
    const type = cat.get(e.piece)!
    if (type.habit !== 'passage') return []
    const m = avancerPartiel(poses[i]!, e, cat, 0.5)
    return [{ x: m.x, y: m.y, cap: m.cap, long: type.longueur! / 2 + 4, travers: type.longueur! / 2 + DEPASSEMENT_ROUTE }]
  })
}

const coffret = (id: string) => COFFRETS.find((c) => c.id === id)!.contenu
const MAISONS: Inventaire[] = [
  { ...coffret('lillabo-50'), rampe: 2, pilier: 2, tunnel: 3, 'passage-a-niveau': 2, 'droite-72': 4 },
  { ...coffret('lillabo-45'), 'droite-courte': 4, 'passage-a-niveau': 1, pilier: 2 },
  { 'courbe-grande': 12, 'droite-longue': 4, 'droite-courte': 4, rampe: 2, tunnel: 3, 'passage-a-niveau': 1 },
]

describe('le passage à niveau et les appuis du pont', () => {
  it('le test voit bien deux rectangles qui se touchent', () => {
    const route = { x: 0, y: 0, cap: 30, long: 76, travers: 88 }
    expect(seTouchent(route, { x: 100, y: 0, cap: 120, long: 55, travers: 48 })).toBe(true)
    expect(seTouchent(route, { x: 300, y: 0, cap: 0, long: 55, travers: 48 })).toBe(false)
  })

  it('dans les idées, aucun tunnel ni pilier ne touche la route', () => {
    let passages = 0
    let avecPont = 0
    for (const maison of MAISONS) {
      for (let graine = 1; graine <= 8; graine++) {
        for (const p of proposer(maison, cat, { graine, essais: 1200, nombre: 6, largeur: LARGEUR })) {
          const chaussees = routes(p.circuit)
          if (chaussees.length === 0) continue
          passages++
          const appuis = appuisPoses(p.circuit, cat, maison, LARGEUR)
          if (appuis.length > 0) avecPont++
          // Les mêmes encombrements que sur le plan : joues du tunnel, rond du pilier, toit du tunnel posé.
          const obstacles: Rectangle[] = [
            ...appuis.map((a) => (a.par === 'tunnel' ? { x: a.x, y: a.y, cap: a.axe, long: 55, travers: LARGEUR / 2 + 28 } : { x: a.x, y: a.y, cap: a.cap, long: 30, travers: 30 })),
            ...ouPoserLesTunnels(p.circuit, cat, 3).map((t) => ({ x: t.x, y: t.y, cap: t.cap, long: cat.get('tunnel')!.longueur! / 2, travers: LARGEUR / 2 + 16 })),
          ]
          for (const route of chaussees) for (const o of obstacles) expect(seTouchent(route, o), `${p.etiquette}, graine ${graine}`).toBe(false)
        }
      }
    }
    // La mesure porte bien sur des circuits à passage, dont des ponts.
    expect(passages).toBeGreaterThan(20)
    expect(avecPont).toBeGreaterThan(3)
  })
})
