import * as THREE from 'three'
import { DEPASSEMENT_ROUTE, type Habit } from '../domaine/pieces'
import { BITUME, HABITS } from '../vues/couleurs'

/**
 * Ce qui distingue en relief une pièce traversée tout droit : la route et les
 * barrières du passage à niveau, la clochette, les arcs d'un pont. Le rail lui-même est déjà
 * posé ; on n'ajoute ici que ce qui dépasse. Repère local : x dans le sens de la
 * marche, y vers le haut, z vers la droite du train ; l'origine est au milieu
 * de la pièce, au niveau du sol de la voie.
 */

const matieres = new Map<string, THREE.MeshStandardMaterial>()
/** Une matière par couleur, partagée : les morceaux de même teinte sont réunis ensuite. */
function mat(couleur: string): THREE.MeshStandardMaterial {
  let m = matieres.get(couleur)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.7, side: THREE.DoubleSide })
    matieres.set(couleur, m)
  }
  return m
}

function boite(l: number, h: number, p: number, couleur: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), mat(couleur))
  m.position.set(x, y, z)
  m.castShadow = true
  return m
}

/** Des arcs dressés le long de la voie, d'un côté : `nombre` demi-cercles bout à bout. */
function arcs(longueur: number, nombre: number, z: number, couleur: string, base: number): THREE.Mesh[] {
  const rayon = longueur / nombre / 2
  return Array.from({ length: nombre }, (_, i) => {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(rayon - 4, 4, 6, 16, Math.PI), mat(couleur))
    // Aplati : un arc de pont est plus large que haut.
    arc.scale.y = 0.62
    arc.position.set(-longueur / 2 + rayon * (2 * i + 1), base, z)
    arc.castShadow = true
    return arc
  })
}

export function habitEnRelief(habit: Habit, longueur: number, largeur: number, epaisseur: number): THREE.Group {
  const g = new THREE.Group()
  const bord = largeur / 2
  if (habit === 'passage') {
    // La route de bitume, de part et d'autre du rail et un peu plus loin que la pièce, sa ligne blanche au milieu.
    const dessus = epaisseur - 2
    const travers = longueur / 2 + DEPASSEMENT_ROUTE
    for (const cote of [-1, 1]) {
      g.add(boite(longueur - 8, dessus, travers - bord, BITUME, 0, dessus / 2, cote * (bord + (travers - bord) / 2)))
      for (let z = bord + 4; z + 14 <= travers - 2; z += 23) g.add(boite(5, 0.6, 14, '#ffffff', 0, dessus + 0.3, cote * (z + 7)))
      // Une demi-barrière de chaque côté de la voie : son poteau est hors de la chaussée, à droite de qui
      // arrive par la route (z > 0 arrive vers les z décroissants, sa droite est vers les x positifs),
      // et elle ferme sa moitié de route, jusqu'à la ligne blanche.
      const z = cote * (bord + 16)
      const pivot = (cote * longueur) / 2
      g.add(boite(8, epaisseur + 34, 8, '#f4f4f0', pivot, (epaisseur + 34) / 2, z))
      const pan = longueur / 8
      for (let i = 0; i < 4; i++) g.add(boite(pan, 6, 5, i % 2 === 0 ? '#d63a2f' : '#f4f4f0', pivot - cote * pan * (i + 0.5), 30 + epaisseur, z))
    }
  } else if (habit === 'clochette') {
    const z = bord + 14
    g.add(boite(longueur * 0.5, epaisseur, 22, '#e6c88f', 0, epaisseur / 2, z - 3))
    g.add(boite(4, 30, 4, '#22302a', 0, 15 + epaisseur, z))
    const cloche = new THREE.Mesh(new THREE.SphereGeometry(13, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#f2b632'))
    cloche.position.set(0, 26 + epaisseur, z)
    cloche.castShadow = true
    g.add(cloche)
  } else if (habit === 'pont-arcs' || habit === 'grand-pont') {
    const couleur = habit === 'pont-arcs' ? '#d63a2f' : '#f07a1c'
    for (const cote of [-1, 1]) {
      g.add(...arcs(longueur, habit === 'pont-arcs' ? 2 : 3, cote * (bord + 4), couleur, epaisseur - 2))
      g.add(boite(longueur, 5, 5, couleur, 0, epaisseur - 1, cote * (bord + 4)))
    }
  } else if (habit === 'plaque') {
    // La plaque à huit côtés, sous le rail du milieu qui dépasse d'elle.
    const r = longueur / 2 / Math.cos(Math.PI / 8)
    const plaque = new THREE.Mesh(new THREE.CylinderGeometry(r, r, epaisseur - 3, 8), mat(HABITS.plaque.fond))
    plaque.position.y = (epaisseur - 3) / 2
    plaque.rotation.y = Math.PI / 8
    plaque.receiveShadow = true
    g.add(plaque)
    // Le rond qui tourne, plus clair : sur l'herbe verte, l'octogone seul se perdrait.
    const rond = new THREE.Mesh(new THREE.CylinderGeometry(longueur * 0.42, longueur * 0.42, 1, 24), mat('#9fd8b4'))
    rond.position.y = epaisseur - 2.5
    g.add(rond)
  } else if (habit === 'y-un' || habit === 'y-deux') {
    // Deux branches de bois en biais, chacune sa rainure : écartées du côté large, réunies du côté étroit.
    const ouvre = habit === 'y-deux' ? 1 : -1
    const biais = Math.atan(bord / longueur)
    const l = Math.hypot(longueur, bord)
    for (const cote of [-1, 1]) {
      for (const [h, large, couleur, y] of [[epaisseur, largeur, '#e6c88f', epaisseur / 2 + 0.3], [1, 7, '#a97f3f', epaisseur + 0.9]] as const) {
        const branche = boite(l, h, large, couleur, 0, y, (cote * bord) / 2)
        branche.rotation.y = -cote * ouvre * biais
        g.add(branche)
      }
    }
  } else {
    // L'aiguillage : le début de la voie qui s'écarte, du côté annoncé.
    const cote = habit === 'aiguillage-gauche' ? -1 : 1
    const pas = 6
    for (let k = 0; k < pas; k++) {
      const t = (k + 0.5) / pas
      const morceau = boite(longueur / pas + 4, epaisseur - 1, largeur, '#e6c88f', -longueur / 2 + longueur * t, (epaisseur - 1) / 2, cote * longueur * 0.36 * t * t)
      morceau.rotation.y = -cote * Math.atan(0.72 * t)
      g.add(morceau)
    }
  }
  return g
}
