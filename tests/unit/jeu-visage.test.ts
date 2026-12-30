import { afterAll, describe, expect, it } from 'vitest'
import '@babylonjs/core/Culling/ray'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { LOCOMOTIVES } from '../../src/domaine/locomotives'
import { trainFiche } from '../../src/jeu/rendu/train-fiche'

const moteur = new NullEngine()
afterAll(() => moteur.dispose())

describe('le visage de la locomotive de la famille', () => {
  for (const { id } of LOCOMOTIVES) {
    it(`${id} : sur le nez, et rien ne passe au travers`, () => {
      const [loco, wagon] = trainFiche(new Scene(moteur), id, ['locomotive', 'wagon'])
      expect(wagon!.visage).toBeUndefined()
      const visage = loco!.racine.getChildren((n) => n.name === 'visage')[0] as TransformNode
      const vers = visage.computeWorldMatrix(true).clone().invert()
      const points = loco!.maillages.flatMap((m) => {
        const l = m.getVerticesData(VertexBuffer.PositionKind)!
        const monde = m.computeWorldMatrix(true)
        return Array.from({ length: l.length / 3 }, (_, i) => Vector3.TransformCoordinates(Vector3.TransformCoordinates(new Vector3(l[3 * i]!, l[3 * i + 1]!, l[3 * i + 2]!), monde), vers))
      })
      const rayon = 1.1
      expect(Math.max(...points.filter((v) => Math.hypot(v.y, v.z) < rayon).map((v) => v.x))).toBeLessThan(0.05)
      // Pas suspendu loin devant : il touche presque le bout de la locomotive, tampons compris.
      const bout = Math.max(...loco!.maillages.map((m) => m.getBoundingInfo().boundingBox.maximumWorld.x))
      expect(visage.position.x).toBeGreaterThan(bout - 3)
      expect(visage.position.x).toBeLessThan(bout + 0.5)
      const visibles = () => visage.getChildMeshes().filter((m) => m.isEnabled() && m.name.startsWith('bouche')).map((m) => m.name)
      expect(visibles()).toEqual(['bouche-calme'])
      loco!.visage!.sourire(true)
      expect(visibles()).toEqual(['bouche-ouverte'])
    })
  }
})
