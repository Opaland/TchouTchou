/** Des formes partagées par le plan et les petits dessins de « Mes rails ». */
import { avancerPartiel, type Catalogue, type Element, type Pose } from '../domaine/circuit'

export interface Branche {
  /** Angle parcouru par la branche, en degrés, et celui où le bois s'arrête : entre les deux, le liseré de la coupe. */
  angle: number
  angleBois: number
  /** Tracés du bord et du bois. Repère : x dans le sens de la marche, y vers la droite du train, origine au milieu de la pièce. */
  bord: string
  bois: string
  /** Les deux rainures où roulent les roues, sur le bois. */
  rainures: [string, string]
  /** Le milieu de la coupe, et ses deux coins. */
  fin: { x: number; y: number }
  coins: [{ x: number; y: number }, { x: number; y: number }]
}

/**
 * La branche d'un aiguillage : un arc de cercle parti de l'entrée, comme une courbe, qui
 * s'écarte assez pour que son bout soit une coupe d'équerre entièrement visible à côté du
 * rail tout droit. `cote` vaut -1 à gauche du train, 1 à droite ; `angle` est celui que la branche parcourt, en degrés.
 */
export function brancheAiguillage(longueur: number, rayon: number, largeur: number, cote: -1 | 1, angle = 45): Branche {
  // Le bois s'arrête un peu avant : le bord dépasse et ferme la coupe, comme au bout d'un rail.
  const angleBois = angle - (largeur * 0.1 * 180) / (Math.PI * rayon)
  const point = (degres: number, ecart = 0) => {
    const a = (degres * Math.PI) / 180
    return { x: -longueur / 2 + (rayon + ecart) * Math.sin(a), y: cote * (rayon - (rayon + ecart) * Math.cos(a)) }
  }
  const arc = (degres: number, ecart = 0) => {
    const de = point(0, ecart)
    const a = point(degres, ecart)
    return `M${de.x.toFixed(1)} ${de.y.toFixed(1)}A${rayon + ecart} ${rayon + ecart} 0 0 ${cote === 1 ? 1 : 0} ${a.x.toFixed(1)} ${a.y.toFixed(1)}`
  }
  return { angle, angleBois, bord: arc(angle), bois: arc(angleBois), rainures: [arc(angleBois, -largeur * 0.25), arc(angleBois, largeur * 0.25)], fin: point(angle), coins: [point(angle, -largeur / 2), point(angle, largeur / 2)] }
}

/** Un trait le long d'une pièce posée, de `de` à `a` (0 à 1), à `decalage` millimètres de son axe. */
export function ligne(depart: Pose, e: Element, cat: Catalogue, de: number, a: number, decalage: number): string {
  const n = 8
  const pts: string[] = []
  for (let k = 0; k <= n; k++) {
    const p = avancerPartiel(depart, e, cat, de + ((a - de) * k) / n)
    const cap = (p.cap * Math.PI) / 180
    const x = p.x - Math.sin(cap) * decalage
    const y = p.y + Math.cos(cap) * decalage
    pts.push(`${x.toFixed(1)},${(-y).toFixed(1)}`)
  }
  return `M${pts.join('L')}`
}
