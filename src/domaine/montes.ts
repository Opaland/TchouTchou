import type { Circuit } from './circuit'
import { FOIS_MAX, type Favori, type Monte } from './sauvegarde'
import { signature } from './solveur'

/**
 * Le circuit gardé qui correspond à celui-ci : le même, ou un circuit de même
 * forme venu d'un autre tirage ou d'un lien (reconnu par sa signature).
 */
export function trouver(favoris: Favori[], circuit: Circuit): Favori | undefined {
  const direct = favoris.find((f) => f.circuit.id === circuit.id)
  if (direct) return direct
  const cle = signature(circuit)
  return favoris.find((f) => signature(f.circuit) === cle)
}

/** « On l'a monté ! » : le circuit est gardé s'il ne l'était pas, daté et compté. */
export function marquer(favoris: Favori[], circuit: Circuit, instant: number): Favori[] {
  const deja = trouver(favoris, circuit)
  if (!deja) return [...favoris, { circuit, ajoute: instant, monte: { dernier: instant, fois: 1 } }]
  const monte: Monte = { dernier: instant, fois: Math.min(FOIS_MAX, (deja.monte?.fois ?? 0) + 1) }
  return favoris.map((f) => (f === deja ? { ...f, monte } : f))
}

/** Retire la marque ; le circuit reste gardé. */
export function retirer(favoris: Favori[], circuit: Circuit): Favori[] {
  const deja = trouver(favoris, circuit)
  if (!deja?.monte) return favoris
  return favoris.map((f) => (f === deja ? { circuit: f.circuit, ajoute: f.ajoute } : f))
}

/** Signature de chaque circuit monté : pour marquer une idée déjà faite. */
export function signaturesMontees(favoris: Favori[]): Map<string, Monte> {
  const montes = new Map<string, Monte>()
  for (const f of favoris) if (f.monte) montes.set(signature(f.circuit), f.monte)
  return montes
}

/**
 * La forme de chaque circuit monté, du premier monté au dernier : « D'autres idées »
 * les écarte tant qu'il reste autre chose à montrer. Lu dans les circuits gardés,
 * il n'y a pas de seconde liste à tenir.
 */
export function formesMontees(favoris: Favori[]): string[] {
  const montes = favoris.filter((f) => f.monte).sort((a, b) => (a.monte?.dernier ?? 0) - (b.monte?.dernier ?? 0))
  return [...new Set(montes.map((f) => signature(f.circuit)))]
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

/** Numéro du jour au calendrier de l'appareil : deux instants du même jour donnent le même. */
function jourCalendaire(instant: number): number {
  const d = new Date(instant)
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)
}

/** « aujourd'hui », « hier », « le 26 décembre » : la date comme on la dit à un enfant. */
export function libelleDate(dernier: number, maintenant: number): string {
  const ecart = jourCalendaire(maintenant) - jourCalendaire(dernier)
  // Une horloge qui a reculé ne fait pas parler du futur.
  if (ecart <= 0) return 'aujourd’hui'
  if (ecart === 1) return 'hier'
  const d = new Date(dernier)
  const quantieme = d.getDate() === 1 ? '1er' : String(d.getDate())
  const annee = d.getFullYear() === new Date(maintenant).getFullYear() ? '' : ` ${d.getFullYear()}`
  return `le ${quantieme} ${MOIS[d.getMonth()]}${annee}`
}

export function libelleMonte(monte: Monte, maintenant: number): string {
  const quand = libelleDate(monte.dernier, maintenant)
  return monte.fois > 1 ? `Monté ${monte.fois} fois, ${quand}` : `Monté ${quand}`
}

/** Le compte des circuits montés, en mots d'enfant. */
export function compteur(favoris: Favori[]): string {
  const total = favoris.length
  const faits = favoris.filter((f) => f.monte).length
  if (faits === 0) return 'Aucun circuit monté pour l’instant'
  if (faits === total) return total === 1 ? 'Ton circuit est monté' : `Les ${total} circuits sont montés`
  return `${faits} ${faits > 1 ? 'circuits montés' : 'circuit monté'} sur ${total}`
}

/** Deux piles : ce qui reste à monter, puis ce qui l'a été, du plus récent au plus ancien. */
export function ranger(favoris: Favori[]): { aMonter: Favori[]; montes: Favori[] } {
  return {
    aMonter: favoris.filter((f) => !f.monte),
    montes: favoris.filter((f) => f.monte).sort((a, b) => (b.monte?.dernier ?? 0) - (a.monte?.dernier ?? 0)),
  }
}
