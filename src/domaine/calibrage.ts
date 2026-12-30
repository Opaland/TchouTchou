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

/** `avec` : l'autre mesure en cause ; retoucher l'une ou l'autre peut lever le refus. */
export interface ErreurMesure {
  champ: keyof Mesures
  avec?: keyof Mesures
  texte: string
}

/** Dit toutes les mesures qui clochent, dans l'ordre de l'écran. Valeurs en millimètres. */
export function erreursMesures(m: Mesures, largeur = COTES_DEFAUT.largeur): ErreurMesure[] {
  const nombre = (v: number) => typeof v === 'number' && Number.isFinite(v)
  const erreurs: ErreurMesure[] = []
  const longue = entre(m.droiteLongue, 80, 400)
  if (!nombre(m.droiteLongue)) erreurs.push({ champ: 'droiteLongue', texte: 'Droite longue : écrivez un nombre, par exemple 20,5.' })
  else if (!longue) erreurs.push({ champ: 'droiteLongue', texte: 'Droite longue : la mesure doit être entre 8 et 40 cm.' })
  if (!nombre(m.droiteCourte)) erreurs.push({ champ: 'droiteCourte', texte: 'Droite courte : écrivez un nombre, par exemple 14,6.' })
  else if (!entre(m.droiteCourte, 40, 400)) erreurs.push({ champ: 'droiteCourte', texte: 'Droite courte : la mesure doit être entre 4 et 40 cm.' })
  // Une droite longue déjà refusée ne sert pas à juger la courte.
  else if (longue && m.droiteCourte >= m.droiteLongue) erreurs.push({ champ: 'droiteCourte', avec: 'droiteLongue', texte: 'La droite courte doit être plus petite que la droite longue.' })
  if (!nombre(m.diametreCercle)) erreurs.push({ champ: 'diametreCercle', texte: 'Cercle : écrivez un nombre, par exemple 45.' })
  else if (!entre(m.diametreCercle, 200, 900) || (m.diametreCercle - largeur) / 2 < 80) erreurs.push({ champ: 'diametreCercle', texte: 'Cercle : la largeur doit être entre 20 et 90 cm.' })
  return erreurs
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
