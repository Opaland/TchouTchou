/**
 * Le matériel roulant de la famille : combien de locomotives, de wagons de
 * marchandises et de voitures de voyageurs, et le train qu'on en tire.
 * Millimètres. Données pures, sans interface.
 */
import { locomotive, type ModeleLoco } from './locomotives'

export type GenreVehicule = 'locomotive' | 'wagon' | 'voiture'

export type Materiel = Record<GenreVehicule, number>

export interface FicheVehicule {
  id: GenreVehicule
  /** Le nom entier, tel qu'il est lu à voix haute. */
  nom: string
  /** Le nom en deux temps, pour l'écran étroit : « Wagon », puis « marchandises », assez court pour une ligne. */
  titre: string
  precision?: string
}

/** Dans l'ordre du train : la locomotive devant. */
export const VEHICULES: FicheVehicule[] = [
  { id: 'locomotive', nom: 'Locomotive', titre: 'Locomotive' },
  { id: 'wagon', nom: 'Wagon de marchandises', titre: 'Wagon', precision: 'marchandises' },
  { id: 'voiture', nom: 'Voiture de voyageurs', titre: 'Voiture', precision: 'voyageurs' },
]

export const MATERIEL_VIDE: Materiel = { locomotive: 0, wagon: 0, voiture: 0 }

export const MAX_PAR_GENRE = 99

function borner(v: unknown): number {
  if (typeof v !== 'number' || Number.isNaN(v) || v <= 0) return 0
  // L'infini n'est pas un nombre de wagons : on ne le prend pas pour « beaucoup ».
  return Number.isFinite(v) ? Math.min(MAX_PAR_GENRE, Math.floor(v)) : 0
}

/** Remet d'aplomb un matériel lu sur l'appareil : absent (ancienne sauvegarde), incomplet ou abîmé. */
export function assainirMateriel(v: unknown): Materiel {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return { ...MATERIEL_VIDE }
  const o = v as Record<string, unknown>
  return { locomotive: borner(o.locomotive), wagon: borner(o.wagon), voiture: borner(o.voiture) }
}

export function ajouterMateriel(a: Materiel, b: Partial<Materiel>): Materiel {
  return assainirMateriel({ locomotive: a.locomotive + (b.locomotive ?? 0), wagon: a.wagon + (b.wagon ?? 0), voiture: a.voiture + (b.voiture ?? 0) })
}

export function totalMateriel(m: Materiel): number {
  return m.locomotive + m.wagon + m.voiture
}

/** Du centre de la locomotive à son nez (ou à son arrière). */
const DEMI_LOCOMOTIVE = 32
/** Du centre d'un wagon ou d'une voiture à son bout. */
const DEMI_SUIVEUR = 24
/** Du centre de la locomotive au centre du véhicule qui la suit. */
const ATTELAGE_LOCOMOTIVE = 62
/** D'un centre au suivant, entre deux wagons ou voitures. */
const ATTELAGE = 54

/** Voie laissée libre, au moins, entre l'arrière du train et le nez de la locomotive sur une boucle. */
export const MARGE_TRAIN = 60

/** Au-delà de ce trou entre le bout de la voie et son départ, la voie ne se referme pas. */
const JEU_FERMETURE = 8

/**
 * La voie que le train peut occuper. `tour` : le chemin suivi, retour au départ
 * compris. `rails` : la longueur des rails posés. `trou` : ce qui sépare le
 * bout de la voie de son départ. Sur une boucle, c'est le tour entier ; sur une
 * voie qui ne se referme pas, le retour passe par le vide : seuls les rails comptent.
 */
export function voiePortante(tour: number, rails: number, trou: number): number {
  return trou > JEU_FERMETURE ? Math.min(tour, rails) : tour
}

/** Au-delà, la vue en relief devient trop lourde pour un téléphone. */
export const MAX_VEHICULES = 7

/** Distance, le long de la voie, du centre de chaque véhicule derrière celui de la locomotive. */
export function reculs(vehicules: number): number[] {
  return Array.from({ length: Math.max(0, vehicules) }, (_, i) => (i === 0 ? 0 : ATTELAGE_LOCOMOTIVE + ATTELAGE * (i - 1)))
}

/** Du nez de la locomotive à l'arrière du dernier véhicule. */
export function longueurTrain(vehicules: number): number {
  if (vehicules <= 1) return 2 * DEMI_LOCOMOTIVE
  return DEMI_LOCOMOTIVE + reculs(vehicules)[vehicules - 1]! + DEMI_SUIVEUR
}

/** Ce qui suit chaque train tant que la famille n'a rien compté. */
const SUITE: Record<ModeleLoco, Exclude<GenreVehicule, 'locomotive'>> = {
  electrique: 'voiture',
  vapeur: 'wagon',
  diesel: 'wagon',
  grandeVitesse: 'voiture',
  tramtrain: 'voiture',
  regional: 'voiture',
  marchandises: 'wagon',
  autorail: 'voiture',
}

/** Ces trains n'ont qu'une forme de véhicule à eux : voitures à étage pour l'un, conteneurs et citernes pour l'autre. */
const UNE_SEULE_FORME: ReadonlySet<ModeleLoco> = new Set<ModeleLoco>(['regional', 'marchandises'])

export function suiteAssortie(modele: ModeleLoco): Exclude<GenreVehicule, 'locomotive'> {
  return SUITE[modele]
}

/**
 * Le train qui roule sur une voie de `tour` millimètres (voir `voiePortante`).
 *
 * Le compte de la caisse dit **combien** de véhicules suivent ; le modèle choisi dit **à quoi ils
 * ressemblent**.
 *
 * - Rien de compté : le train du modèle, tel qu'il est dessiné (deux véhicules assortis le plus souvent).
 * - Une rame qui ne se défait pas (`indivisible` : tram-train, train à grande vitesse, autorail) :
 *   toujours ses véhicules à elle, quoi qu'on ait compté.
 * - Sinon : la locomotive, puis autant de véhicules que de wagons et de voitures comptés, raccourci
 *   tant qu'il dépasse sept véhicules ou qu'il rattraperait sa propre queue. Derrière un train de
 *   bois d'origine, un wagon reste un wagon et une voiture une voiture ; derrière le train régional
 *   ce sont tous des voitures à étage, derrière la locomotive de marchandises tous des wagons.
 */
export function composerTrain(materiel: Materiel, modele: ModeleLoco, tour: number): GenreVehicule[] {
  const fiche = locomotive(modele)
  const suite = SUITE[fiche.id]
  if (fiche.indivisible || totalMateriel(materiel) === 0) return ['locomotive', ...Array<GenreVehicule>(fiche.voitures).fill(suite)]
  let places = MAX_VEHICULES
  while (places > 1 && longueurTrain(places) + MARGE_TRAIN > tour) places--
  let { wagon, voiture } = materiel
  // On retire au genre le plus nombreux : s'il y a des deux, il en reste des deux.
  while (wagon + voiture > places - 1) {
    if (wagon >= voiture) wagon--
    else voiture--
  }
  if (UNE_SEULE_FORME.has(fiche.id)) return ['locomotive', ...Array<GenreVehicule>(wagon + voiture).fill(suite)]
  return ['locomotive', ...Array<GenreVehicule>(wagon).fill('wagon'), ...Array<GenreVehicule>(voiture).fill('voiture')]
}
