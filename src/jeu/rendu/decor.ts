/** Les gares, les maisons et ce qui fait reconnaître chaque lieu. */
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { Reseau } from '../domaine/reseau'
import type { DefGare } from '../domaine/partie'
import type { PlaceGare } from '../domaine/places'
import { anneau, bloc, boule, embleme, marquerRepere, peinture, pignon, rouleau, tourne, tourner, unie, U } from './outils'

export interface Bornes {
  cx: number
  cz: number
  rayon: number
  largeur: number
  profondeur: number
}

export function bornes(r: Reseau): Bornes {
  const pts = [...r.segments.values()].flatMap((s) => s.points)
  const xs = pts.map((p) => p.x * U)
  const zs = pts.map((p) => p.y * U)
  const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
  return { cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, rayon: Math.hypot(maxX - minX, maxZ - minZ) / 2 + 20, largeur: maxX - minX, profondeur: maxZ - minZ }
}

type Ou = { x: number; y: number; z: number; parent: TransformNode }

/** Ce que chaque fonction de décor ajoute à `liste`, pour être fondu ensuite par matière. */
function atelier(scene: Scene, liste: Mesh[], racine: TransformNode, sens: number) {
  const ici = (x: number, y: number, z: number): Ou => ({ x, y, z: sens * z, parent: racine })
  const poser = <T extends Mesh[]>(...m: T) => {
    liste.push(...m)
    return m[0] as Mesh
  }
  const bois = (c: string) => peinture(scene, c, { genre: 'bois' })
  const mur = (c: string) => peinture(scene, c, { genre: 'mat', motif: 'murs' })
  const tuiles = (c: string) => peinture(scene, c, { genre: 'peint', motif: 'tuiles' })
  const vitre = peinture(scene, '#7fb2d0', { genre: 'vitre' })
  const laiton = peinture(scene, '#e2b04a', { genre: 'metal' })
  const fer = peinture(scene, '#3a4446', { genre: 'metal' })

  /** Une fenêtre à croisillons sur une façade tournée vers z (`face` : ±1 dans le repère de la voie). */
  const fenetre = (x: number, y: number, z: number, face: number, l = 1.2, h = 1.5) => {
    poser(bloc(scene, bois('#fbf1d8'), [l + 0.35, h + 0.35, 0.18], { ...ici(x, y, z), rayon: 0.07 }))
    poser(bloc(scene, vitre, [l, h, 0.12], { ...ici(x, y, z + face * 0.09), rayon: 0.04 }))
    poser(bloc(scene, bois('#fbf1d8'), [0.12, h, 0.08], { ...ici(x, y, z + face * 0.17), rayon: 0.02 }))
    poser(bloc(scene, bois('#fbf1d8'), [l, 0.12, 0.08], { ...ici(x, y, z + face * 0.17), rayon: 0.02 }))
    poser(bloc(scene, bois('#c58a4e'), [l + 0.5, 0.18, 0.4], { ...ici(x, y - h / 2 - 0.25, z + face * 0.12), rayon: 0.06 }))
  }

  /** Une maison : murs crépis, toit de tuiles, porte, fenêtres et cheminée. `face` : le côté de la porte. */
  const maison = (x: number, z: number, l: number, p: number, h: number, couleurMur: string, couleurToit: string, face: number) => {
    const devant = z + (face * p) / 2
    poser(bloc(scene, mur(couleurMur), [l, h, p], { ...ici(x, h / 2, z), rayon: 0.15 }))
    poser(bloc(scene, mur('#b9b2a4'), [l + 0.3, 0.5, p + 0.3], { ...ici(x, 0.25, z), rayon: 0.1 }))
    poser(pignon(scene, tuiles(couleurToit), l + 1, p + 1.3, p * 0.55, ici(x, h, z)))
    poser(bloc(scene, bois('#8a5a30'), [l + 1.2, 0.22, 0.4], { ...ici(x, h + p * 0.55, z), rayon: 0.1 }))
    poser(bloc(scene, mur('#a9604a'), [0.8, 2.2, 0.8], { ...ici(x + l * 0.28, h + p * 0.45, z - face * p * 0.18), rayon: 0.08 }))
    poser(bloc(scene, fer, [1, 0.25, 1], { ...ici(x + l * 0.28, h + p * 0.45 + 1.2, z - face * p * 0.18), rayon: 0.06 }))
    poser(bloc(scene, bois('#8a5a30'), [1.25, 2.3, 0.16], { ...ici(x, 1.15, devant), rayon: 0.12 }))
    poser(boule(scene, laiton, 0.22, ici(x + 0.35, 1.2, devant + face * 0.15)))
    for (const dx of [-l * 0.3, l * 0.3]) {
      fenetre(x + dx, h * 0.55, devant, face, Math.min(1.2, l * 0.18), Math.min(1.5, h * 0.36))
      fenetre(x + dx, h * 0.55, z - (face * p) / 2, -face, Math.min(1.2, l * 0.18), Math.min(1.5, h * 0.36))
    }
  }

  const barriere = (x0: number, x1: number, z: number) => {
    for (let x = x0; x <= x1 + 0.01; x += 1.6) poser(bloc(scene, bois('#c58a4e'), [0.28, 1.5, 0.28], { ...ici(x, 0.75, z), rayon: 0.09 }))
    for (const y of [0.65, 1.2]) poser(bloc(scene, bois('#c58a4e'), [x1 - x0, 0.2, 0.14], { ...ici((x0 + x1) / 2, y, z), rayon: 0.05 }))
  }

  const sapin = (x: number, z: number, t: number) => {
    poser(rouleau(scene, bois('#7a5232'), 1.1 * t, 2 * t, { ...ici(x, t, z), pans: 8 }))
    for (const [y, d, c] of [[3.4, 5.6, '#2f7a48'], [5.2, 4.4, '#368a52'], [6.9, 3.2, '#3f9a5a']] as const) {
      poser(rouleau(scene, peinture(scene, c), d * t, 3 * t, { ...ici(x, y * t, z), haut: 0.15 }))
    }
  }

  return { ici, poser, bois, mur, tuiles, vitre, laiton, fer, maison, fenetre, barriere, sapin }
}

