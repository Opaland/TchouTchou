/**
 * Ce qui distingue en relief une pièce traversée tout droit : la route et les
 * barrières du passage à niveau, la clochette, les arcs d'un pont. Le rail lui-même est déjà
 * posé ; on n'ajoute ici que ce qui dépasse. Dessiné une seule fois, pour la nouvelle vue comme pour three.js.
 * Repère local : x dans le sens de la marche, y vers le haut, z vers la droite du train ; l'origine est au milieu
 * de la pièce, au niveau du sol de la voie. Millimètres.
 */
import { DEMI_RIVIERE, DEPASSEMENT_ROUTE, type Habit } from '../domaine/pieces'
import { BITUME, HABITS } from '../vues/couleurs'
import { arche, boite as cube, cylindre, deplacer, dome, pivoter, type Matiere, type Solide } from './solides'

const bois = (couleur: string): Matiere => ({ couleur, rugosite: 0.7, sorte: 'peinte' })

/** `cap` : tournée autour de la verticale, en radians. */
const boite = (l: number, h: number, p: number, couleur: string, x: number, y: number, z: number, cap = 0): Solide => deplacer(pivoter(cube(l, h, p, bois(couleur)), cap), x, y, z)

/** Des arcs dressés le long de la voie, d'un côté : `nombre` demi-cercles bout à bout, aplatis : un arc de pont est plus large que haut. */
function arcs(longueur: number, nombre: number, z: number, couleur: string, base: number): Solide[] {
  const rayon = longueur / nombre / 2
  return Array.from({ length: nombre }, (_, i) => deplacer(arche(rayon - 4, 4, 6, 16, 0.62, bois(couleur)), -longueur / 2 + rayon * (2 * i + 1), base, z))
}

/** `auSol` : posé sur l'herbe, le petit pont a sa rivière dessous. `croise` : un Y de croisement. Le train le prend en biais : chaque branche porte les deux rainures où passent ses roues. */
export function construireHabit(habit: Habit, longueur: number, largeur: number, epaisseur: number, croise = false, auSol = false): Solide[] {
  const g: Solide[] = []
  const bord = largeur / 2
  if (habit === 'passage') {
    // La route de bitume, de part et d'autre du rail et un peu plus loin que la pièce, sa ligne blanche au milieu.
    const dessus = epaisseur - 2
    const travers = longueur / 2 + DEPASSEMENT_ROUTE
    for (const cote of [-1, 1]) {
      g.push(boite(longueur - 8, dessus, travers - bord, BITUME, 0, dessus / 2, cote * (bord + (travers - bord) / 2)))
      for (let z = bord + 4; z + 14 <= travers - 2; z += 23) g.push(boite(5, 0.6, 14, '#ffffff', 0, dessus + 0.3, cote * (z + 7)))
      // Une demi-barrière de chaque côté de la voie : son poteau est hors de la chaussée, à droite de qui
      // arrive par la route (z > 0 arrive vers les z décroissants, sa droite est vers les x positifs),
      // et elle ferme sa moitié de route, jusqu'à la ligne blanche.
      const z = cote * (bord + 16)
      const pivot = (cote * longueur) / 2
      g.push(boite(8, epaisseur + 34, 8, '#f4f4f0', pivot, (epaisseur + 34) / 2, z))
      const pan = longueur / 8
      for (let i = 0; i < 4; i++) g.push(boite(pan, 6, 5, i % 2 === 0 ? '#d63a2f' : '#f4f4f0', pivot - cote * pan * (i + 0.5), 30 + epaisseur, z))
    }
  } else if (habit === 'clochette') {
    const z = bord + 14
    g.push(boite(longueur * 0.5, epaisseur, 22, '#e6c88f', 0, epaisseur / 2, z - 3))
    g.push(boite(4, 30, 4, '#22302a', 0, 15 + epaisseur, z))
    g.push(deplacer(dome(13, 14, 8, bois('#f2b632'), true), 0, 26 + epaisseur, z))
  } else if (habit === 'pont-arcs' || habit === 'grand-pont') {
    if (habit === 'pont-arcs' && auSol) {
      // Une berge de sable et l'eau, en travers sous la voie, aux coins arrondis.
      const nappe = (demi: number, long: number, haut: number, couleur: string) => {
        g.push({ ...boite(2 * demi, haut, 2 * (long - demi), couleur, 0, haut / 2, 0), ombre: false })
        for (const bout of [-1, 1]) g.push(deplacer(cylindre(demi, demi, haut, 16, bois(couleur)), 0, haut / 2, bout * (long - demi)))
      }
      nappe(longueur * 0.33, DEMI_RIVIERE, 1, '#d9c79a')
      nappe(longueur * 0.33 - 6, DEMI_RIVIERE - 6, 2.2, '#4aa3d8')
    }
    const couleur = habit === 'pont-arcs' ? '#d63a2f' : '#f07a1c'
    for (const cote of [-1, 1]) {
      g.push(...arcs(longueur, habit === 'pont-arcs' ? 2 : 3, cote * (bord + 4), couleur, epaisseur - 2))
      g.push(boite(longueur, 5, 5, couleur, 0, epaisseur - 1, cote * (bord + 4)))
    }
  } else if (habit === 'plaque') {
    // La plaque à huit côtés, sous le rail du milieu qui dépasse d'elle.
    const r = longueur / 2 / Math.cos(Math.PI / 8)
    g.push(deplacer(pivoter(cylindre(r, r, epaisseur - 3, 8, bois(HABITS.plaque.fond)), Math.PI / 8), 0, (epaisseur - 3) / 2, 0))
    // Le rond qui tourne, plus clair : sur l'herbe verte, l'octogone seul se perdrait.
    g.push(deplacer(cylindre(longueur * 0.42, longueur * 0.42, 1, 24, bois('#9fd8b4')), 0, epaisseur - 2.5, 0))
  } else if (habit === 'y-un' || habit === 'y-deux') {
    // Deux branches de bois en biais, chacune sa rainure : écartées du côté large, réunies du côté étroit.
    const ouvre = habit === 'y-deux' ? 1 : -1
    const biais = Math.atan(bord / longueur)
    const l = Math.hypot(longueur, bord)
    for (const cote of [-1, 1]) {
      const rainure = (z: number, large: number, couleur: string) => boite(l, 1, large, couleur, 0, epaisseur + 0.9, (cote * bord) / 2 + z, -cote * ouvre * biais)
      g.push(boite(l, epaisseur, largeur, '#e6c88f', 0, epaisseur / 2 + 0.3, (cote * bord) / 2, -cote * ouvre * biais))
      if (croise) for (const r of [-1, 1]) g.push(rainure(r * largeur * 0.25, largeur * 0.14, '#7a5a2a'))
      else g.push(rainure(0, 7, '#a97f3f'))
    }
  } else {
    // L'aiguillage : le début de la voie qui s'écarte, du côté annoncé.
    const cote = habit === 'aiguillage-gauche' ? -1 : 1
    const pas = 6
    for (let k = 0; k < pas; k++) {
      const t = (k + 0.5) / pas
      g.push(boite(longueur / pas + 4, epaisseur - 1, largeur, '#e6c88f', -longueur / 2 + longueur * t, (epaisseur - 1) / 2, cote * longueur * 0.36 * t * t, -cote * Math.atan(0.72 * t)))
    }
  }
  return g
}
