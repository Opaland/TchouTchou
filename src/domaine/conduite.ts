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

/** Les crans de la manette du poste de conduite : le frein, l'élan (rien), et trois forces de traction. */
export const CRANS = [-1, 0, 1, 2, 3] as const
export type Cran = (typeof CRANS)[number]

/** Ce que chaque cran de traction demande, en part de « Vite » : le premier va comme « Doucement ». */
const FORCES: Partial<Record<Cran, number>> = { 1: VITESSES.doucement / VITESSES.vite, 2: 0.73, 3: 1 }
/** Traction plus douce que celle des trois boutons : on sent le train prendre de la vitesse. */
const TRACTION = 85
/** Ce que perd un train dont on vient de baisser la manette, par seconde. */
const RETENUE = 80
/** Ce que perd un train qui file, par seconde. */
const FROTTEMENT = 16
/** Ce que la pente ajoute ou retire, par seconde, pour un dénivelé de un pour un. */
const PESANTEUR = 260
/** Une descente ne l'emballe pas : au plus un dixième au-dessus de « Vite ». */
const EMBALLEMENT = 1.1

/** La vitesse après `dt` secondes, manette sur `cran`. À l'arrêt, seule la traction fait partir le train. */
export function conduire(vitesse: number, cran: Cran, pente: number, courbure: number, dt: number): number {
  if (cran < 0) return Math.max(0, vitesse - FREINAGE * dt)
  const cible = cran > 0 ? vitesseCible('vite', pente, courbure) * FORCES[cran]! : 0
  if (vitesse < cible) return Math.min(cible, vitesse + TRACTION * dt)
  if (vitesse <= 0) return 0
  // Un cran de traction tient sa vitesse : le baisser ralentit pour de bon, avant une courbe par exemple.
  if (cran > 0) return Math.max(cible, vitesse - RETENUE * dt)
  // À l'élan, il file : la descente le pousse et la montée le retient.
  const file = vitesse - (FROTTEMENT + pente * PESANTEUR) * dt
  return Math.min(Math.max(0, file), Math.max(vitesse, VITESSES.vite * EMBALLEMENT))
}

/** Ce que montre le compteur : la vitesse du jouet, à l'échelle du vrai train. */
export function kmh(vitesse: number, vitesseMax: number): number {
  return Math.round(Math.min(1, Math.max(0, vitesse / VITESSES.vite)) * vitesseMax)
}

/** On regarde aussi loin devant : le temps de lever le pied avant la courbe. */
const REGARD = 200
const PAS_DU_REGARD = 40

/** La vitesse conseillée ici : pleine en ligne droite, réduite dès qu'une courbe approche. */
export function conseillee(parcours: Parcours, distance: number): number {
  let plus = 0
  for (let d = 0; d <= REGARD; d += PAS_DU_REGARD) plus = Math.max(plus, Math.abs(parcours.courbure(distance + d, 30)))
  // Une grande courbe Lillabo (rayon d'environ 18 cm) demande de rouler aux trois quarts : le deuxième cran.
  return VITESSES.vite * Math.max(0.6, 1 - plus * 50)
}

/** Le cadran va de -120° (arrêt) à +120° (pleine vitesse), 0° en haut. */
export const OUVERTURE_CADRAN = 240
/** En descente le train dépasse d'un dixième sa pleine vitesse : l'aiguille passe la dernière graduation, au lieu d'y rester collée. */
const DEPASSE = 1.12

/** L'angle de l'aiguille, en degrés, quand le train roule à `part` de sa pleine vitesse. */
export function angleCadran(part: number): number {
  return -OUVERTURE_CADRAN / 2 + OUVERTURE_CADRAN * Math.min(DEPASSE, Math.max(0, part))
}