/** Ce qui fait reconnaître chaque gare sans lire : la mer, la ferme, la forêt, la colline, le clocher. */
function signature(scene: Scene, id: string, a: ReturnType<typeof atelier>) {
  const { ici, poser, bois, mur, tuiles, laiton, fer, maison, barriere, sapin } = a
  if (id === 'plage') {
    poser(bloc(scene, mur('#f0d593'), [13, 0.35, 6.5], { ...ici(0.5, 0.18, 10.8), rayon: 0.16 }))
    poser(rouleau(scene, bois('#e8d3a8'), 0.35, 5.4, ici(-4, 2.7, 10)))
    // Une toile à huit quartiers, rouges et crème.
    for (const [couleur, tour] of [['#e8633c', 0], ['#fbf1d8', Math.PI / 4]] as const) {
      poser(tourne(scene, peinture(scene, couleur), [[0, 1.5], [1.9, 1.1], [3.3, 0]], { ...ici(-4, 4.3 + tour * 0.03, 10), pans: 4 })).rotation.y = tour
    }
    poser(boule(scene, peinture(scene, '#2a9fd0'), 2, ici(1.6, 1.3, 10.4)))
    const bandeau = anneau(scene, peinture(scene, '#fbf1d8'), 1.9, 0.3, ici(1.6, 1.3, 10.4))
    bandeau.rotation.z = 0.5
    poser(bandeau)
    for (const z of [9.4, 12.2]) {
      poser(bloc(scene, peinture(scene, '#2a5fb0'), [3.2, 0.3, 1.5], ici(5.5, 1, z)))
      const dossier = bloc(scene, peinture(scene, '#2a5fb0'), [1.4, 0.3, 1.5], ici(3.6, 1.55, z))
      dossier.rotation.z = -0.8
      poser(dossier)
    }
    maison(-10.5, 11.5, 4.5, 3.6, 3.4, '#f7f1e2', '#2a78b0', -1)
  } else if (id === 'ferme') {
    maison(-9.5, 9.5, 6.5, 5, 4.4, '#b5452f', '#5b3a2c', -1)
    poser(tourne(scene, mur('#d9d3c4'), [[1.7, 0], [1.7, 7], [0, 7]], ici(-14.5, 0, 9)))
    poser(tourne(scene, peinture(scene, '#8a3f2c'), [[2, 0], [1.4, 1.1], [0, 1.8]], ici(-14.5, 7, 9)))
    for (const [x, z] of [[-0.5, 10], [5, 12]] as const) {
      poser(bloc(scene, peinture(scene, '#f7f3ea'), [2.8, 1.7, 1.6], { ...ici(x, 1.9, z), rayon: 0.6 }))
      for (const dx of [-0.9, 0.9]) for (const dz of [-0.45, 0.45]) poser(rouleau(scene, peinture(scene, '#4a3a30'), 0.35, 1.1, { ...ici(x + dx, 0.55, z + dz), pans: 8 }))
      poser(bloc(scene, peinture(scene, '#f7f3ea'), [1.2, 1.1, 1], { ...ici(x + 1.8, 2.8, z), rayon: 0.4 }))
      poser(bloc(scene, peinture(scene, '#e8a5a0'), [0.45, 0.55, 0.7], { ...ici(x + 2.4, 2.6, z), rayon: 0.2 }))
      poser(boule(scene, peinture(scene, '#33302c'), 1, ici(x - 0.3, 2.45, z + 0.55)))
      poser(boule(scene, peinture(scene, '#33302c'), 0.8, ici(x + 0.6, 2.4, z - 0.6)))
    }
    barriere(-4, 9, 7.4)
    barriere(-4, 9, 14.5)
  } else if (id === 'foret') {
    for (const [x, z, t] of [[-11, 9, 1.15], [-6, 12, 0.9], [2, 10, 1.05], [8, 9, 0.85], [-1, 14, 1.2], [6, 14, 0.95], [-13, 13, 0.8]] as const) sapin(x, z, t)
    for (let i = 0; i < 5; i++) poser(rouleau(scene, bois('#b98a55'), 0.9, 4, { ...ici(-4 + (i % 3) * 0.95, 0.5 + Math.floor(i / 3) * 0.8, 7.5) , pans: 12 })).rotation.x = Math.PI / 2
  } else if (id === 'colline') {
    poser(tourne(scene, peinture(scene, '#77ab4f', { genre: 'mat', motif: 'herbe', echelle: 3 }), [[9.5, 0], [8, 2], [5, 3.9], [2, 4.8], [0, 5]], ici(0, -0.1, 16)))
    poser(rouleau(scene, fer, 0.25, 5, ici(0, 7, 16)))
    poser(bloc(scene, peinture(scene, '#d63a2f'), [2.4, 1.4, 0.12], { ...ici(1.3, 8.8, 16), rayon: 0.05 }))
    sapin(-6, 13, 0.7)
    sapin(5.5, 14.5, 0.6)
  } else {
    poser(bloc(scene, mur('#f4e6c4'), [3.4, 11, 3.4], ici(-9, 5.5, 8.5)))
    poser(tourne(scene, tuiles('#6b3a28'), [[2.9, 0], [0, 4.6]], { ...ici(-9, 11, 8.5), pans: 4 })).rotation.y = Math.PI / 4
    poser(boule(scene, laiton, 0.7, ici(-9, 15.8, 8.5)))
    for (const face of [-1, 1]) {
      const cadran = rouleau(scene, unie(scene, '#fff6dc'), 2.1, 0.12, ici(-9, 8.8, 8.5 + face * 1.76))
      cadran.rotation.x = Math.PI / 2
      poser(cadran)
      poser(bloc(scene, fer, [0.14, 0.85, 0.08], { ...ici(-9, 9.15, 8.5 + face * 1.86), rayon: 0.02 }))
      poser(bloc(scene, fer, [0.6, 0.14, 0.08], { ...ici(-8.75, 8.8, 8.5 + face * 1.86), rayon: 0.02 }))
    }
    maison(9, 11, 5.5, 4.2, 4, '#f2d2a0', '#c0483a', -1)
    maison(2, 14, 4.5, 3.8, 3.6, '#f7f1e2', '#8a4fbf', -1)
  }
}

