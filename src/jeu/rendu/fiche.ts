/**
 * Le circuit de la famille dans le jeu : tout ce que sa fiche et « En relief » montrent autour du rail, aux
 * mêmes places. Les formes sont celles d'« En relief » (`trois/`) ; la place de chacune vient de `monde-fiche`.
 */
import * as THREE from 'three'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { Scene } from '@babylonjs/core/scene'
import { avancerPartiel, echantillonner, longueurElement, longueurTotale, tracer, type Catalogue, type Circuit, type Pose } from '../../domaine/circuit'
import { creerParcours } from '../../domaine/conduite'
import { NIVEAUX, niveaux } from '../../domaine/relief'
import { creerClochettes } from '../../trois/clochettes'
import { creerCoffret } from '../../trois/coffret'
import { figurines } from '../../trois/decor'
import { bande, EPAISSEUR, ouvrages } from '../../trois/ouvrages'
import type { MondeFiche } from '../domaine/monde-fiche'
import { mailler, recueil, type Part } from './trois'

/** Une chose dessinée : sa sorte, sa place sur le plan, et jusqu'où ses sommets peuvent aller. */
interface Chose {
  sorte: string
  x: number
  y: number
  rayon: number
  parts: Part[]
}

export interface ContenuFiche {
  maillages: Mesh[]
  /** Pour les parcours : chaque chose, avec les sommets peints autour de sa place. */
  choses: () => Array<{ sorte: string; x: number; y: number; sommets: number }>
}

const teinte = (couleur: string) => new THREE.MeshStandardMaterial({ color: couleur })

export function contenuFiche(scene: Scene, circuit: Circuit, cat: Catalogue, largeur: number, monde: MondeFiche): ContenuFiche {
  const r = recueil()
  const choses: Chose[] = []
  const ajouter = (sorte: string, x: number, y: number, rayon: number, objet: THREE.Object3D) => choses.push({ sorte, x, y, rayon, parts: r.ajouter(objet) })
  const { poses } = tracer(circuit, cat)

  // Pièces particulières, passages à niveau posés, piliers et tunnels qui portent le pont.
  for (const o of ouvrages(circuit, cat, largeur, monde.appuis, monde.routes, teinte('#2a5fb0'))) {
    ajouter(o.sorte, o.x, o.y, 160, o.objet)
  }

  // Les garde-corps des rampes et du pont.
  const niv = niveaux(circuit, cat)
  circuit.elements.forEach((el, i) => {
    if (niv[i] === 'sol') return
    const pas = Math.max(2, Math.ceil(longueurElement(el, cat) / 14))
    const suite: Pose[] = Array.from({ length: pas + 1 }, (_, k) => avancerPartiel(poses[i]!, el, cat, 0.006 + (0.988 * k) / pas))
    const groupe = new THREE.Group()
    const bord = teinte(NIVEAUX[niv[i]!].bord)
    for (const cote of [-1, 1]) {
      const garde = new THREE.Mesh(bande(suite, cote * (largeur / 2 + 1.2), 2.4, 2, EPAISSEUR + 5), bord)
      garde.castShadow = true
      groupe.add(garde)
    }
    const milieu = avancerPartiel(poses[i]!, el, cat, 0.5)
    ajouter('garde-corps', milieu.x, milieu.y, 200, groupe)
  })

  // Le pays : ce qui est posé et annoncé porte le nom d'un décor, le reste est le paysage d'« En relief ».
  const gare = monde.secondeGare
  // Faute d'une place libre, la seconde gare a pu prendre celle d'un arbre ou d'un jouet : il s'efface.
  const sousLaGare = (d: { x: number; y: number; rayon: number }) => gare !== null && Math.hypot(d.x - gare.x, d.y - gare.y) < gare.rayon + d.rayon
  for (const { decor, objet } of figurines(monde.pays)) {
    const annonce = monde.annonces.has(decor)
    if (!annonce && sousLaGare(decor)) continue
    ajouter(`${annonce ? 'decor' : 'paysage'}:${decor.genre}`, decor.x, decor.y, decor.rayon + 30, objet)
  }
  if (gare) for (const { objet } of figurines([gare])) ajouter('jeu:gare', gare.x, gare.y, 100, objet)
  creerCoffret(circuit, cat, largeur, monde.pays, (j, objet) => {
    if (!sousLaGare(j)) ajouter(`jouet:${j.genre}`, j.x, j.y, 90, objet)
  })

  // Les clochettes de sa mélodie, le long de la voie.
  if (monde.melodie) {
    const parcours = creerParcours(echantillonner(circuit, cat, 6).map((p) => ({ x: p.x, y: p.y, z: p.z + EPAISSEUR })))
    const groupe = new THREE.Group()
    const clochettes = creerClochettes(groupe, parcours, monde.ville, monde.pays, longueurTotale(circuit, cat), true)
    clochettes.definir(monde.melodie)
    if (clochettes.visibles() > 0) {
      const centre = clochettes.points()[0]!
      ajouter('clochettes', centre.x, centre.y, 4000, groupe)
    }
  }

  const maillages = mailler(scene, r, 'fiche')
  return {
    maillages: [...maillages.values()],
    choses: () => {
      const positions = new Map([...maillages].map(([cle, m]) => [cle, m.isEnabled() && !m.isDisposed() ? m.getVerticesData(VertexBuffer.PositionKind)! : []]))
      return choses.map(({ sorte, x, y, rayon, parts }) => {
        let sommets = 0
        for (const { lot, de, a } of parts) {
          const p = positions.get(lot)!
          for (let i = de; i < a && i * 3 < p.length; i++) if (Math.hypot(p[i * 3]! * 10 - x, p[i * 3 + 2]! * 10 - y) <= rayon) sommets++
        }
        return { sorte, x, y, sommets }
      })
    },
  }
}
