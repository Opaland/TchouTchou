/**
 * Le circuit de la famille dans le jeu : tout ce que sa fiche et « En relief » montrent autour du rail, aux
 * mêmes places. Les formes sont celles d'« En relief » (`babylon/`, et `trois/` pour les ouvrages) ; la place de chacune vient de `monde-fiche`.
 */
import * as THREE from 'three'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { Scene } from '@babylonjs/core/scene'
import { avancerPartiel, echantillonner, longueurElement, longueurTotale, tracer, type Catalogue, type Circuit, type Pose } from '../../domaine/circuit'
import { jouet } from '../../babylon/coffret'
import { figurine } from '../../babylon/decors'
import { creerParcours } from '../../domaine/conduite'
import { placerCoffret } from '../../domaine/coffret'
import { NIVEAUX, niveaux } from '../../domaine/relief'
import { creerClochettes } from '../../trois/clochettes'
import { bande, EPAISSEUR, ouvrages } from '../../trois/ouvrages'
import type { MondeFiche } from '../domaine/monde-fiche'
import { mailler, recueil, type Part } from './trois'
import type { Solide } from '../../babylon/solides'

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
  /** D'en haut, les clochettes sont plus grosses ; de près, à leur taille, comme dans « En relief ». */
  voirDeLoin: (oui: boolean) => void
}

const teinte = (couleur: string) => new THREE.MeshStandardMaterial({ color: couleur })

export function contenuFiche(scene: Scene, circuit: Circuit, cat: Catalogue, largeur: number, monde: MondeFiche): ContenuFiche {
  const r = recueil()
  /** Les clochettes vues de près : peintes à part, montrées à la place des autres. */
  const pres = recueil()
  const loin = recueil()
  const choses: Chose[] = []
  const ajouter = (sorte: string, x: number, y: number, rayon: number, objet: THREE.Object3D | Solide[]) => choses.push({ sorte, x, y, rayon, parts: Array.isArray(objet) ? r.poser(objet) : r.ajouter(objet) })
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
  for (const decor of monde.pays) {
    // La route d'un passage posé est déjà là, avec les ouvrages.
    if (decor.genre === 'passage') continue
    const annonce = monde.annonces.has(decor)
    if (!annonce && sousLaGare(decor)) continue
    ajouter(`${annonce ? 'decor' : 'paysage'}:${decor.genre}`, decor.x, decor.y, decor.rayon + 30, figurine(decor))
  }
  if (gare) ajouter('jeu:gare', gare.x, gare.y, 100, figurine(gare))
  for (const j of placerCoffret(circuit, cat, largeur, monde.pays)) if (!sousLaGare(j)) ajouter(`jouet:${j.genre}`, j.x, j.y, 90, jouet(j))

  // Les clochettes de sa mélodie, le long de la voie.
  if (monde.melodie) {
    const parcours = creerParcours(echantillonner(circuit, cat, 6).map((p) => ({ x: p.x, y: p.y, z: p.z + EPAISSEUR })))
    const groupe = new THREE.Group()
    const clochettes = creerClochettes(groupe, parcours, monde.ville, monde.pays, longueurTotale(circuit, cat), true)
    clochettes.definir(monde.melodie)
    if (clochettes.visibles() > 0) {
      const centre = clochettes.points()[0]!
      choses.push({ sorte: 'clochettes', x: centre.x, y: centre.y, rayon: 4000, parts: loin.ajouter(groupe).map((p) => ({ ...p, lot: `loin/${p.lot}` })) })
      clochettes.definirAspect(false, false)
      pres.ajouter(groupe)
    }
  }

  const deLoin = mailler(scene, loin, 'clochettes-loin')
  const dePres = mailler(scene, pres, 'clochettes-pres')
  const maillages = new Map([...mailler(scene, r, 'fiche'), ...[...deLoin].map(([cle, m]) => [`loin/${cle}`, m] as const)])
  return {
    maillages: [...maillages.values(), ...dePres.values()],
    voirDeLoin(oui) {
      for (const m of deLoin.values()) m.setEnabled(oui)
      for (const m of dePres.values()) m.setEnabled(!oui)
    },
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
