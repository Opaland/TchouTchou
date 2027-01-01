import { creerAlea, entier } from './alea'
import { avancerPartiel, echantillonner, longueurElement, tracer, type Catalogue, type Circuit } from './circuit'

/**
 * Les gares numérotées et la fiche horaire (issue 60) : l'enfant pose des arrêts sur le circuit, le train les dessert
 * dans l'ordre, et à chacun on charge ou on décharge des figurines sur les vrais rails.
 */

export const GARES_MIN = 2
export const GARES_MAX = 4

/** Un rail qui peut porter une gare : le milieu du rail, en millimètres, et sa distance depuis le départ. */
export interface PlaceDeGare {
  element: number
  chemin: number
  x: number
  y: number
}

/** Les rails au sol que rien ne recouvre : on doit pouvoir poser une figurine à côté. Dans le sens du train. */
export function placesDeGare(c: Circuit, cat: Catalogue, largeur: number): PlaceDeGare[] {
  const { poses } = tracer(c, cat)
  const hauts = echantillonner(c, cat, largeur / 2).filter((p) => p.z > 0.5)
  let parcouru = 0
  return c.elements.flatMap((e, element) => {
    const longueur = longueurElement(e, cat)
    const chemin = parcouru + longueur / 2
    parcouru += longueur
    const { x, y, z } = avancerPartiel(poses[element]!, e, cat, 0.5)
    if (Math.abs(z) > 0.5 || hauts.some((h) => Math.hypot(h.x - x, h.y - y) < largeur * 1.5)) return []
    return [{ element, chemin, x, y }]
  })
}

/** `combien` rails, à peu près à égale distance les uns des autres, dans l'ordre du train. */
export function garesProposees(places: PlaceDeGare[], combien: number): number[] {
  const tour = places.at(-1)?.chemin ?? 0
  const libres = [...places]
  const prises: number[] = []
  for (let k = 0; k < combien && libres.length > 0; k++) {
    const but = (tour * (k + 0.5)) / combien
    const meilleure = libres.reduce((m, p) => (Math.abs(p.chemin - but) < Math.abs(m.chemin - but) ? p : m))
    libres.splice(libres.indexOf(meilleure), 1)
    prises.push(meilleure.element)
  }
  return prises.sort((a, b) => a - b)
}

/** Pose une gare sur ce rail, ou l'enlève. Les numéros suivent le sens du train ; au-delà de quatre, rien ne change. */
export function basculerGare(gares: number[], element: number): number[] {
  if (gares.includes(element)) return gares.filter((g) => g !== element)
  return gares.length >= GARES_MAX ? gares : [...gares, element].sort((a, b) => a - b)
}

/** Le rang de la gare où le train va : la première au départ, puis la suivante, en tournant. */
export const gareSuivante = (ici: number | null, combien: number) => (ici === null ? 0 : (ici + 1) % combien)

export type Charge = 'voyageurs' | 'valises'

export interface GesteEnGare {
  quoi: Charge
  monte: boolean
  combien: number
}

/**
 * Ce qu'on fait à chaque gare. La première fait monter des voyageurs, la deuxième des valises s'il y en a trois ou plus,
 * et à la dernière tout le monde descend : le train repart vide, on peut rejouer.
 */
export function ficheHoraire(gares: number, graine: number): GesteEnGare[][] {
  const alea = creerAlea(graine * 31 + gares)
  const aBord: Record<Charge, number> = { voyageurs: 0, valises: 0 }
  const geste = (quoi: Charge, monte: boolean, combien: number): GesteEnGare => {
    aBord[quoi] += monte ? combien : -combien
    return { quoi, monte, combien }
  }
  return Array.from({ length: gares }, (_, i) => {
    if (i === 0) return [geste('voyageurs', true, entier(alea, 1, 4))]
    if (i === gares - 1) return (['voyageurs', 'valises'] as const).flatMap((q) => (aBord[q] > 0 ? [geste(q, false, aBord[q])] : []))
    if (i === 1) return [geste('valises', true, entier(alea, 1, 4))]
    // Quelques-uns descendent, mais pas tous les voyageurs d'un coup si l'on peut : il en reste pour la fin.
    return [geste('voyageurs', false, entier(alea, 1, Math.max(1, aBord.voyageurs - 1)))]
  })
}
