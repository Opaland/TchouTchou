import * as THREE from 'three'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { placerCoffret, type GenreJouet, type Jouet } from '../domaine/coffret'
import type { Decor } from '../domaine/decor'
import { fusionner } from './fusion'

/**
 * Les jouets en bois autour de la voie : formes simples et rondes, bois nu et couleurs
 * franches. Rien ne bouge : tout est réuni en quelques objets, pour le téléphone.
 */
export interface Coffret {
  groupe: THREE.Group
  /** Un point par jouet, là où les parcours regardent ce qui est peint. */
  reperes: { niveau: string; point: THREE.Vector3 }[]
  definirNuit: (nuit: boolean) => void
}

const BOIS = '#e6c88f'
const BOIS_FONCE = '#b98a52'
const ROUGE = '#d63a2f'
const BLEU = '#2a5fb0'
const JAUNE = '#f2b632'
const VERT = '#3f9a55'
const SOMBRE = '#2b3138'
const BLANC = '#fff8ea'

/** Sous quel nom chaque jouet se signale aux parcours, et à quelle hauteur on le regarde. */
const VISEES: Record<GenreJouet, [string, number]> = {
  grue: ['grue', 70],
  eglise: ['village', 30],
  boutique: ['village', 24],
  voiture: ['vehicule', 18],
  camion: ['vehicule', 18],
  bus: ['vehicule', 24],
  pompiers: ['vehicule', 20],
  promeneurs: ['promeneur', 18],
  sapin: ['arbre-jouet', 30],
  boule: ['arbre-jouet', 44],
  feu: ['feu', 40],
  banc: ['banc', 8],
}

