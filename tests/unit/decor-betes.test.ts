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
