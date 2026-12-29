/** Les trains du jeu, en jouet de bois peint et de laiton : locomotive à vapeur, wagon et petits bonshommes. */
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { GenreVehicule } from '../domaine/trains'
import type { Forme } from '../domaine/partie'
import { anneau, bloc, boule, embleme, figer, maillage, marquerRepere, peinture, rouleau, tourne, type Genre } from './outils'

export interface Objet {
  racine: TransformNode
  /** Fait tourner les roues et les bielles : le chemin parcouru depuis le dernier appel, négatif en marche arrière. */
  rouler: (distance: number) => void
  /** La locomotive de la rame. */
  loco?: boolean
  cheminee?: TransformNode
  /** Le phare, et les pistons d'où sort la vapeur. */
  phare?: TransformNode
  /** Les bonshommes assis, à redessiner quand la liste change. */
  assis: TransformNode
  /** La hauteur où l'on s'assoit, quand la caisse est plus haute qu'un wagonnet, en centimètres. */
  assise?: number
  /** Sa taille rapportée à celle des grands trains : les bonshommes se serrent d'autant. */
  gabarit?: number
  /** D'où l'on regarde depuis la cabine : en avant du milieu et en hauteur, en centimètres. */
  poste?: { avance: number; haut: number }
  maillages: Mesh[]
}

function matieres(scene: Scene, couleur: string) {
  const teinte = (c: string, genre?: Genre) => peinture(scene, c, { genre, train: true })
  return {
    peint: teinte(couleur),
    creme: teinte('#f3e3bb'),
    rouge: teinte('#b23526'),
    sombre: teinte('#27332e'),
    noir: teinte('#33383a', 'metal'),
    acier: teinte('#c9cdd1', 'metal'),
    laiton: teinte('#e2b04a', 'metal'),
    bois: teinte('#d9a864', 'bois'),
    lampe: teinte('#fff2c4', 'lampe'),
    braise: teinte('#ff7a1e', 'braise'),
  }
}

type Matieres = ReturnType<typeof matieres>

/** Une roue à rayons, dans le plan x/y ; `dehors` dit de quel côté dépasse le maneton. */
function roue(scene: Scene, m: Matieres, r: number, dehors: 1 | -1, maneton: number): TransformNode {
  const n = new TransformNode('roue', scene)
  const pieces: Mesh[] = []
  const bandage = anneau(scene, m.noir, 2 * r - 0.28, 0.3, { pans: 20 })
  const jante = anneau(scene, m.rouge, 2 * r - 0.75, 0.24, { pans: 20 })
  for (const a of [bandage, jante]) {
    a.rotation.x = Math.PI / 2
    a.scaling.y = 1.7
    pieces.push(a)
  }
  for (let i = 0; i < 4; i++) {
    const rayon = bloc(scene, m.rouge, [2 * r - 0.6, 0.2, 0.22], { rayon: 0.07 })
    rayon.rotation.z = (i * Math.PI) / 4
    pieces.push(rayon)
  }
  const moyeu = rouleau(scene, m.laiton, r * 0.55, 0.62, { pans: 16 })
  moyeu.rotation.x = Math.PI / 2
  pieces.push(moyeu)
  if (maneton > 0) {
    pieces.push(bloc(scene, m.rouge, [r * 0.55, r * 0.95, 0.3], { x: -r * 0.55, rayon: 0.2 }))
    const pin = rouleau(scene, m.acier, 0.3, 0.55, { x: maneton, z: dehors * 0.4, pans: 10 })
    pin.rotation.x = Math.PI / 2
    pieces.push(pin)
  }
  figer(pieces, n)
  return n
}

