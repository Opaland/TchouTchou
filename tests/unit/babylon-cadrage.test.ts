import { describe, expect, it } from 'vitest'
import { cadrer, DE_COTE, DE_FACE, ouvrir, type Point3 } from '../../src/babylon/cadrage'

const OUVERTURE = 0.87
const rectangle = (l: number, p: number): Point3[] => [-l / 2, l / 2].flatMap((x) => [-p / 2, p / 2].flatMap((z) => [0, 6].map((y) => [x + 40, y, z - 25] as Point3)))

/** Où un point tombe dans l'image, de -1 à 1, avec une vraie projection refaite ici. */
function ecran(p: Point3, c: { cible: Point3; recul: number; depuis: Point3 }, aspect: number) {
  const [dx, dy, dz] = c.depuis
  const oeil = c.cible.map((v, i) => v + c.recul * c.depuis[i]!)
  const v = p.map((x, i) => x - oeil[i]!)
  const l = Math.hypot(dx, dz)
  const droite = [-dz / l, 0, dx / l]
  const haut = [(-dx * dy) / l, l, (-dz * dy) / l]
  const point = (a: number[], b: readonly number[]) => a.reduce((s, x, i) => s + x * b[i]!, 0)
  const loin = -point(v, c.depuis)
  const t = Math.tan(OUVERTURE / 2)
  return { x: point(v, droite) / (loin * t * aspect), y: point(v, haut) / (loin * t) }
}

describe('le cadrage d’ouverture', () => {
  for (const aspect of [0.5, 1, 1.8]) {
    it(`tout le circuit est dans l’image, au plus près et bien au milieu (format ${aspect})`, () => {
      const points = rectangle(120, 80)
      const c = cadrer(points, DE_FACE, OUVERTURE, aspect)
      const vus = points.map((p) => ecran(p, { ...c, depuis: DE_FACE }, aspect))
      const [g, d] = [Math.min(...vus.map((v) => v.x)), Math.max(...vus.map((v) => v.x))]
      const [b, h] = [Math.min(...vus.map((v) => v.y)), Math.max(...vus.map((v) => v.y))]
      expect(Math.max(-g, d, -b, h)).toBeLessThan(1)
      expect(Math.max(-g, d, -b, h)).toBeGreaterThan(0.85)
      // Le côté qui touche les bords est centré juste ; l'autre, qui a de la place, l'est à peu près.
      const [serre, large] = d - g > h - b ? [g + d, b + h] : [b + h, g + d]
      expect(Math.abs(serre)).toBeLessThan(0.05)
      expect(Math.abs(large)).toBeLessThan(0.25)
    })
  }

  it('sur un écran debout, un long circuit de plus de 4 m se regarde par le côté ; un petit, toujours de face', () => {
    expect(ouvrir(rectangle(570, 270), OUVERTURE, 0.5).depuis).toEqual(DE_COTE)
    expect(ouvrir(rectangle(570, 270), OUVERTURE, 1.8).depuis).toEqual(DE_FACE)
    expect(ouvrir(rectangle(200, 60), OUVERTURE, 0.5).depuis).toEqual(DE_FACE)
  })
})