interface Boite {
  min: Vector3
  max: Vector3
}

const boite = (m: Mesh): Boite => {
  m.computeWorldMatrix(true)
  const b = m.getBoundingInfo().boundingBox
  return { min: b.minimumWorld.clone(), max: b.maximumWorld.clone() }
}

const seTouchent = (a: Boite, b: Boite, marge: number) =>
  a.min.x <= b.max.x + marge && b.min.x <= a.max.x + marge && a.min.y <= b.max.y + marge && b.min.y <= a.max.y + marge && a.min.z <= b.max.z + marge && b.min.z <= a.max.z + marge

/** Où essayer de reposer un objet gênant : le long du quai, plus loin de la voie, puis de l'autre côté. */
const PLACES_LIBRES: Array<[number, number, boolean]> = [false, true].flatMap((autre) =>
  [0, 4, 8, 13].flatMap((dz) => [0, -6, 6, -12, 12, -18, 18].map((dx): [number, number, boolean] => [dx, dz, autre])),
)

/**
 * Le décor d'agrément ne doit ni barrer la voie ni traverser un voisin : sur les petits réseaux, la place
 * manque. Les maillages qui se touchent forment un objet (une maison, un troupeau) ; on le garde entier ou pas du tout.
 * `coeurs` : le quai et la gare de chacun, qui restent toujours ; l'agrément d'une gare peut toucher la sienne.
 */
