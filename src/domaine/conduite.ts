/**
 * Conduite du train : allures, accélération, ralentissements, et le chemin
 * suivi le long de la voie. Millimètres, secondes, degrés. Sans interface.
 */

export type Allure = 'arret' | 'doucement' | 'vite'

/** Vitesse visée sur le plat, en millimètres par seconde. */
export const VITESSES: Record<Allure, number> = { arret: 0, doucement: 150, vite: 330 }

const ACCELERATION = 150
const FREINAGE = 240

/**
 * Vitesse visée à cet endroit de la voie. `pente` : dénivelé par millimètre
 * parcouru, positif en montée. `courbure` : inverse du rayon, signe indifférent.
 */
export function vitesseCible(allure: Allure, pente: number, courbure: number): number {
  const montee = 1 - Math.min(0.22, Math.max(0, pente) * 0.6)
  const descente = 1 + Math.min(0.08, Math.max(0, -pente) * 0.2)
  const virage = 1 - Math.min(0.15, Math.abs(courbure) * 30)
  return VITESSES[allure] * montee * descente * virage
}

/** Rapproche la vitesse de sa cible, sans saut : le train démarre et freine en douceur. */
export function approcher(vitesse: number, cible: number, dt: number): number {
  if (vitesse < cible) return Math.min(cible, vitesse + ACCELERATION * dt)
  return Math.max(cible, vitesse - FREINAGE * dt)
}

/** Angle, en degrés, dont le train penche vers l'intérieur d'une courbe. */
export function devers(vitesse: number, courbure: number): number {
  const angle = vitesse * courbure * 3.5
  return Math.max(-7, Math.min(7, angle)) || 0
}

export interface Point3 {
  x: number
  y: number
  z: number
}

export interface Parcours {
  /** Longueur d'un tour complet. Nulle si la voie n'a pas au moins deux points. */
  total: number
  position: (distance: number) => Point3
  /** Dénivelé par millimètre parcouru, positif en montée. */
  pente: (distance: number) => number
  /** Inverse du rayon ; positif quand la voie tourne à gauche. */
  courbure: (distance: number, portee?: number) => number
}

/** Chemin fermé passant par les points donnés, parcouru à distance constante. */
export function creerParcours(points: Point3[]): Parcours {
  const n = points.length
  const cumul: number[] = [0]
  for (let i = 1; i <= n; i++) {
    const a = points[i - 1]!
    const b = points[i % n]!
    cumul.push(cumul[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z))
  }
  const total = n >= 2 ? cumul[n]! : 0
  if (total <= 0) {
    const fixe = points[0] ?? { x: 0, y: 0, z: 0 }
    return { total: 0, position: () => ({ ...fixe }), pente: () => 0, courbure: () => 0 }
  }
  const position = (distance: number): Point3 => {
    const s = ((distance % total) + total) % total
    let bas = 0
    let haut = n
    while (haut - bas > 1) {
      const milieu = (bas + haut) >> 1
      if (cumul[milieu]! <= s) bas = milieu
      else haut = milieu
    }
    const a = points[bas]!
    const b = points[(bas + 1) % n]!
    const segment = cumul[bas + 1]! - cumul[bas]!
    const t = segment > 0 ? (s - cumul[bas]!) / segment : 0
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }
  }
  return {
    total,
    position,
    pente(distance) {
      const portee = Math.min(10, total / 4)
      return (position(distance + portee).z - position(distance - portee).z) / (2 * portee) || 0
    },
    courbure(distance, portee = 15) {
      const p = Math.min(portee, total / 4)
      const a = position(distance - p)
      const b = position(distance)
      const c = position(distance + p)
      let ecart = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x)
      if (ecart > Math.PI) ecart -= 2 * Math.PI
      if (ecart < -Math.PI) ecart += 2 * Math.PI
      return ecart / p || 0
    },
  }
}
