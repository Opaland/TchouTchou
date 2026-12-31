import { describe, expect, it } from 'vitest'
import { finirLocomotive, finirWagon, BOIS_NU } from '../../src/babylon/finitions'
import { OEIL } from '../../src/babylon/poste'
import { bornes, type Lot } from '../../src/babylon/solides'
import { construireLocomotive, construireWagon } from '../../src/babylon/vehicules'
import { LOCOMOTIVES } from '../../src/domaine/locomotives'

const triangles = (lots: readonly Lot[]) => lots.reduce((n, l) => n + l.positions.length / 9, 0)
const boisNu = (lots: readonly Lot[]) => lots.reduce((n, l) => n + l.teintes.filter((t) => t === BOIS_NU).length, 0)

describe('les finitions de bois de la locomotive', () => {
  for (const { id } of LOCOMOTIVES) {
    it(`${id} : des roues et une caisse de bois travaillé, sans un dessin de plus`, () => {
      const nue = construireLocomotive(id)
      const finie = finirLocomotive(id, nue)
      expect(finie.caisse.map((l) => [l.matiere, l.ombre])).toEqual(nue.caisse.map((l) => [l.matiere, l.ombre]))
      expect(boisNu(finie.caisse)).toBeGreaterThan(0)
      for (const roue of finie.roues) expect(boisNu([roue.forme])).toBeGreaterThan(0)
      // Toutes les roues de même taille partagent encore leur forme.
      expect(new Set(finie.roues.map((r) => r.forme)).size).toBe(new Set(nue.roues.map((r) => r.forme)).size)
      // Le travail reste léger : la rame entière se redessine à chaque image, ombres comprises.
      const ajoutes = triangles(finie.caisse) - triangles(nue.caisse)
      expect(ajoutes).toBeGreaterThan(40)
      expect(ajoutes).toBeLessThan(700)
      // Rien ne frotte sous le pont.
      expect(bornes(finie.caisse).max[1]).toBeLessThanOrEqual(46)
    })

    it(`${id} : rien de neuf ne se dresse devant l’œil du conducteur`, () => {
      const nue = construireLocomotive(id)
      const [ox, oy, oz] = OEIL[id]
      const avant = new Set(nue.caisse.flatMap((l) => sommets(l)).map((v) => v.join()))
      const neufs = finirLocomotive(id, nue).caisse.flatMap(sommets).filter((v) => !avant.has(v.join()))
      // « Devant » : dans le cône que l’image montre, plus large que haut de peu ; les flancs, à côté de lui, n’en sont pas.
      expect(neufs.filter(([x, y, z]) => Math.abs(x - ox) < (z - oz) * 1.2 && y > oy - 4)).toEqual([])
    })
  }

  it('une locomotive aux vitres de côté leur donne un cadre de bois', () => {
    const nue = construireLocomotive('vapeur')
    const verre = nue.caisse.find((l) => l.matiere?.sorte === 'vitre')!
    const { min, max } = bornes([verre])
    const cadre = finirLocomotive('vapeur', nue).caisse.flatMap((l) => sommets(l).filter((_, i) => l.teintes[Math.floor(i / 3)] === BOIS_NU))
    // Juste au-dessus de la vitre, sur le flanc.
    expect(cadre.some(([x, y]) => Math.abs(x) > max[0] - 0.5 && y > 36 && y < 38)).toBe(true)
    expect(min[0]).toBeLessThan(0)
  })

  it('une roue n’a son bois que sur sa face du dehors : l’autre, sous la caisse, ne se voit pas', () => {
    for (const { forme } of finirLocomotive('vapeur', construireLocomotive('vapeur')).roues) {
      expect(sommets(forme).filter((_, i) => forme.teintes[Math.floor(i / 3)] === BOIS_NU).every(([x]) => x > 0)).toBe(true)
    }
  })

  it('les wagons ont les mêmes roues de bois, leur caisse reste la leur', () => {
    const nu = construireWagon('vapeur', 0)
    const fini = finirWagon(nu)
    expect(fini.caisse).toBe(nu.caisse)
    for (const roue of fini.roues) expect(boisNu([roue.forme])).toBeGreaterThan(0)
    const tete = finirLocomotive('vapeur', construireLocomotive('vapeur'))
    const taille = (rayon: number, roues: typeof fini.roues) => roues.find((r) => r.rayon === rayon)!.forme.teintes
    expect(taille(5.5, fini.roues).length).toBeGreaterThan(0)
    expect(new Set(taille(5.5, fini.roues)).has(BOIS_NU)).toBe(new Set(tete.roues[0]!.forme.teintes).has(BOIS_NU))
  })
})

function sommets(l: Lot): [number, number, number][] {
  return Array.from({ length: l.positions.length / 3 }, (_, i) => [l.positions[i * 3]!, l.positions[i * 3 + 1]!, l.positions[i * 3 + 2]!])
}
