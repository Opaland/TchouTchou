import type { Circuit } from './circuit'
import { FAVORIS_MAX, FOIS_MAX, type Favori, type Monte } from './sauvegarde'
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

/**
 * Un circuit qu'on ne garde plus, et son rang dans l'étalage (gardés et retirés
 * ensemble) : les cartes retirées restent à l'écran, ce rang ne bouge donc plus.
 */
export interface Oubli {
  favori: Favori
  rang: number
}

/**
 * « On l'a monté ! » : le circuit est gardé s'il ne l'était pas, daté et compté.
 * Boîte pleine, un circuit nouveau n'y entre pas : la liste revient telle quelle.
 */
export function marquer(favoris: Favori[], circuit: Circuit, instant: number): Favori[] {
  const deja = trouver(favoris, circuit)
  if (!deja) return favoris.length >= FAVORIS_MAX ? favoris : [...favoris, { circuit, ajoute: instant, monte: { dernier: instant, fois: 1 } }]
  const monte: Monte = { dernier: instant, fois: Math.min(FOIS_MAX, (deja.monte?.fois ?? 0) + 1) }
  return favoris.map((f) => (f === deja ? { ...f, monte } : f))
}

/** « Garder » : une seule fois par forme, et pas au-delà du fond de la boîte. */
export function garder(favoris: Favori[], circuit: Circuit, instant: number): Favori[] {
  if (favoris.length >= FAVORIS_MAX || trouver(favoris, circuit)) return favoris
  return [...favoris, { circuit, ajoute: instant }]
}

/** Retire la marque ; le circuit reste gardé. */
export function retirer(favoris: Favori[], circuit: Circuit): Favori[] {
  const deja = trouver(favoris, circuit)
  if (!deja?.monte) return favoris
  // Tout le reste demeure, à qui est le circuit compris.
  return favoris.map((f) => {
    if (f !== deja) return f
    const sans = { ...f }
    delete sans.monte
    return sans
  })
}

/** « Ne plus garder » : le circuit sort de la boîte, mais on retient ce qu'il était. */
export function oublier(favoris: Favori[], oublies: Oubli[], circuit: Circuit): { favoris: Favori[]; oublies: Oubli[] } {
  const deja = trouver(favoris, circuit)
  if (!deja) return { favoris, oublies }
  return { favoris: favoris.filter((f) => f !== deja), oublies: [...oublies, { favori: deja, rang: etalage(favoris, oublies).indexOf(deja) }] }
}

/** Le circuit retiré revient à sa place, avec ses dates et son compte ; `null` s'il n'a pas été retiré. */
export function reprendre(favoris: Favori[], oublies: Oubli[], circuit: Circuit): { favoris: Favori[]; oublies: Oubli[] } | null {
  const favori = trouver(oublies.map((o) => o.favori), circuit)
  const oubli = oublies.find((o) => o.favori === favori)
  if (!oubli || favoris.length >= FAVORIS_MAX) return null
  // Sa place se lit dans l'étalage : avant lui, les gardés qui le précèdent à l'écran.
  const encoreRetires = new Set(oublies.filter((o) => o !== oubli).map((o) => o.favori))
  return { favoris: etalage(favoris, oublies).filter((f) => !encoreRetires.has(f)), oublies: oublies.filter((o) => o !== oubli) }
}

/** Les circuits gardés et, à leur place d'avant, ceux qu'on vient de retirer. */
export function etalage(favoris: Favori[], oublies: Oubli[]): Favori[] {
  const tout = [...favoris]
  // Du premier rang au dernier : chaque carte retirée retrouve sa place une fois celles d'avant remises.
  for (const o of [...oublies].sort((x, y) => x.rang - y.rang)) tout.splice(Math.min(o.rang, tout.length), 0, o.favori)
  return tout
}

/**
 * Chaque circuit gardé, rangé par sa forme : pour reconnaître une idée déjà gardée ou déjà montée.
 * Deux circuits gardés de même forme (une ancienne sauvegarde, un circuit inventé avant qu'on les reconnaisse) :
 * c'est celui qui a été monté qui parle, la forme a bien été montée.
 */
