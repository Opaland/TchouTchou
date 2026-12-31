/**
 * La planche d'étiquettes des bacs (lot 103) : pour chaque sorte de pièce de la caisse, son dessin à l'échelle 1, son
 * nom et combien il doit y en avoir. Les feuilles sont composées ici, en millimètres : rien n'est laissé au
 * navigateur, qui couperait une étiquette en deux au changement de page.
 */
import type { Catalogue } from './circuit'
import { dessinEtiquette, type DessinEtiquette } from './contours'
import { dansLOrdre, longueurAffichee, type Inventaire } from './pieces'

/** Le cadre utile, debout : il tient sur une feuille A4 comme sur une feuille américaine, 8 mm de marge comprise. */
export const FEUILLE = { largeur: 190, hauteur: 262 }
/** En haut de la première feuille : la règle de 10 cm qui vérifie que l'imprimante n'a pas réduit la page. */
export const ENTETE = 26
const ECART = 4
/** Le bas de l'étiquette : le nom et le nombre. */
export const PIED = 14
/** Le blanc autour du dessin. */
export const BORD = 3
/** La plus petite étiquette : deux par rangée, le nom s'y lit sans se couper. */
const LARGEUR_MIN = (FEUILLE.largeur - ECART) / 2

export interface Etiquette {
  piece: string
  nom: string
  /** « environ 24 cm » ; `null` pour une pièce sans longueur utile. */
  mesure: string | null
  nombre: number
  dessin: DessinEtiquette
  /** Taille de l'étiquette, dans son sens de lecture. */
  largeur: number
  hauteur: number
  /**
   * Plus longue que la plus longue étiquette : le milieu est retiré, et l'on garde de chaque bout cette longueur, en
   * millimètres. Le dessin reste à l'échelle 1, les deux morceaux séparés par une brisure.
   */
  coupe?: number
}

/** Une étiquette à sa place : `debout`, elle est tournée d'un quart de tour, le long de la feuille. */
export interface EtiquettePosee extends Etiquette {
  x: number
  y: number
  debout: boolean
}

/** Le blanc de la brisure, entre les deux morceaux. */
export const BRISURE = 8

function etiquette(id: string, nombre: number, cat: Catalogue, largeur: number): Etiquette | null {
  const p = cat.get(id)
  if (!p) return null
  const dessin = dessinEtiquette(p, largeur, cat.get('courbe-grande')?.rayon)
  const { minX, maxX, minY, maxY } = dessin.boite
  const long = maxX - minX
  const place = FEUILLE.hauteur - 2 * BORD
  const base = { piece: id, nom: p.nom, mesure: longueurAffichee(p), nombre, dessin, hauteur: maxY - minY + 2 * BORD + PIED }
  if (long > place) return { ...base, largeur: FEUILLE.hauteur, coupe: (place - BRISURE) / 2 }
  const voulue = long + 2 * BORD
  return { ...base, largeur: voulue <= LARGEUR_MIN ? LARGEUR_MIN : voulue <= FEUILLE.largeur ? FEUILLE.largeur : FEUILLE.hauteur }
}

/** Les feuilles, étiquettes placées. Vide si la caisse l'est. */
export function planche(inv: Inventaire, cat: Catalogue, largeur: number): EtiquettePosee[][] {
  const toutes = dansLOrdre(inv).flatMap(([id, q]) => (q > 0 ? (etiquette(id, q, cat, largeur) ?? []) : []))
  const couchees = toutes.filter((e) => e.largeur <= FEUILLE.largeur)
  const longues = toutes.filter((e) => e.largeur > FEUILLE.largeur)
  // Les petites deux par deux, de même hauteur ou presque ; chaque sorte de rangée garde l'ordre de « Mes rails ».
  const petites = couchees.filter((e) => e.largeur < FEUILLE.largeur).sort((a, b) => a.hauteur - b.hauteur)
  const rangees: Etiquette[][] = []
  for (let i = 0; i < petites.length; i += 2) rangees.push(petites.slice(i, i + 2))
  rangees.push(...couchees.filter((e) => e.largeur === FEUILLE.largeur).map((e) => [e]))

  const feuilles: EtiquettePosee[][] = []
  /** Où commence la place libre de chaque feuille. Chaque rangée va sur la première qui peut la prendre : moins de papier. */
  const libre: number[] = []
  for (const rangee of rangees) {
    const hauteur = Math.max(...rangee.map((e) => e.hauteur))
    let n = libre.findIndex((y) => y + hauteur <= FEUILLE.hauteur)
    if (n < 0) {
      n = feuilles.push([]) - 1
      libre.push(n === 0 ? ENTETE : 0)
    }
    // Dans une rangée, toutes prennent la hauteur de la plus haute : on découpe d'un seul coup de ciseaux.
    rangee.forEach((e, i) => feuilles[n]!.push({ ...e, hauteur, x: i * (LARGEUR_MIN + ECART), y: libre[n]!, debout: false }))
    libre[n]! += hauteur + ECART
  }
  // Les longues, debout, sur toute la hauteur : l'en-tête n'y a pas de place, elles ont leurs propres feuilles.
  let x = Infinity
  for (const e of longues) {
    if (x + e.hauteur > FEUILLE.largeur) {
      // Toujours une feuille d'en-tête devant : la règle de 10 cm ne manque jamais.
      if (feuilles.length === 0) feuilles.push([])
      feuilles.push([])
      x = 0
    }
    feuilles.at(-1)!.push({ ...e, x, y: 0, debout: true })
    x += e.hauteur + ECART
  }
  return feuilles
}