/** Le toit bombé de la cabine. */
function toitBombe(scene: Scene, matiere: PBRMaterial, x0: number, x1: number, demi: number, y: number, fleche: number): Mesh {
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const pas = 12
  for (const [epaisseur, sens] of [[0.32, 1], [0, -1]] as const) {
    const base = positions.length / 3
    for (let i = 0; i <= pas; i++) {
      const z = -demi + (2 * demi * i) / pas
      const h = y + fleche * (1 - (z / demi) ** 2) + epaisseur
      const pente = (-2 * fleche * z) / demi ** 2
      const l = Math.hypot(1, pente)
      for (const x of [x0, x1]) {
        positions.push(x, h, z)
        normals.push(0, sens / l, (-pente * sens) / l)
        uvs.push(x / 6, z / 6)
      }
      if (i < pas) {
        const k = base + i * 2
        indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
      }
    }
  }
  // La tranche, devant et derrière.
  for (const [x, sens] of [[x0, -1], [x1, 1]] as const) {
    const base = positions.length / 3
    for (let i = 0; i <= pas; i++) {
      const z = -demi + (2 * demi * i) / pas
      const h = y + fleche * (1 - (z / demi) ** 2)
      positions.push(x, h, z, x, h + 0.32, z)
      normals.push(sens, 0, 0, sens, 0, 0)
      uvs.push(z / 6, 0, z / 6, 0.1)
      if (i < pas) {
        const k = base + i * 2
        indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
      }
    }
  }
  const m = maillage(scene, 'toit-cabine', positions, normals, uvs, indices)
  m.material = matiere
  m.receiveShadows = true
  return m
}

