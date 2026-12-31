/** Les surprises du paysage (`surprises.ts`) dans la nouvelle vue en relief : construites quand elles viennent, défaites quand elles partent. */
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { VueSurprises } from '../domaine/surprises'
import { peinture } from '../jeu/rendu/outils'
import { PEINT } from './paysage'
import { peindre, versDroite } from './peindre'
import { reunir } from './solides'
import { opacite, surpriseEnPlace } from './surprises'

export function montrerSurprises(scene: Scene): VueSurprises {
  let objets: Mesh[] = []
  let pleine = 1
  const retirer = () => {
    // La matière est celle du pays : elle reste.
    for (const m of objets) m.dispose()
    objets = []
  }
  return {
    montrer(s) {
      retirer()
      pleine = opacite(s.genre)
      objets = reunir(surpriseEnPlace(s)).map((lot) => peindre(scene, 'surprise', lot, peinture(scene, '#ffffff', { genre: PEINT.decor }), { placer: versDroite }))
      for (const m of objets) {
        m.visibility = 0
        m.freezeWorldMatrix()
      }
    },
    voiler(part) {
      for (const m of objets) m.visibility = part * pleine
    },
    retirer,
  }
}