export function creerCoffret(c: Circuit, cat: Catalogue, largeur: number, decor: readonly Decor[], recueillir?: (j: Jouet, objet: THREE.Object3D) => void): Coffret {
  const jouets = placerCoffret(c, cat, largeur, decor)

  // Peu de facettes : le budget de triangles de la vue est petit, et ces jouets sont petits à l'écran.
  const cube = new THREE.BoxGeometry(1, 1, 1)
  const rond = new THREE.CylinderGeometry(1, 1, 1, 8)
  const tige = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true)
  const boule = new THREE.SphereGeometry(1, 8, 6)
  const cone = new THREE.ConeGeometry(1, 1, 8, 1, true)
  const pyramide = new THREE.ConeGeometry(1, 1, 4, 1, true).rotateY(Math.PI / 4)
  const fut = new THREE.CylinderGeometry(0.6, 1, 1, 8)

  const teintes = new Map<string, THREE.MeshStandardMaterial>()
  const mat = (couleur: string): THREE.MeshStandardMaterial => {
    let m = teintes.get(couleur)
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.75 })
      teintes.set(couleur, m)
    }
    return m
  }
  const vitre = new THREE.MeshStandardMaterial({ color: '#bfe3f2', emissive: '#ffcf4a', emissiveIntensity: 0, roughness: 0.4 })

  const fixe = new THREE.Group()
  let g = fixe
  const piece = (geo: THREE.BufferGeometry, m: THREE.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number): THREE.Mesh => {
    const o = new THREE.Mesh(geo, m)
    o.scale.set(sx, sy, sz)
    o.position.set(x, y, z)
    // Ni roues, ni yeux, ni vitres dans l'ombre : chaque ombre redessine la forme, et le budget est petit.
    o.castShadow = m !== vitre && Math.max(sx, sy, sz) >= 14
    g.add(o)
    return o
  }
  /** Boîte posée : `y` est sa base. */
  const bloc = (couleur: string, l: number, h: number, p: number, x: number, y: number, z: number) => piece(cube, mat(couleur), l, h, p, x, y + h / 2, z)
  const fenetre = (l: number, h: number, p: number, x: number, y: number, z: number) => piece(cube, vitre, l, h, p, x, y, z)

  /** Deux essieux de roues en bois, chacune avec son moyeu sombre. L'avant du véhicule est vers +x. */
  const roues = (demi: number, large: number) => {
    for (const x of [-demi, demi])
      for (const z of [-large, large]) {
        piece(rond, mat(BOIS_FONCE), 8, 5, 8, x, 8, z).rotation.x = Math.PI / 2
        bloc(SOMBRE, 4, 4, 6.4, x, 6, z)
      }
  }

  const vitres = (x: number, y: number, l: number, large: number) => {
    for (const z of [-large, large]) fenetre(l, 9, 1.2, x, y, z)
  }

  const dessiner: Record<GenreJouet, (j: Jouet) => void> = {
    grue: () => {
      // Socle en bois, mât jaune, flèche, contrepoids et crochet qui tient une caisse.
      bloc(BOIS, 44, 10, 44, -14, 0, 0)
      bloc(BOIS_FONCE, 26, 6, 26, -14, 10, 0)
      bloc(JAUNE, 11, 118, 11, -14, 16, 0)
      bloc(ROUGE, 24, 20, 22, -14, 110, 0)
      fenetre(1.2, 9, 14, -1.6, 122, 0)
      bloc(JAUNE, 62, 8, 8, 24, 134, 0)
      bloc(JAUNE, 22, 8, 8, -36, 134, 0)
      bloc(SOMBRE, 16, 16, 16, -44, 118, 0)
      piece(cone, mat(ROUGE), 7, 14, 7, -14, 149, 0)
      bloc(SOMBRE, 1.6, 66, 1.6, 46, 68, 0)
      piece(cube, mat(SOMBRE), 6.8, 6.8, 6.8, 46, 66, 0)
      bloc(BOIS, 20, 17, 20, 46, 45, 0)
      for (const h of [47, 57]) bloc(BOIS_FONCE, 21, 3, 21, 46, h, 0)
      // Au pied, les caisses qui attendent leur tour.
      bloc(BLEU, 18, 14, 18, 24, 0, 18)
      bloc(ROUGE, 18, 14, 18, 30, 0, -16)
      bloc(BOIS, 15, 13, 15, 30, 14, -16)
    },
    eglise: () => {
      bloc(BLANC, 40, 36, 30, 8, 0, 0)
      piece(pyramide, mat(ROUGE), 30, 22, 23, 8, 47, 0)
      bloc(BOIS, 22, 62, 22, -18, 0, 0)
      piece(pyramide, mat(BLEU), 18, 36, 18, -18, 80, 0)
      piece(cube, mat(JAUNE), 5.95, 5.95, 5.95, -18, 100, 0)
      piece(rond, mat(BLANC), 7, 2, 7, -18, 50, 11.5).rotation.x = Math.PI / 2
      bloc(SOMBRE, 1.4, 5.5, 1, -18, 50, 12.8)
      bloc(BOIS_FONCE, 11, 18, 1.5, -18, 0, 11.6)
      for (const x of [0, 17]) fenetre(8, 16, 1.5, x, 19, 15.6)
    },
    boutique: () => {
      // La boulangerie, son store rayé et son pain en enseigne.
      bloc(BOIS, 46, 38, 30, 0, 0, 0)
      bloc(BOIS_FONCE, 52, 6, 36, 0, 38, 0)
      for (let i = 0; i < 6; i++) piece(cube, mat(i % 2 ? BLANC : ROUGE), 7.6, 3, 14, -19 + i * 7.6, 27, 20).rotation.x = 0.35
      fenetre(24, 15, 1.5, -8, 13, 15.6)
      bloc(BLEU, 11, 21, 1.5, 14, 0, 15.6)
      piece(boule, mat('#d9952f'), 14, 7, 6, 0, 50, 12)
    },
    voiture: (j) => {
      const teinte = [ROUGE, BLEU, VERT, JAUNE][j.variante % 4]!
      bloc(teinte, 50, 13, 24, 0, 8, 0)
      bloc(BOIS, 26, 14, 22, -4, 21, 0)
      vitres(-4, 28, 17, 11.3)
      piece(cube, mat(BLANC), 4.42, 4.42, 4.42, 25, 15, 8)
      piece(cube, mat(BLANC), 4.42, 4.42, 4.42, 25, 15, -8)
      roues(15, 13)
    },
    camion: () => {
      // Le camion de bois : trois rondins sanglés derrière la cabine.
      bloc(BOIS_FONCE, 66, 7, 24, 0, 9, 0)
      bloc(VERT, 20, 24, 24, 23, 16, 0)
      vitres(25, 31, 11, 12.3)
      for (const [y, z] of [[22, -7], [22, 7], [34, 0]] as const) {
        piece(rond, mat(BOIS), 6.5, 42, 6.5, -11, y, z).rotation.z = Math.PI / 2
        piece(rond, mat(BOIS_FONCE), 4, 43, 4, -11, y, z).rotation.z = Math.PI / 2
      }
      for (const x of [-26, 4]) bloc(SOMBRE, 3, 26, 28, x, 16, 0).scale.z = 2
      roues(22, 14)
    },
    bus: () => {
      bloc(JAUNE, 68, 32, 26, 0, 8, 0)
      bloc(BLANC, 64, 5, 24, 0, 40, 0)
      for (const x of [-21, -5, 11]) vitres(x, 30, 12, 13.3)
      vitres(27, 26, 9, 13.3)
      fenetre(1.2, 12, 20, 34.3, 30, 0)
      roues(22, 14)
    },
    pompiers: () => {
      bloc(ROUGE, 62, 18, 26, 0, 8, 0)
      bloc(ROUGE, 20, 16, 26, 21, 26, 0)
      vitres(23, 35, 12, 13.3)
      // La grande échelle, couchée.
      for (const z of [-7, 7]) piece(cube, mat(BOIS), 52, 3, 3, -8, 34, z).rotation.z = 0.12
      for (let x = -30; x <= 14; x += 9) piece(cube, mat(BOIS), 2.4, 2.4, 14, x, 34 + (x + 8) * 0.12, 0)
      piece(cube, mat(BLEU), 6.8, 7.65, 6.8, 22, 45, 0)
      roues(20, 14)
    },
    promeneurs: (j) => {
      // Des bonshommes de bois tourné : un grand et un petit, têtes rondes.
      const teintes2 = [ROUGE, BLEU, VERT, JAUNE, '#e8739a']
      const personne = (x: number, z: number, t: number, teinte: string) => {
        piece(fut, mat(teinte), 9 * t, 25 * t, 9 * t, x, 12.5 * t, z)
        piece(boule, mat(BOIS), 7.5 * t, 7.5 * t, 7.5 * t, x, 31 * t, z)
        for (const dx of [-2.6, 2.6]) piece(cube, mat(SOMBRE), 1.87 * t, 1.87 * t, 1.87 * t, x + dx * t, 32 * t, z + 7 * t)
        if (t === 1) {
          piece(rond, mat(SOMBRE), 8.5, 1.6, 8.5, x, 36.5, z)
          piece(rond, mat(SOMBRE), 5.5, 7, 5.5, x, 40, z)
        }
      }
      personne(-7, 0, 1, teintes2[j.variante % 5]!)
      personne(10, 3, 0.7, teintes2[(j.variante + 2) % 5]!)
    },
    sapin: (j) => {
      // Des disques de plus en plus petits, enfilés sur une tige, sur son pied rond.
      piece(rond, mat(BOIS), 12, 5, 12, 0, 2.5, 0)
      piece(tige, mat(BOIS_FONCE), 3, 14, 3, 0, 11, 0)
      const vert = j.variante % 2 ? '#2f8f4e' : '#4fae4f'
      for (const [r, y] of [[17, 20], [13, 34], [9, 47]] as const) piece(cone, mat(vert), r, 18, r, 0, y, 0)
    },
    boule: (j) => {
      piece(rond, mat(BOIS), 12, 5, 12, 0, 2.5, 0)
      piece(tige, mat(BOIS_FONCE), 3.5, 30, 3.5, 0, 20, 0)
      piece(boule, mat(['#6dbf57', '#4fae4f', '#f0a43a'][j.variante % 3]!), 17, 19, 17, 0, 46, 0)
    },
    feu: () => {
      piece(rond, mat(BOIS), 9, 5, 9, 0, 2.5, 0)
      bloc(SOMBRE, 3.5, 34, 3.5, 0, 5, 0)
      bloc(SOMBRE, 11, 26, 8, 0, 36, 0)
      for (const [teinte, y] of [[ROUGE, 57], [JAUNE, 49], ['#46c65a', 41]] as const) piece(cube, mat(teinte), 5.78, 5.78, 4.08, 0, y, 4.2)
    },
    banc: () => {
      for (const x of [-11, 11]) bloc(SOMBRE, 3, 8, 12, x, 0, 0)
      bloc(BOIS, 30, 3, 13, 0, 8, 0)
      bloc(BOIS_FONCE, 30, 9, 2.5, 0, 13, -6)
    },
  }

  const reperes: Coffret['reperes'] = []
  for (const j of jouets) {
    g = new THREE.Group()
    dessiner[j.genre](j)
    g.position.set(j.x, 0, -j.y)
    g.rotation.y = (j.cap * Math.PI) / 180
    fixe.add(g)
    recueillir?.(j, g)
    const [niveau, haut] = VISEES[j.genre]
    reperes.push({ niveau, point: new THREE.Vector3(j.x, haut, -j.y) })
  }

  const commune = new THREE.MeshStandardMaterial({ roughness: 0.75, vertexColors: true })
  const groupe = fusionner(fixe, { peintes: new Set(teintes.values()), commune })

  return {
    groupe,
    reperes,
    definirNuit(nuit) {
      vitre.emissiveIntensity = nuit ? 1.6 : 0
      vitre.color.set(nuit ? '#ffe9a8' : '#bfe3f2')
    },
  }
}