function locomotive(scene: Scene, couleur: string): Objet {
  const m = matieres(scene, couleur)
  const racine = new TransformNode('locomotive', scene)
  const corps: Mesh[] = []
  const x = (...liste: Mesh[]) => corps.push(...liste)
  const couche = (forme: Mesh) => {
    forme.rotation.z = -Math.PI / 2
    return forme
  }

  // Le châssis et le tablier.
  x(bloc(scene, m.sombre, [11.2, 1.1, 2.5], { y: 2.45 }))
  x(bloc(scene, m.sombre, [11.4, 0.32, 4.5], { y: 3.72, rayon: 0.12 }))
  for (const z of [-2.24, 2.24]) x(bloc(scene, m.laiton, [11.4, 0.14, 0.08], { y: 3.72, z, rayon: 0.03 }))

  // La chaudière, ses cerclages de laiton et la boîte à fumée.
  x(couche(rouleau(scene, m.peint, 3.5, 5.8, { x: 1.1, y: 5.45, pans: 36 })))
  for (const px of [-0.6, 1.3, 3.2]) {
    const cercle = anneau(scene, m.laiton, 3.52, 0.17, { x: px, y: 5.45, pans: 28 })
    cercle.rotation.z = Math.PI / 2
    x(cercle)
  }
  x(bloc(scene, m.sombre, [6.4, 0.9, 2.2], { x: 1.5, y: 4.05 }))
  x(couche(rouleau(scene, m.noir, 3.7, 1.5, { x: 4.7, y: 5.45, pans: 36 })))
  const porte = boule(scene, m.noir, 2.9, { x: 5.4, y: 5.45 })
  porte.scaling.x = 0.34
  x(porte)
  const cercle = anneau(scene, m.laiton, 2.75, 0.15, { x: 5.55, y: 5.45, pans: 24 })
  cercle.rotation.z = Math.PI / 2
  x(cercle)
  for (const a of [0.5, -0.5]) {
    const poignee = bloc(scene, m.acier, [0.14, 1.1, 0.14], { x: 5.95, y: 5.45, rayon: 0.05 })
    poignee.rotation.x = a * 1.8
    x(poignee)
  }
  x(boule(scene, m.laiton, 0.4, { x: 5.97, y: 5.45 }))

  // La cheminée évasée, les dômes et le sifflet.
  x(tourne(scene, m.noir, [[0.85, 0], [0.62, 0.35], [0.55, 1.7], [0.9, 2.35], [0.98, 2.65], [0.72, 2.72], [0.6, 2.55]], { x: 4.55, y: 7.05 }))
  x(anneau(scene, m.laiton, 1.78, 0.18, { x: 4.55, y: 9.45 }))
  x(tourne(scene, m.laiton, [[1.05, 0], [0.9, 0.2], [0.85, 0.9], [0.62, 1.35], [0.25, 1.55], [0, 1.6]], { x: 2.2, y: 6.95 }))
  x(tourne(scene, m.peint, [[0.85, 0], [0.7, 0.2], [0.65, 0.65], [0.35, 0.95], [0, 1.02]], { x: 0.25, y: 7 }))
  x(anneau(scene, m.laiton, 1.4, 0.12, { x: 0.25, y: 7.25 }))
  x(rouleau(scene, m.laiton, 0.22, 1.2, { x: -1.1, y: 7.7, pans: 10 }), rouleau(scene, m.laiton, 0.46, 0.35, { x: -1.1, y: 8.35, pans: 12, haut: 0.2 }))
  for (const z of [-1.55, 1.55]) x(couche(rouleau(scene, m.acier, 0.13, 6, { x: 1.4, y: 6.45, z: z * 1.02, pans: 8 })))

  // Le phare.
  x(bloc(scene, m.laiton, [0.9, 1.05, 1.05], { x: 5.3, y: 7.65, rayon: 0.25 }))
  x(couche(rouleau(scene, m.lampe, 0.82, 0.12, { x: 5.8, y: 7.65 })))
  const verre = anneau(scene, m.acier, 0.86, 0.12, { x: 5.86, y: 7.65 })
  verre.rotation.z = Math.PI / 2
  x(verre)
  x(bloc(scene, m.sombre, [0.5, 0.5, 0.5], { x: 5.0, y: 7.15 }))

  // La traverse avant, ses tampons et le chasse-pierres.
  x(bloc(scene, m.rouge, [0.8, 1.15, 4.4], { x: 5.85, y: 3.15 }))
  for (const z of [-1.45, 1.45]) x(couche(rouleau(scene, m.acier, 0.42, 0.8, { x: 6.5, y: 3.15, z })), couche(rouleau(scene, m.laiton, 0.9, 0.22, { x: 6.95, y: 3.15, z })))
  for (let i = -3; i <= 3; i++) {
    const barre = bloc(scene, m.rouge, [0.22, 2.1, 0.22], { x: 6.35 - Math.abs(i) * 0.14, y: 1.75, z: i * 0.55, rayon: 0.08 })
    barre.rotation.z = 0.55
    x(barre)
  }
  x(bloc(scene, m.rouge, [0.35, 0.25, 4], { x: 6.8, y: 0.95, rayon: 0.1 }))

  // La cabine : des panneaux, de vraies fenêtres ouvertes et le toit bombé.
  x(bloc(scene, m.sombre, [3.9, 0.3, 4.5], { x: -3.75, y: 3.95 }))
  for (const z of [-2.1, 2.1]) {
    x(bloc(scene, m.peint, [3.8, 2.1, 0.3], { x: -3.75, y: 5.05, z, rayon: 0.12 }))
    for (const px of [-5.5, -2]) x(bloc(scene, m.peint, [0.34, 2.5, 0.3], { x: px, y: 7.25, z, rayon: 0.1 }))
    x(bloc(scene, m.peint, [3.8, 0.45, 0.3], { x: -3.75, y: 8.5, z, rayon: 0.1 }))
    x(bloc(scene, m.laiton, [3.3, 0.14, 0.34], { x: -3.75, y: 6.1, z: z * 1.02, rayon: 0.05 }))
    x(bloc(scene, m.creme, [2.3, 1, 0.1], { x: -3.75, y: 5.05, z: z * 1.08, rayon: 0.04 }))
    const plaque = anneau(scene, m.laiton, 0.9, 0.12, { x: -3.75, y: 5.05, z: z * 1.11 })
    plaque.rotation.x = Math.PI / 2
    x(plaque)
  }
  x(bloc(scene, m.peint, [0.3, 3.3, 4.2], { x: -1.95, y: 5.65, rayon: 0.12 }))
  for (const z of [-2, 2]) x(bloc(scene, m.peint, [0.3, 1.45, 0.34], { x: -1.95, y: 7.95, z, rayon: 0.1 }))
  x(bloc(scene, m.peint, [0.3, 1.9, 4.2], { x: -5.55, y: 4.95, rayon: 0.12 }))
  x(toitBombe(scene, m.sombre, -6.15, -1.45, 2.65, 8.65, 0.75))
  x(bloc(scene, m.braise, [0.15, 0.9, 1.3], { x: -2.2, y: 4.9, rayon: 0.05 }))
  x(anneau(scene, m.laiton, 1.7, 0.2, { x: -2.2, y: 4.9 }))
  corps[corps.length - 1]!.rotation.z = Math.PI / 2
  for (const z of [-1.1, 1.1]) {
    // Deux manomètres : cadran clair et aiguille.
    x(couche(rouleau(scene, m.laiton, 0.62, 0.18, { x: -2.2, y: 6.55, z })))
    x(couche(rouleau(scene, m.creme, 0.46, 0.2, { x: -2.24, y: 6.55, z })))
    const aiguille = bloc(scene, m.sombre, [0.03, 0.22, 0.04], { x: -2.36, y: 6.62, z: z + 0.04, rayon: 0.01 })
    aiguille.rotation.x = z > 0 ? 0.7 : -0.5
    x(aiguille)
  }
  x(bloc(scene, m.lampe, [0.5, 0.25, 0.5], { x: -3.7, y: 8.85, rayon: 0.1 }))

  // Les cylindres à vapeur et l'attelage arrière.
  for (const z of [-1.95, 1.95]) {
    x(couche(rouleau(scene, m.peint, 1.35, 1.7, { x: 4.75, y: 1.95, z })))
    for (const px of [3.95, 5.6]) x(couche(rouleau(scene, m.laiton, 1.45, 0.18, { x: px, y: 1.95, z })))
    x(bloc(scene, m.noir, [1.6, 0.16, 0.16], { x: 3.3, y: 2.42, z, rayon: 0.05 }))
  }
  x(couche(rouleau(scene, m.acier, 0.9, 0.5, { x: -5.95, y: 2.7 })))

  const maillages = figer(corps, racine)
  const corpsFondu = maillages.length

  // Les roues : deux grandes motrices et un petit essieu porteur de chaque côté.
  const R = 1.55
  const yR = R + 0.4
  const CRANK = 0.72
  const roues: Array<{ n: TransformNode; r: number; phase: number }> = []
  const bielles: Array<{ cote: number; phase: number; couplage: Mesh; principale: Mesh; crosse: Mesh }> = []
  for (const cote of [-1, 1] as const) {
    const phase = cote < 0 ? 0 : Math.PI / 2
    for (const [px, r, pin] of [[-2.55, R, CRANK], [0.85, R, CRANK], [4.1, 0.85, 0]] as const) {
      const n = roue(scene, m, r, cote, pin)
      n.parent = racine
      n.position.set(px, r + 0.4, cote * 1.72)
      roues.push({ n, r, phase })
    }
    const couplage = bloc(scene, m.acier, [3.8, 0.3, 0.18], { rayon: 0.12, parent: racine })
    const principale = bloc(scene, m.acier, [2.7, 0.26, 0.16], { rayon: 0.1, parent: racine })
    const crosse = bloc(scene, m.acier, [0.6, 0.55, 0.3], { rayon: 0.14, parent: racine })
    bielles.push({ cote, phase, couplage, principale, crosse })
    maillages.push(couplage, principale, crosse)
  }
  for (const { n } of roues) maillages.push(...(n.getChildMeshes() as Mesh[]))
  // La menuiserie fine : roues, bielles et crosses.
  for (const p of maillages.slice(corpsFondu)) p.metadata = { menu: true }

  let chemin = 0
  const rouler = (distance: number) => {
    chemin += distance
    for (const { n, r, phase } of roues) n.rotation.z = phase - chemin / r
    for (const b of bielles) {
      const a = b.phase - chemin / R
      const [dx, dy] = [CRANK * Math.cos(a), CRANK * Math.sin(a)]
      b.couplage.position.set(-0.85 + dx, yR + dy, b.cote * 2.2)
      const pin = { x: 0.85 + dx, y: yR + dy }
      // La crosse glisse à plat ; la bielle motrice la relie au maneton.
      const crosse = pin.x + Math.sqrt(2.6 ** 2 - (pin.y - 1.95) ** 2)
      b.crosse.position.set(crosse, 1.95, b.cote * 2.3)
      b.principale.position.set((pin.x + crosse) / 2, (pin.y + 1.95) / 2, b.cote * 2.36)
      b.principale.rotation.z = Math.atan2(1.95 - pin.y, crosse - pin.x)
    }
  }
  rouler(0)

  const cheminee = new TransformNode('bouche', scene)
  cheminee.parent = racine
  cheminee.position.set(4.55, 9.7, 0)
  const phare = new TransformNode('phare', scene)
  phare.parent = racine
  phare.position.set(6.1, 7.65, 0)
  const assis = new TransformNode('assis', scene)
  assis.parent = racine
  return { racine, rouler, loco: true, cheminee, phare, assis, maillages }
}

