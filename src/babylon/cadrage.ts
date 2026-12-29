/** Le cadrage d'ouverture : d'où regarder pour que tout le circuit tienne dans l'image, au plus près. Pur calcul. */
import { GRAND_CIRCUIT } from '../domaine/relief'
import { U } from '../jeu/rendu/outils'

export type Point3 = [number, number, number]

const unitaire = ([x, y, z]: Point3): Point3 => {
  const l = Math.hypot(x, y, z)
  return [x / l, y / l, z / l]
}
const scalaire = (a: Point3, b: Point3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** De la cible vers l'œil : de trois quarts, d'assez haut. */
export const DE_FACE = unitaire([0.12, 0.78, -0.92])
/** Le même regard, d'un quart de tour : un long circuit tient alors dans la hauteur d'un téléphone debout. */
export const DE_COTE: Point3 = [DE_FACE[2], DE_FACE[1], -DE_FACE[0]]
/** Une part de l'image reste libre autour du circuit. */
const PLEIN = 0.9

export interface Cadrage {
  cible: Point3
  recul: number
}

/**
 * Le point regardé et la plus petite distance d'où tous les points tiennent dans l'image. De trois quarts, la
 * perspective grossit le devant : on déplace le point regardé, vers le fond puis de côté, jusqu'à ce qu'il reste
 * autant de marge en haut qu'en bas, à gauche qu'à droite.
 */
export function cadrer(points: Point3[], depuis: Point3, ouverture: number, aspect: number): Cadrage {
  if (points.length === 0) return { cible: [0, 0, 0], recul: 100 }
  const bornes = (axe: 0 | 2) => points.reduce<[number, number]>(([a, b], p) => [Math.min(a, p[axe]), Math.max(b, p[axe])], [Infinity, -Infinity])
  const [x0, x1] = bornes(0)
  const [z0, z1] = bornes(2)
  const centre: Point3 = [(x0 + x1) / 2, 0, (z0 + z1) / 2]
  const taille = Math.max(x1 - x0, z1 - z0, 40)
  const plat = Math.hypot(depuis[0], depuis[2])
  const fond: Point3 = [-depuis[0] / plat, 0, -depuis[2] / plat]
  const droite: Point3 = [-depuis[2] / plat, 0, depuis[0] / plat]
  const haut: Point3 = [fond[0] * depuis[1], plat, fond[2] * depuis[1]]
  const v = Math.tan(ouverture / 2) * PLEIN
  const h = v * aspect
  const viser = (avance: number, cote: number): Point3 => [centre[0] + fond[0] * avance + droite[0] * cote, 0, centre[2] + fond[2] * avance + droite[2] * cote]
  /** Le recul qu'exige chaque bord de l'image quand on regarde ce point-là. */
  const essayer = (cible: Point3) => {
    const bords = { dessus: 15, dessous: 15, droite: 15, gauche: 15 }
    for (const point of points) {
      const p: Point3 = [point[0] - cible[0], point[1] - cible[1], point[2] - cible[2]]
      const pres = scalaire(p, depuis)
      const [x, y] = [scalaire(p, droite) / h, scalaire(p, haut) / v]
      bords.dessus = Math.max(bords.dessus, pres + y)
      bords.dessous = Math.max(bords.dessous, pres - y)
      bords.droite = Math.max(bords.droite, pres + x)
      bords.gauche = Math.max(bords.gauche, pres - x)
    }
    return bords
  }
  /** Le décalage, entre `-taille` et `taille`, où `trop` change de signe. */
  const equilibrer = (trop: (decalage: number) => boolean): number => {
    let [pres, loin] = [-taille, taille]
    for (let i = 0; i < 14; i++) {
      const milieu = (pres + loin) / 2
      if (trop(milieu)) pres = milieu
      else loin = milieu
    }
    return (pres + loin) / 2
  }
  const avance = equilibrer((a) => {
    const b = essayer(viser(a, 0))
    return b.dessus > b.dessous
  })
  const cote = equilibrer((c) => {
    const b = essayer(viser(avance, c))
    return b.droite > b.gauche
  })
  const cible = viser(avance, cote)
  return { cible, recul: Math.max(...Object.values(essayer(cible))) }
}

/** Un grand circuit paraît minuscule : on le regarde par le côté quand l'œil y gagne au moins un sixième. */
export function ouvrir(points: Point3[], ouverture: number, aspect: number): Cadrage & { depuis: Point3 } {
  const face = { ...cadrer(points, DE_FACE, ouverture, aspect), depuis: DE_FACE }
  const etendue = (axe: 0 | 2) => points.reduce((m, p) => Math.max(m, p[axe]), -Infinity) - points.reduce((m, p) => Math.min(m, p[axe]), Infinity)
  if (Math.max(etendue(0), etendue(2)) < GRAND_CIRCUIT * U) return face
  const travers = { ...cadrer(points, DE_COTE, ouverture, aspect), depuis: DE_COTE }
  return travers.recul * 1.2 < face.recul ? travers : face
}
