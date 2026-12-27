import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { Circuit, Element } from '../../src/domaine/circuit'
import { D, DESCEND, G, L, MONTE } from '../../src/domaine/formes'
import { catalogue, COFFRETS, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { appuisPoses } from '../../src/domaine/validation'
import { tunnelSousPont } from '../../src/trois/appuis'

const cat = indexer(catalogue(COTES_DEFAUT))
const fois = (e: Element, n: number) => Array<Element>(n).fill(e)
const HUIT: Circuit = { id: 'h', nom: 'h', elements: [L, L, ...fois(G, 6), MONTE, DESCEND, ...fois(D, 6)] }
const BASE = COFFRETS.find((c) => c.id === 'lillabo-20')!.contenu

/** Ce qu'un rayon tiré d'un point du plan, à cette hauteur et dans ce cap, rencontre sur 200 mm. */
function touches(g: THREE.Object3D, x: number, y: number, h: number, cap: number) {
  const a = (cap * Math.PI) / 180
  g.updateMatrixWorld(true)
  return new THREE.Raycaster(new THREE.Vector3(x, h, -y), new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), 0, 200).intersectObject(g).length
}

describe('le tunnel sous le pont, en relief', () => {
  const [appui] = appuisPoses(HUIT, cat, BASE)
  const g = tunnelSousPont(appui!, 40)
  const depuis = (cap: number, cote = 0) => {
    const a = (cap * Math.PI) / 180
    return [appui!.x - 100 * Math.cos(a) - cote * Math.sin(a), appui!.y - 100 * Math.sin(a) + cote * Math.cos(a)] as const
  }

  it('le train d’en bas passe entre les joues, sur toute la largeur de la voie', () => {
    for (const cote of [-19, 0, 19]) for (const h of [15, 30, 45]) expect(touches(g, ...depuis(appui!.axe, cote), h, appui!.axe), `${cote} mm, ${h} mm`).toBe(0)
  })

  it('en travers, on rencontre bien les deux joues', () => {
    expect(touches(g, ...depuis(appui!.axe + 90), 30, appui!.axe + 90)).toBeGreaterThanOrEqual(2)
  })

  it('le toit reste sous les rails du pont', () => {
    expect(new THREE.Box3().setFromObject(g).max.y).toBeLessThan(appui!.z)
  })
})