export function degager(annexes: Mesh[][], voie: Vector3[], coeurs: Mesh[][], signes: number[]): Mesh[] {
  const centraux = coeurs.map((c) => c.map(boite))
  const agrements: Boite[] = []
  const gardes: Mesh[] = []
  for (const [rang, liste] of annexes.entries()) {
    const occupe = [...centraux.filter((_, i) => i !== rang).flat(), ...agrements]
    const objets: Array<{ maillages: Mesh[]; boites: Boite[] }> = []
    for (const m of liste) {
      const b = boite(m)
      const voisins = objets.filter((o) => o.boites.some((x) => seTouchent(x, b, 0.3)))
      const objet = { maillages: [m, ...voisins.flatMap((o) => o.maillages)], boites: [b, ...voisins.flatMap((o) => o.boites)] }
      for (const v of voisins) objets.splice(objets.indexOf(v), 1)
      objets.push(objet)
    }
    const prises: Boite[] = []
    const gene = (boites: Boite[]) =>
      boites.some((b) => voie.some((p) => p.x > b.min.x - 2.7 && p.x < b.max.x + 2.7 && p.z > b.min.z - 2.7 && p.z < b.max.z + 2.7 && b.min.y < p.y + 9 && b.max.y > p.y)) ||
      boites.some((b) => [...occupe, ...prises].some((x) => seTouchent(x, b, -0.3)))
    // Les plus gros d'abord : la grange ou la butte choisit sa place avant les vaches et les sapins.
    for (const o of objets.sort((x, y) => y.maillages.length - x.maillages.length)) {
      const depart = o.maillages.map((m) => m.position.clone())
      // La voie passe à `rail` du quai, dans le repère de la gare : de l'autre côté, c'est son reflet.
      const rail = -signes[rang]! * 5.2
      const libre = PLACES_LIBRES.some(([dx, dz, autreCote]) => {
        o.maillages.forEach((m, i) => {
          const d = depart[i]!
          const z = d.z + signes[rang]! * dz
          m.position.set(d.x + dx, d.y, autreCote ? 2 * rail - z : z)
        })
        o.boites = o.maillages.map(boite)
        return !gene(o.boites)
      })
      if (!libre) o.maillages.forEach((m) => m.dispose())
      else {
        gardes.push(...o.maillages)
        prises.push(...o.boites)
      }
    }
    agrements.push(...prises)
  }
  return gardes
}

export interface Quai {
  /** Où se tiennent ceux qui attendent. */
  attente: TransformNode
  centre: { x: number; z: number }
  /** Le panneau, que les vues au ras du sol rapetissent. */
  blason: Mesh
  /** La lanterne du quai, pour y accrocher sa lumière la nuit. */
  lanterne: Vector3
}

/** Un quai, sa petite gare, son panneau, sa lanterne et son décor à elle. */
export function quai(scene: Scene, g: DefGare, p: PlaceGare, decor: Mesh[], annexes: Mesh[]): Quai {
  const signe = p.signe
  const centre = { x: p.x * U, z: p.y * U }
  const racine = new TransformNode(`gare-${g.id}`, scene)
  racine.position.set(centre.x, p.z * U, centre.z)
  racine.rotation.y = tourner(p.cap)
  // Dans le repère du quai, z positif est à gauche de la voie : `signe` éloigne le bâtiment des rails.
  const a = atelier(scene, decor, racine, signe)
  const { ici, poser, bois, maison, fer, laiton } = a
  poser(bloc(scene, peinture(scene, '#cbb48c', { genre: 'bois', motif: 'planches', echelle: 2 }), [19, 1.4, 4.6], { ...ici(0, 0.7, 0), rayon: 0.2 }))
  poser(bloc(scene, peinture(scene, g.couleur), [19, 0.34, 0.5], { ...ici(0, 1.42, -2.15), rayon: 0.12 }))
  maison(0, 5, 8, 4.2, 4.6, '#f4e6c4', g.couleur, -1)
  // La marquise : un auvent de bois sur deux poteaux, devant la porte.
  for (const x of [-3.4, 3.4]) poser(rouleau(scene, fer, 0.25, 3.4, { ...ici(x, 3, 1.9), pans: 8 }))
  const auvent = bloc(scene, peinture(scene, '#fbf1d8'), [8.2, 0.22, 1.9], { ...ici(0, 4.85, 2.2), rayon: 0.1 })
  auvent.rotation.x = -signe * 0.18
  poser(auvent)
  // Le banc.
  poser(bloc(scene, bois('#a9743f'), [2.6, 0.2, 0.9], { ...ici(-7.2, 2.2, 1.6), rayon: 0.08 }))
  poser(bloc(scene, bois('#a9743f'), [2.6, 0.8, 0.18], { ...ici(-7.2, 2.85, 2.05), rayon: 0.08 }))
  for (const x of [-8.2, -6.2]) poser(bloc(scene, fer, [0.18, 0.8, 0.8], { ...ici(x, 1.75, 1.6), rayon: 0.05 }))
  // La lanterne.
  poser(rouleau(scene, fer, 0.3, 5.4, { ...ici(-8.8, 4, -0.6), pans: 10 }))
  poser(bloc(scene, peinture(scene, '#fff2c4', { genre: 'lampe' }), [0.75, 0.95, 0.75], { ...ici(-8.8, 7.1, -0.6), rayon: 0.18 }))
  poser(tourne(scene, fer, [[0.75, 0], [0.2, 0.45], [0, 0.6]], ici(-8.8, 7.55, -0.6)))
  poser(rouleau(scene, bois('#6d5a3a'), 0.6, 10, ici(8.4, 6, 1)))
  poser(boule(scene, laiton, 0.8, ici(8.4, 11, 1)))
  signature(scene, g.id, atelier(scene, annexes, racine, signe))

  const monde = racine.computeWorldMatrix(true)
  const blason = panneau(scene, g, Vector3.TransformCoordinates(new Vector3(8.4, 12.6, signe * 1), monde))
  const attente = new TransformNode('attente', scene)
  attente.parent = racine
  attente.position.set(0, 1.4, 0)
  return { attente, centre, blason, lanterne: Vector3.TransformCoordinates(new Vector3(-8.8, 7, -signe * 0.6), monde) }
}

