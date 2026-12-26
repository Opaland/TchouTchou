import { COTES_DEFAUT, type Cotes } from './pieces'

export interface Mesures {
  /** Longueur de la droite longue, en millimètres. */
  droiteLongue: number
  /** Longueur de la droite courte. */
  droiteCourte: number
  /** Largeur hors tout d'un cercle fait de 8 grandes courbes. */
  diametreCercle: number
}

function entre(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
}

/** Cotes déduites de trois mesures à la règle ; `null` si elles sont invraisemblables. */
export function cotesDepuisMesures(m: Mesures, base: Cotes = COTES_DEFAUT): Cotes | null {
  if (!entre(m.droiteLongue, 80, 400) || !entre(m.droiteCourte, 40, 400) || !entre(m.diametreCercle, 200, 900)) return null
  if (m.droiteCourte >= m.droiteLongue) return null
  const rayon = (m.diametreCercle - base.largeur) / 2
  if (rayon < 80) return null
  return { ...base, droiteLongue: m.droiteLongue, droiteCourte: m.droiteCourte, rampe: m.droiteLongue, rayon }
}

export function mesuresDepuisCotes(c: Cotes): Mesures {
  return { droiteLongue: c.droiteLongue, droiteCourte: c.droiteCourte, diametreCercle: 2 * c.rayon + c.largeur }
}

export function cotesValides(c: unknown): c is Cotes {
  if (typeof c !== 'object' || c === null) return false
  const o = c as Record<string, unknown>
  return (
    entre(o.droiteLongue, 80, 400) && entre(o.droiteCourte, 40, 400) && entre(o.rayon, 80, 450) &&
    entre(o.angleGrande, 10, 90) && entre(o.anglePetite, 5, 90) && entre(o.rampe, 80, 400) &&
    entre(o.hauteurPont, 30, 150) && entre(o.largeur, 25, 60)
  )
}
