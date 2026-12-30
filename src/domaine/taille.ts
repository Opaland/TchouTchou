/**
 * « Environ 30 rails » : la taille demandée dans « Je veux… », et l'écart qu'on accepte.
 * Un compte exact ne voudrait rien dire : tous les nombres de rails ne ferment pas un circuit.
 */

import { MAX_PIECES } from './partage'

/** Le plus petit circuit qui soit : un rond de huit grandes courbes. */
export const TAILLE_MIN = 8
/** Où commence le compteur : un circuit qu'un enfant monte seul en un quart d'heure. */
const DEPART = 30

/** Le plus grand nombre qu'on puisse demander : les rails utiles de la caisse, sans dépasser le plus long circuit que l'application sait garder. */
export const tailleMax = (utiles: number) => Math.min(utiles, MAX_PIECES)

/** De combien le circuit peut s'écarter du nombre demandé : un rail sur dix, et jamais moins de deux. */
export function marge(taille: number): number {
  return Math.max(2, Math.round(taille / 10))
}

/**
 * Le moins et le plus de rails qui répondent à « environ `taille` rails », sans promettre plus que `max`, les rails de la
 * caisse. Une taille demandée du temps d'une plus grande caisse garde son écart entier.
 */
export function bornes(taille: number, max = Infinity): [number, number] {
  const min = Math.max(TAILLE_MIN, taille - marge(taille))
  return [min, min <= max ? Math.min(max, taille + marge(taille)) : taille + marge(taille)]
}

export function convient(rails: number, taille: number): boolean {
  const [min, max] = bornes(taille)
  return rails >= min && rails <= max
}

/** Le pas du compteur grandit avec le nombre : une grande caisse ne demande pas cent appuis. */
const pas = (n: number) => (n < 50 ? 5 : n < 100 ? 10 : n < 200 ? 20 : 50)

/** Un appui sur « + ». `max` : voir `tailleMax`. Au bout, le nombre ne bouge plus. */
export function davantage(taille: number | null, max: number): number {
  if (taille === null) return Math.max(TAILLE_MIN, Math.min(DEPART, max))
  const p = pas(taille)
  return Math.max(taille, Math.min(max, (Math.floor(taille / p) + 1) * p))
}

/** Un appui sur « − » : sous le plus petit circuit, il n'y a plus de taille demandée. */
export function moins(taille: number | null): number | null {
  if (taille === null || taille <= TAILLE_MIN) return null
  const p = pas(taille - 1)
  return Math.max(TAILLE_MIN, (Math.ceil(taille / p) - 1) * p)
}

/** Relit une taille gardée sur l'appareil ; `null` : aucune n'est demandée. */
export function assainirTaille(v: unknown): number | null {
  return typeof v === 'number' && Number.isInteger(v) && v >= TAILLE_MIN && v <= MAX_PIECES ? v : null
}
