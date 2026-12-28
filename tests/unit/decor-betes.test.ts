import { beforeAll, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { creerPays } from '../../src/trois/decor'
import type { Decor } from '../../src/domaine/decor'

/** Le nombre de sommets peints de chaque teinte dans tout ce que la scène dessine. */
function teintes(decor: Decor[]): Map<string, number> {
  const comptes = new Map<string, number>()
  creerPays(decor, new THREE.Vector3(), 1000).groupe.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const c = (o.geometry as THREE.BufferGeometry).getAttribute('color')
    for (let i = 0; c && i < c.count; i++) {
      const cle = new THREE.Color(c.getX(i), c.getY(i), c.getZ(i)).getHexString()
      comptes.set(cle, (comptes.get(cle) ?? 0) + 1)
    }
  })
  return comptes
}

// La bête posée à la main : le bouton et le plan montrent une vache.
describe('la vache posée, en relief', () => {
  beforeAll(() => vi.stubGlobal('window', { devicePixelRatio: 1 }))

  it('est une vache à cornes et museau rose, blanche ou brune, jamais un cochon ni un mouton', () => {
    const sans = teintes([])
    for (let variante = 0; variante < 12; variante++) {
      const avec = teintes([{ genre: 'animal', x: 0, y: 0, cap: 0, rayon: 40, variante }])
      const bete = new Map([...avec].map(([t, n]) => [t, n - (sans.get(t) ?? 0)] as const).filter(([, n]) => n > 0))
      expect(bete.has('e8d6b0'), `cornes, variante ${variante}`).toBe(true)
      expect(bete.has('f4a7b9'), `museau, variante ${variante}`).toBe(true)
      const robe = variante % 2 === 0 ? 'ffffff' : 'b0703c'
      expect(bete.has(robe), `robe, variante ${variante}`).toBe(true)
      // Le rose ne fait que le museau : un cochon serait rose de la tête au corps.
      expect(bete.get('f4a7b9')!, `rose, variante ${variante}`).toBeLessThanOrEqual(bete.get(robe)!)
      expect(bete.has('2b2b2b') || bete.has('fdfdf6'), `mouton, variante ${variante}`).toBe(false)
    }
  })
})

/** Les points des bêtes posées, au sol : ceux qui portent une teinte de vache. */
function points(variante: number): THREE.Vector3[] {
  const robes = ['b0703c', 'ffffff', 'f4a7b9', 'e8d6b0']
  const trouves: THREE.Vector3[] = []
  const lire = (avec: boolean) => {
    const vus: THREE.Vector3[] = []
    const pays = creerPays(avec ? [{ genre: 'animal', x: 0, y: 0, cap: 0, rayon: 40, variante }] : [], new THREE.Vector3(), 1000)
    pays.groupe.updateMatrixWorld(true)
    pays.groupe.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      const g = o.geometry as THREE.BufferGeometry
      const [p, c] = [g.getAttribute('position'), g.getAttribute('color')]
      for (let i = 0; c && i < c.count; i++) {
        if (robes.includes(new THREE.Color(c.getX(i), c.getY(i), c.getZ(i)).getHexString())) vus.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld))
      }
    })
    return vus
  }
  const deja = new Set(lire(false).map((v) => v.toArray().join()))
  for (const v of lire(true)) if (!deja.has(v.toArray().join())) trouves.push(v)
  return trouves
}

describe('la vache posée, à l’œil d’un téléphone', () => {
  beforeAll(() => vi.stubGlobal('window', { devicePixelRatio: 1 }))

  it('brune, elle a la tête brune : pas une tache blanche', () => {
    const sans = teintes([])
    const avec = teintes([{ genre: 'animal', x: 0, y: 0, cap: 0, rayon: 40, variante: 1 }])
    expect((avec.get('ffffff') ?? 0) - (sans.get('ffffff') ?? 0)).toBe(0)
  })

  it('est longue d’au moins 55 mm et tient dans la place qui lui est réservée', () => {
    for (const variante of [0, 1]) {
      const vus = points(variante)
      const longueur = Math.max(...vus.map((v) => v.x)) - Math.min(...vus.map((v) => v.x))
      expect(longueur, `variante ${variante}`).toBeGreaterThanOrEqual(55)
      expect(Math.max(...vus.map((v) => Math.hypot(v.x, v.z))), `variante ${variante}`).toBeLessThanOrEqual(40)
    }
  })
})