export function parForme(favoris: Favori[]): Map<string, Favori> {
  const formes = new Map<string, Favori>()
  for (const f of favoris) {
    const cle = signature(f.circuit)
    const deja = formes.get(cle)
    if (!deja || (!deja.monte && f.monte)) formes.set(cle, f)
  }
  return formes
}

/**
 * La forme de chaque circuit monté, du premier monté au dernier : « D'autres idées »
 * les écarte tant qu'il reste autre chose à montrer. `retires` : les formes montées qu'on ne garde plus.
 */
export function formesMontees(favoris: Favori[], retires: string[] = []): string[] {
  const montes = favoris.filter((f) => f.monte).sort((a, b) => (a.monte?.dernier ?? 0) - (b.monte?.dernier ?? 0))
  return [...new Set([...retires, ...montes.map((f) => signature(f.circuit))])]
}

/**
 * Ce que « D'autres idées » demande au solveur d'écarter : les circuits déjà montrés, puis les circuits montés.
 * L'ordre compte : quand tout a été vu, le solveur fait revenir d'abord le début de la liste. Les circuits
 * montés la ferment, ce sont eux qui attendent le plus longtemps, même montrés il y a très longtemps.
 */
export function aEcarter(dejaVus: string[], favoris: Favori[], retires: string[] = []): string[] {
  return [...dejaVus, ...formesMontees(favoris, retires)]
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

/** Numéro du jour au calendrier de l'appareil : deux instants du même jour donnent le même. */
export function jourCalendaire(instant: number): number {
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

/** « 1 retiré » : les circuits qu'on vient de ne plus garder, dont la carte est encore à l'écran. */
const direRetires = (n: number) => `${n} ${n > 1 ? 'retirés' : 'retiré'}`

/** Le titre d'une pile et son compte. Une carte retirée se voit encore : elle est dite, plutôt que « (0) » au-dessus d'elle. */
export function titreDePile(nom: string, gardes: number, retires: number): string {
  const comptes = [...(gardes > 0 || retires === 0 ? [String(gardes)] : []), ...(retires > 0 ? [direRetires(retires)] : [])]
  return `${nom} (${comptes.join(', ')})`
}

/** Le compte des circuits montés, en mots d'enfant. `retires` : ceux qu'on vient de ne plus garder, encore à l'écran. */
export function compteur(favoris: Favori[], retires = 0): string {
  if (retires > 0) return `${favoris.length === 0 ? 'Plus aucun circuit gardé' : compteur(favoris)}, ${direRetires(retires)}`
  const total = favoris.length
  const faits = favoris.filter((f) => f.monte).length
  if (faits === 0) return 'Aucun circuit monté pour l’instant'
  if (faits === total) return total === 1 ? 'Ton circuit est monté' : `Les ${total} circuits sont montés`
  return `${faits} ${faits > 1 ? 'circuits montés' : 'circuit monté'} sur ${total}`
}

/** Le préféré des préférés : le plus souvent monté, le plus récent à égalité (issue 86). */
export const lePrefere = (favoris: Favori[]): Circuit | null => ranger(favoris).preferes[0]?.circuit ?? null

/** Refait au moins une fois : c'est un préféré. */
const PREFERE = 2

/** Trois piles : les préférés, le plus refait en tête ; ce qui reste à monter ; ce qui l'a été une fois, du plus récent au plus ancien. */
export function ranger(favoris: Favori[]): { preferes: Favori[]; aMonter: Favori[]; montes: Favori[] } {
  const fois = (f: Favori) => f.monte?.fois ?? 0
  const recent = (a: Favori, b: Favori) => (b.monte?.dernier ?? 0) - (a.monte?.dernier ?? 0)
  return {
    preferes: favoris.filter((f) => fois(f) >= PREFERE).sort((a, b) => fois(b) - fois(a) || recent(a, b)),
    aMonter: favoris.filter((f) => !f.monte),
    montes: favoris.filter((f) => f.monte && fois(f) < PREFERE).sort(recent),
  }
}