/**
 * La gare du circuit de la famille : le bâtiment et son quai sont ceux d'« En relief » (dessinés avec le reste) ;
 * le jeu n'y ajoute que son panneau, sa lanterne et ceux qui attendent. `gare` nulle : faute de place à côté de
 * la voie, un petit quai au bord du rail.
 */
export function quaiFiche(scene: Scene, g: DefGare, gare: { x: number; y: number; cap: number } | null, voie: { x: number; y: number; cap: number }, coeur: Mesh[]): Quai {
  const ou = gare ?? voie
  const racine = new TransformNode(`gare-${g.id}`, scene)
  racine.position.set(ou.x * U, 0, ou.y * U)
  racine.rotation.y = tourner(ou.cap)
  // Le quai d'« En relief » est à 45 mm du milieu de la gare, côté voie (à gauche de son cap).
  const z = gare ? 4.5 : 5.2
  const a = atelier(scene, coeur, racine, 1)
  if (!gare) a.poser(bloc(scene, a.bois('#c9c4b8'), [11.8, 0.6, 2.6], { ...a.ici(0, 0.3, z), rayon: 0.2 }))
  const hauteur = 0.6
  a.poser(rouleau(scene, a.bois('#6d5a3a'), 0.5, 9.5, a.ici(6.6, 4.75, z)))
  a.poser(rouleau(scene, a.fer, 0.3, 5.4, { ...a.ici(-6.6, 3.3, z), pans: 10 }))
  a.poser(bloc(scene, peinture(scene, '#fff2c4', { genre: 'lampe' }), [0.75, 0.95, 0.75], { ...a.ici(-6.6, 6.4, z), rayon: 0.18 }))
  const monde = racine.computeWorldMatrix(true)
  const blason = panneau(scene, g, Vector3.TransformCoordinates(new Vector3(6.6, 11, z), monde))
  const attente = new TransformNode('attente', scene)
  attente.parent = racine
  attente.position.set(0, hauteur, z)
  return { attente, centre: { x: ou.x * U, z: ou.y * U }, blason, lanterne: Vector3.TransformCoordinates(new Vector3(-6.6, 6.4, z), monde) }
}

/** Le panneau d'une gare : sa forme et sa couleur, qu'on lit sans savoir lire. */
function panneau(scene: Scene, g: DefGare, ou: Vector3): Mesh {
  const blason = embleme(scene, g.forme, g.couleur, 3.6)
  // Posé dans le repère de la scène : un panneau qui fait face à la caméra, enfant d'un quai tourné, quittait son poteau.
  blason.position.copyFrom(ou)
  blason.billboardMode = 7
  // Un contour sombre : le triangle jaune se voyait mal sur son disque blanc.
  const contour = embleme(scene, g.forme, '#17251f', 4.5)
  contour.parent = blason
  contour.position.z = 0.07
  const fond = embleme(scene, 'rond', '#ffffff', 5.8)
  fond.parent = blason
  fond.position.z = 0.15
  marquerRepere(blason, 5.8, 0.09)
  return blason
}
