import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { LOCOMOTIVES } from '../../src/domaine/locomotives'
import { creerLocomotive, creerWagon } from '../../src/trois/vehicules'

const rame = (id: (typeof LOCOMOTIVES)[number]['id'], voitures: number) => [creerLocomotive(id), ...Array.from({ length: voitures }, (_, rang) => creerWagon(id, rang))]

describe('les véhicules des huit trains', () => {
  it('aucun ne dépasse 46 mm, pantographe compris : tous passent sous le pont', () => {
    for (const l of LOCOMOTIVES) {
      rame(l.id, l.voitures).forEach((v, rang) => {
        const boite = new THREE.Box3().setFromObject(v.groupe)
        expect(boite.max.y, `${l.nom}, véhicule ${rang}`).toBeLessThanOrEqual(46)
        // Pas plus large que les roues d'un train de bois : il tient entre les garde-corps.
        expect(Math.max(-boite.min.x, boite.max.x), `${l.nom}, véhicule ${rang}`).toBeLessThanOrEqual(18)
      })
    }
  })

  it('la rame du tram-train a une cabine à chaque bout, et un seul pantographe, à l’avant', () => {
    const [tete, milieu, , queue] = rame('tramtrain', 3)
    const haut = (v: typeof tete) => new THREE.Box3().setFromObject(v!.groupe).max.y
    expect(haut(tete)).toBeGreaterThan(haut(queue) + 5)
    expect(haut(queue)).toBeCloseTo(haut(milieu), 1)
    // Le nez allonge la cabine du côté où elle regarde : devant pour la première, derrière pour la dernière.
    expect([tete!.avant, tete!.arriere]).toEqual([26, 24])
    expect([queue!.avant, queue!.arriere]).toEqual([24, 26])
    expect(milieu!.avant).toBeUndefined()
  })
})
