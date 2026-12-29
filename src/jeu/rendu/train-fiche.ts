/** La locomotive choisie et les wagons de « Mes rails », aux formes d'« En relief », à la taille des trains du jeu. */
import * as THREE from 'three'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { GenreVehicule } from '../../domaine/materiel'
import type { ModeleLoco } from '../../domaine/locomotives'
import { creerLocomotive, creerWagon, type Vehicule } from '../../trois/vehicules'
import { LONGUEURS } from '../domaine/trains'
import { mailler, recueil } from './trois'
import type { Objet } from './vehicules'

/** Les jouets d'« En relief » sont à la taille du bois ; les trains du jeu, plus gros pour se voir. */
const GROSSIR = 1.7
/** Au-dessus du point d'appui du véhicule, en centimètres : le dessus du rail. */
const SUR_LE_RAIL = 0.4

export function trainFiche(scene: Scene, modele: ModeleLoco, genres: readonly GenreVehicule[], place = 1): Objet[] {
  const formes: Vehicule[] = genres.map((g, i) => (g === 'locomotive' ? creerLocomotive(modele) : creerWagon(modele, i - 1, g)))
  // Une seule échelle pour toute la rame : la plus grande qui tient dans la place que le jeu donne à chacun.
  // Sur un petit circuit les places sont plus courtes : le grossissement descend jusqu'à la taille d'« En relief ».
  const tient = formes.map((v, i) => ((LONGUEURS[genres[i] === 'locomotive' ? 'locomotive' : 'wagon'] - 6) * place) / ((v.avant ?? (i === 0 ? 30 : 24)) + (v.arriere ?? (i === 0 ? 30 : 24))))
  const echelle = Math.max(1, Math.min(GROSSIR, ...tient))
  return formes.map((v, i) => {
    const tete = genres[i] === 'locomotive'
    const racine = new TransformNode(tete ? 'locomotive' : 'wagon', scene)
    const caisse = new TransformNode('caisse', scene)
    caisse.parent = racine
    caisse.position.y = SUR_LE_RAIL
    const maillages: Mesh[] = []
    const U = 0.1 * echelle
    // Les passagers dépassent du chargement ou du toit : des bonshommes plantés, comme sur un jouet.
    const caisseDe = new THREE.Box3().setFromObject(v.groupe)
    const assise = Math.max(3, SUR_LE_RAIL + caisseDe.max.y * U - 1.4)
    const poste = { avance: caisseDe.max.z * U * 0.5, haut: Math.max(9.2, SUR_LE_RAIL + caisseDe.max.y * U + 2.8) }
    // Dans « En relief » l'avant est vers +z ; dans le jeu, vers +x.
    const convertir = (objet: THREE.Object3D, parent: TransformNode) => {
      const tourne = new THREE.Group()
      tourne.rotation.y = Math.PI / 2
      tourne.add(objet)
      const r = recueil()
      r.ajouter(tourne, echelle, true)
      for (const m of mailler(scene, r, genres[i]!, true).values()) {
        m.parent = parent
        maillages.push(m)
      }
    }
    const roues = v.roues.map((roue) => {
      const essieu = new TransformNode('roue', scene)
      essieu.parent = caisse
      const { x, y, z } = roue.position
      essieu.position.set(z * U, y * U, x * U)
      const seule = roue.clone()
      seule.position.set(0, 0, 0)
      convertir(seule, essieu)
      v.groupe.remove(roue)
      return { essieu, rayon: y * U }
    })
    for (const m of maillages) m.metadata = { menu: true }
    convertir(v.groupe, caisse)
    const repere = (nom: string, x: number, y: number) => {
      const n = new TransformNode(nom, scene)
      n.parent = caisse
      n.position.set(x, y, 0)
      return n
    }
    let chemin = 0
    return {
      racine,
      maillages,
      loco: tete,
      assise,
      gabarit: echelle / GROSSIR,
      ...(tete ? { poste } : {}),
      assis: repere('assis', 0, 0),
      ...(tete ? { phare: repere('phare', ((v.avant ?? 30) + 1) * U, 20 * U) } : {}),
      ...(v.cheminee ? { cheminee: repere('bouche', v.cheminee.z * U, v.cheminee.y * U) } : {}),
      rouler: (distance: number) => {
        chemin += distance
        for (const { essieu, rayon } of roues) essieu.rotation.z = -chemin / rayon
      },
    }
  })
}