function wagon(scene: Scene, couleur: string): Objet {
  const m = matieres(scene, couleur)
  const racine = new TransformNode('wagon', scene)
  const corps: Mesh[] = []
  const x = (...liste: Mesh[]) => corps.push(...liste)
  x(bloc(scene, m.sombre, [8.6, 0.8, 2.5], { y: 2.1 }))
  x(bloc(scene, m.bois, [9, 0.55, 4.3], { y: 2.75, rayon: 0.16 }))
  for (const z of [-1.95, 1.95]) {
    for (const [y, mat] of [[3.45, m.peint], [4.3, m.peint], [5.15, m.creme]] as const) x(bloc(scene, mat, [8.7, 0.72, 0.36], { y, z, rayon: 0.14 }))
    for (const px of [-4.25, -1.45, 1.45, 4.25]) x(bloc(scene, m.peint, [0.45, 2.75, 0.5], { x: px, y: 4.25, z: z * 1.03 }))
    for (const px of [-4.25, 4.25]) x(boule(scene, m.laiton, 0.55, { x: px, y: 5.75, z: z * 1.03 }))
  }
  for (const px of [-4.3, 4.3]) for (const [y, mat] of [[3.45, m.peint], [4.3, m.peint], [5.15, m.creme]] as const) x(bloc(scene, mat, [0.36, 0.72, 3.6], { x: px, y, rayon: 0.14 }))
  for (const s of [-1, 1]) {
    const tige = rouleau(scene, m.acier, 0.36, 0.9, { x: s * 4.9, y: 2.5, pans: 10 })
    tige.rotation.z = Math.PI / 2
    const aimant = rouleau(scene, s > 0 ? m.noir : m.acier, 0.95, 0.35, { x: s * 5.35, y: 2.5, pans: 18 })
    aimant.rotation.z = Math.PI / 2
    x(tige, aimant)
  }
  const maillages = figer(corps, racine)
  const roues: TransformNode[] = []
  for (const px of [-2.8, 2.8]) {
    for (const cote of [-1, 1] as const) {
      const n = roue(scene, m, 1.15, cote, 0)
      n.parent = racine
      n.position.set(px, 1.55, cote * 1.72)
      roues.push(n)
      for (const p of n.getChildMeshes() as Mesh[]) {
        p.metadata = { menu: true }
        maillages.push(p)
      }
    }
  }
  let chemin = 0
  const assis = new TransformNode('assis', scene)
  assis.parent = racine
  return {
    racine,
    assis,
    maillages,
    rouler: (distance) => {
      chemin += distance
      for (const n of roues) n.rotation.z = -chemin / 1.15
    },
  }
}

