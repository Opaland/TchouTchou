import { echantillonner, type Catalogue, type Circuit } from './circuit'
import type { Decor } from './decor'

/**
 * Le jeu de la gare : des voyageurs attendent sur le quai, ils montent quand le train s'arrête
 * devant eux, et d'autres arrivent quand il est reparti. Rien ne se perd et rien ne presse.
 * Millimètres le long de la voie. Sans interface.
 */

/** Demi-longueur du quai : arrêté à moins de cela du milieu de la gare, le train est « à quai ». */
export const QUAI = 130
/** Au-delà, la gare ne borde pas la voie : on ne s'y arrête pas. */
const PORTEE = 150
const VOYAGEURS_MAX = 999
/** En dessous, le train est arrêté (millimètres par seconde). */
const IMMOBILE = 1
/** Au-delà, il est reparti : on ne dit plus que des voyageurs montent. */
const REPARTI = 60
/** Arrêté à moins de cela après le quai, le train l'a manqué de peu ; plus loin, on s'arrêtait ailleurs exprès. */
const MANQUE = 400

export interface Voyage {
  /** À bord, depuis l'ouverture de la vue. */
  voyageurs: number
  /** Sur le quai. */
  attendent: number
  /** Ceux qui viennent de monter, tant que le train n'est pas reparti : de quoi le dire à l'écran. */
  montes: number
  /** Arrêté juste après le quai : les voyageurs attendent toujours, et rien ne le disait (issue 375). */
  depasse?: true
}

export function debutVoyage(): Voyage {
  return { voyageurs: 0, attendent: 2, montes: 0 }
}

/**
 * L'endroit de la voie où s'arrêter devant la gare, en distance parcourue depuis le départ ;
 * `null` si la gare n'a pas trouvé de place le long de la voie.
 */
export function arretEnGare(c: Circuit, cat: Catalogue, decor: readonly Decor[]): number | null {
  const gare = decor.find((d) => d.genre === 'gare')
  const voie = echantillonner(c, cat, 6)
  if (!gare || voie.length < 2) return null
  let parcouru = 0
  let meilleur = { ecart: Infinity, distance: 0 }
  voie.forEach((p, i) => {
    if (i > 0) {
      const a = voie[i - 1]!
      parcouru += Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z)
    }
    const ecart = Math.hypot(p.x - gare.x, p.y - gare.y)
    if (ecart < meilleur.ecart) meilleur = { ecart, distance: parcouru }
  })
  return meilleur.ecart <= PORTEE ? meilleur.distance : null
}

/**
 * Où remettre le train quand on revient le voir : au même endroit du même tour, même si les rails ont été
 * remesurés entre-temps et que le tour n'a plus la même longueur.
 */
export function retrouver(distance: number, tourAvant: number, tour: number): number {
  return tourAvant > 0 ? (distance * tour) / tourAvant : 0
}

/** De combien le train a dépassé le milieu du quai (négatif : il n'y est pas encore), par le plus court. */
export function ecartAuQuai(distance: number, arret: number, tour: number): number {
  if (tour <= 0) return 0
  const e = (((distance - arret) % tour) + tour) % tour
  return e > tour / 2 ? e - tour : e
}

/**
 * Les fois où la locomotive est passée devant le quai. Le tour se compte de gare à gare, comme on le voit :
 * le premier passage ouvre le compte, chaque passage suivant ferme un tour.
 */
export function passages(distance: number, arret: number, tour: number): number {
  return tour > 0 && distance >= arret ? Math.floor((distance - arret) / tour) + 1 : 0
}

/** Le train, long de `longueur` derrière sa locomotive, a-t-il une voiture devant le quai ? */
export function aQuai(ecart: number, longueur = 0): boolean {
  return ecart >= -QUAI && ecart <= QUAI + longueur
}

/** Le train vient d'arriver au quai ou de le passer : l'envoyer à la gare lui fait faire un tour entier. */
export function justePasse(ecart: number, longueur = 0): boolean {
  return ecart >= -3 && ecart <= QUAI + longueur + MANQUE
}

/** À moins de cela avant le quai, un train qu'on arrête va jusqu'à la gare. */
export const APPROCHE = 450
const FREIN_DOUX = 200
const GLISSE = 75

/**
 * L'arrêt est demandé alors que la gare est juste devant : la vitesse à tenir pour venir s'arrêter au milieu
 * du quai, au lieu de s'immobiliser à quelques centimètres des voyageurs. `null` ailleurs : le train freine
 * comme partout. Un petit doigt qui appuie « à peu près devant la gare » réussit son arrêt.
 */
export function vitesseVersLeQuai(ecart: number, vitesse: number): number | null {
  if (ecart >= -3 || ecart < -APPROCHE) return null
  return Math.min(Math.max(vitesse, GLISSE), Math.sqrt(2 * FREIN_DOUX * -ecart))
}

/** Un à trois voyageurs, dans un ordre qui a l'air du hasard et reste le même d'une partie à l'autre. */
function prochains(voyageurs: number): number {
  return 1 + (((voyageurs * 2654435761) >>> 13) % 3)
}

/** Le voyage après une image : `distance` et `vitesse` sont celles de la locomotive, `longueur` celle du train derrière elle. */
export function avancerVoyage(v: Voyage, distance: number, vitesse: number, arret: number, tour: number, longueur = 0): Voyage {
  const ecart = ecartAuQuai(distance, arret, tour)
  if (aQuai(ecart, longueur) && Math.abs(vitesse) < IMMOBILE) {
    if (v.attendent === 0) return v
    const montes = Math.min(v.attendent, VOYAGEURS_MAX - v.voyageurs)
    return { voyageurs: v.voyageurs + montes, attendent: 0, montes }
  }
  if (Math.abs(vitesse) < IMMOBILE) {
    const manque = v.attendent > 0 && ecart > QUAI + longueur && ecart <= QUAI + longueur + MANQUE
    if (manque && !v.depasse) return { ...v, depasse: true }
  } else if (v.depasse) {
    const { voyageurs, attendent, montes } = v
    return { voyageurs, attendent, montes }
  }
  // Le train est reparti pour de bon : le quai se remplit pour le prochain arrêt. Sur un tout petit tour, « loin »
  // se compte à l'échelle du tour, sinon personne ne reviendrait jamais.
  const loin = Math.min(2 * QUAI, 0.4 * tour)
  if (v.attendent === 0 && (ecart < -loin || ecart > loin + longueur)) return { voyageurs: v.voyageurs, attendent: prochains(v.voyageurs), montes: 0 }
  if (v.montes > 0 && Math.abs(vitesse) > REPARTI) return { ...v, montes: 0 }
  return v
}
