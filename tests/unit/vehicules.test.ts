import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { LOCOMOTIVES } from '../../src/domaine/locomotives'
import { composerTrain, MARGE_TRAIN, type Materiel } from '../../src/domaine/materiel'
import { creerLocomotive, creerWagon, genreDessine, reculsDeLaRame } from '../../src/trois/vehicules'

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

  it('le train à grande vitesse a un nez effilé à chaque bout, et un pantographe à l’avant seulement', () => {
    const [tete, milieu, queue] = rame('grandeVitesse', 2)
    const boite = (v: typeof tete) => new THREE.Box3().setFromObject(v!.groupe)
    expect(boite(tete).max.y).toBeGreaterThan(boite(queue).max.y + 5)
    expect([queue!.avant, queue!.arriere]).toEqual([24, 36])
    expect(milieu!.avant).toBeUndefined()
    // La queue s'allonge vers l'arrière, comme la tête vers l'avant.
    expect(boite(queue).min.z).toBeLessThan(-34)
    expect(boite(tete).max.z).toBeGreaterThan(34)
    // Effilé : près de la pointe, il ne reste qu'une part de la largeur de la caisse.
    const pointe = boite(tete).max.z - 2
    let demiLargeur = 0
    tete!.groupe.updateMatrixWorld(true)
    tete!.caisse.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      const p = o.geometry.getAttribute('position')
      for (let i = 0; i < p.count; i++) if (p.getZ(i) > pointe) demiLargeur = Math.max(demiLargeur, Math.abs(p.getX(i)))
    })
    expect(demiLargeur).toBeGreaterThan(0)
    expect(demiLargeur).toBeLessThan(9)
  })

  it('aucune rame ne descend sous le rail, et chacune reste légère à dessiner sur un téléphone', () => {
    for (const l of LOCOMOTIVES) {
      let triangles = 0
      for (const v of rame(l.id, l.voitures)) {
        expect(new THREE.Box3().setFromObject(v.groupe).min.y, l.nom).toBeGreaterThanOrEqual(-0.001)
        v.groupe.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return
          const g = o.geometry as THREE.BufferGeometry
          const n = (g.index ? g.index.count : g.getAttribute('position').count) / 3
          // Ce qui porte une ombre est dessiné deux fois.
          triangles += o.castShadow ? 2 * n : n
        })
      }
      // Avant l'habillage, la plus lourde (le tram-train) en comptait 5 408.
      expect(triangles, l.nom).toBeLessThanOrEqual(5500)
    }
  })

  it('les trains d’origine gardent leurs écarts : la locomotive, un wagon à 62 mm, le suivant à 116 mm', () => {
    for (const id of ['electrique', 'vapeur', 'diesel', 'grandeVitesse'] as const) expect(reculsDeLaRame(rame(id, 2)), id).toEqual([0, 62, 116])
    // Le tram-train a des caisses plus longues, serrées par leurs soufflets ; l'autorail roule seul.
    expect(reculsDeLaRame(rame('tramtrain', 3))).toEqual([0, 56, 110, 164])
    expect(reculsDeLaRame(rame('autorail', 0))).toEqual([0])
  })

  it('dans les huit trains, deux véhicules qui se suivent ne se chevauchent pas et ne se détachent pas', () => {
    for (const l of LOCOMOTIVES) {
      const train = rame(l.id, l.voitures)
      const reculs = reculsDeLaRame(train)
      expect(reculs).toHaveLength(train.length)
      const boites = train.map((v) => new THREE.Box3().setFromObject(v.groupe))
      for (let i = 1; i < train.length; i++) {
        // Du cul de l'un au nez du suivant, le long de la voie : le jeu d'un attelage, entre 1 et 8 mm.
        const jeu = reculs[i]! - reculs[i - 1]! + boites[i - 1]!.min.z - boites[i]!.max.z
        expect(jeu, `${l.nom}, entre les véhicules ${i - 1} et ${i}`).toBeGreaterThanOrEqual(0.9)
        expect(jeu, `${l.nom}, entre les véhicules ${i - 1} et ${i}`).toBeLessThanOrEqual(8.1)
      }
    }
  })

  it('ce qui est dessiné est ce que la règle du train a décidé, pour les huit trains et pour une caisse comptée', () => {
    const comptee: Materiel = { locomotive: 1, wagon: 2, voiture: 2 }
    for (const l of LOCOMOTIVES) {
      for (const materiel of [{ locomotive: 0, wagon: 0, voiture: 0 }, comptee]) {
        const genres = composerTrain(materiel, l.id, 5000)
        const train = genres.map((genre, i) => (genre === 'locomotive' ? creerLocomotive(l.id) : creerWagon(l.id, i - 1, genre)))
        expect(train.map(genreDessine), l.nom).toEqual(genres)
      }
    }
  })

  it('une rame qui ne se défait pas tient sur le plus petit rond de huit courbes, avec de la voie libre derrière elle', () => {
    // Huit grandes courbes : 1 143 mm de voie.
    const PETIT_ROND = 1143
    for (const l of LOCOMOTIVES.filter((x) => x.indivisible)) {
      const train = rame(l.id, l.voitures)
      const boites = train.map((v) => new THREE.Box3().setFromObject(v.groupe))
      const longueur = boites[0]!.max.z + reculsDeLaRame(train).at(-1)! - boites.at(-1)!.min.z
      expect(longueur + MARGE_TRAIN, l.nom).toBeLessThan(PETIT_ROND)
    }
  })
})
