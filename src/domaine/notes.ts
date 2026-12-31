/**
 * Ce que la fiche dit d'un circuit d'un coup d'œil : la longueur de voie, la durée du tour, et trois notes de un à
 * trois. Les règles sont écrites pour les parents dans `docs/NOTES.md` : changer un seuil ici, c'est le changer là-bas.
 */
import { echantillonner, longueurDeVoie, longueurElement, longueurTotale, type Catalogue, type Circuit } from './circuit'
import { approcher, creerParcours, vitesseCible, type Allure } from './conduite'

export type Note = 1 | 2 | 3
export const NOMS_NOTES = ['amusant', 'rapide', 'tournis'] as const
export type NomNote = (typeof NOMS_NOTES)[number]

/** Le pas de la scène en relief, en millimètres, et celui du calcul, en secondes. */
const PAS_VOIE = 6
const PAS_TEMPS = 1 / 30
/** Au-delà, le calcul s'arrête : aucun circuit gardé (600 pièces) n'approche une heure. */
const TEMPS_MAX = 3600

/**
 * Le temps d'un tour, en secondes, une fois le train lancé. C'est le vrai train de la vue en relief : le même chemin,
 * et les mêmes règles qui le font ralentir en courbe et en montée. `null` : rien à parcourir.
 */
export function dureeDuTour(c: Circuit, cat: Catalogue, allure: Exclude<Allure, 'arret'> = 'doucement'): number | null {
  const parcours = creerParcours(echantillonner(c, cat, PAS_VOIE))
  if (parcours.total <= 0) return null
  let vitesse = 0
  let distance = 0
  let depart = 0
  // Le premier tour part de l'arrêt : c'est le deuxième qu'on chronomètre.
  for (let t = 0; t < TEMPS_MAX; t += PAS_TEMPS) {
    vitesse = approcher(vitesse, vitesseCible(allure, parcours.pente(distance), parcours.courbure(distance, 30)), PAS_TEMPS)
    const avant = distance
    distance += vitesse * PAS_TEMPS
    if (avant < parcours.total && distance >= parcours.total) depart = t
    if (distance >= 2 * parcours.total) return t - depart
  }
  return null
}

/** Les droites au sol (et les pièces qui se traversent tout droit), en part de toute la voie. Les rampes n'en sont pas. */
export function partDeDroites(c: Circuit, cat: Catalogue): number {
  const total = longueurTotale(c, cat)
  if (total <= 0) return 0
  return c.elements.reduce((s, e) => s + (cat.get(e.piece)?.genre === 'droite' ? longueurElement(e, cat) : 0), 0) / total
}

/** Le plus long enchaînement de courbes sans une droite ni une rampe entre elles, en degrés. La boucle n'a pas de bout : on compte par-dessus le départ. */
export function courbesEnchainees(c: Circuit, cat: Catalogue): number {
  const angles = c.elements.map((e) => (cat.get(e.piece)?.genre === 'courbe' ? (cat.get(e.piece)?.angle ?? 0) : null))
  const coupure = angles.indexOf(null)
  if (coupure < 0) return angles.reduce<number>((s, a) => s + (a ?? 0), 0)
  let plus = 0
  let suite = 0
  for (const a of [...angles.slice(coupure), ...angles.slice(0, coupure)]) {
    suite = a === null ? 0 : suite + a
    plus = Math.max(plus, suite)
  }
  return plus
}

/** Les surprises du parcours : chaque sorte de pièce à part, le pont qui monte, et une voie qui tourne des deux côtés. */
export function surprises(c: Circuit, cat: Catalogue): number {
  const sortes = new Set<string>()
  const cotes = new Set<number>()
  for (const e of c.elements) {
    const p = cat.get(e.piece)
    if (p?.genre === 'rampe') sortes.add('rampe')
    // Les deux aiguillages, ou les deux Y, font la même surprise.
    else if (p?.habit) sortes.add(p.habit.split('-')[0] === 'aiguillage' ? 'aiguillage' : p.habit.startsWith('y-') ? 'y' : p.habit)
    if (p?.genre === 'courbe') cotes.add(e.sens ?? 1)
  }
  return sortes.size + (cotes.size > 1 ? 1 : 0)
}

const noter = (v: number, deux: number, trois: number): Note => (v >= trois ? 3 : v >= deux ? 2 : 1)

export function notes(c: Circuit, cat: Catalogue): Record<NomNote, Note> {
  return {
    amusant: noter(surprises(c, cat), 1, 3),
    rapide: noter(partDeDroites(c, cat), 0.3, 0.5),
    tournis: noter(courbesEnchainees(c, cat), 135, 270),
  }
}

/** « 4,30 m » : au centimètre, avec la virgule. */
export function direMetres(mm: number): string {
  return `${(Math.round(mm / 10) / 100).toFixed(2).replace('.', ',')} m`
}

/** « environ 40 s », « environ 1 min 20 » : aux cinq secondes, on ne promet pas mieux. */
export function direDuree(secondes: number): string {
  const s = Math.max(5, Math.round(secondes / 5) * 5)
  if (s < 60) return `environ ${s} s`
  const reste = s % 60
  return `environ ${Math.floor(s / 60)} min${reste ? ` ${String(reste).padStart(2, '0')}` : ''}`
}

export const TRIS = ['ordre', 'long', 'court', 'calme'] as const
export type Tri = (typeof TRIS)[number]

/**
 * Range des circuits. « Le plus calme » : celui qui enchaîne le moins de courbes, puis le plus court. À égalité,
 * l'ordre d'arrivée reste.
 */
export function ranger<T>(liste: readonly T[], tri: Tri, circuit: (t: T) => Circuit, cat: Catalogue): T[] {
  if (tri === 'ordre') return [...liste]
  const vus = liste.map((t) => ({ t, mm: longueurDeVoie(circuit(t), cat), tournis: courbesEnchainees(circuit(t), cat) }))
  // Un tour de calcul près, deux longueurs égales le restent.
  const parLongueur = (a: { mm: number }, b: { mm: number }) => (Math.abs(a.mm - b.mm) < 0.5 ? 0 : a.mm - b.mm)
  vus.sort((a, b) => (tri === 'calme' ? a.tournis - b.tournis || parLongueur(a, b) : tri === 'court' ? parLongueur(a, b) : parLongueur(b, a)))
  return vus.map((v) => v.t)
}