export function vehicule(scene: Scene, genre: GenreVehicule, couleur: string): Objet {
  return genre === 'locomotive' ? locomotive(scene, couleur) : wagon(scene, couleur)
}

/** Un bonhomme en bois tourné, avec au-dessus de la tête la forme et la couleur de sa gare. */
export function bonhomme(scene: Scene, couleur: string, forme: Forme, parent: TransformNode): TransformNode {
  const b = new TransformNode('bonhomme', scene)
  b.parent = parent
  const bois = peinture(scene, '#f0cfa4', { genre: 'bois' })
  const corps = tourne(scene, couleur, [[0, 0], [0.85, 0], [0.9, 0.35], [0.55, 1.5], [0.42, 2.1], [0, 2.25]], { parent: b, pans: 16 })
  const tete = boule(scene, bois, 1.35, { y: 2.75, parent: b })
  const chapeau = tourne(scene, peinture(scene, '#27332e'), [[0.82, 0], [0.8, 0.12], [0.45, 0.18], [0.4, 0.62], [0, 0.68]], { y: 3.2, parent: b, pans: 14 })
  const yeux = [-0.24, 0.24].map((z) => boule(scene, '#27332e', 0.17, { x: 0.63, y: 2.85, z, parent: b }))
  for (const p of [corps, tete, chapeau, ...yeux]) p.isPickable = false
  const signe = embleme(scene, forme, couleur, 1.6)
  signe.parent = b
  signe.position.y = 5.3
  signe.billboardMode = 7
  const contour = embleme(scene, forme, '#17251f', 2.05)
  contour.parent = signe
  contour.position.z = 0.05
  marquerRepere(signe, 2.05, 0.06)
  return b
}

/** La braise et les lampes s'allument selon l'heure. */
export function allumer(scene: Scene, nuit: number) {
  peinture(scene, '#ff7a1e', { genre: 'braise' }).emissiveColor = new Color3(1, 0.28, 0.04).scale(0.6 + nuit)
  peinture(scene, '#fff2c4', { genre: 'lampe' }).emissiveColor = new Color3(1, 0.78, 0.4).scale(0.15 + 1.6 * nuit)
}
