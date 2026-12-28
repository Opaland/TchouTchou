/**
 * Le lien qui remplit « Mes rails » : la caisse comptée ailleurs (à plusieurs,
 * sur un autre appareil) tient tout entière dans l'adresse. Rien ne passe par
 * un serveur : ce qui suit `#` ne quitte pas l'appareil.
 */
import { VEHICULES, MAX_PAR_GENRE, type Materiel } from './materiel'
import { catalogue, COTES_DEFAUT, type Inventaire } from './pieces'

export interface CaisseProposee {
  inventaire: Inventaire
  /** Les seuls genres que le lien nomme : les autres véhicules restent comme ils sont. */
  materiel: Partial<Materiel>
  /** Combien de morceaux du lien n'ont pas été lus (pièce inconnue, lien coupé) ; absent si tout est lu. */
  illisibles?: number
}

const PIECES = new Set(catalogue(COTES_DEFAUT).map((p) => p.id))
const GENRES = new Set<string>(VEHICULES.map((v) => v.id))

function lire(liste: string | null, connus: Set<string>, max: number): { lus: Record<string, number>; rates: number } {
  const lus: Record<string, number> = {}
  let rates = 0
  // Une liste vide est entière ; un morceau vide au milieu ou au bout trahit une coupure.
  for (const morceau of liste ? liste.split(',') : []) {
    const [id = '', nombre = ''] = morceau.split('.')
    if (!connus.has(id) || !/^\d{1,6}$/.test(nombre)) rates++
    else if (Number(nombre) > 0) lus[id] = Math.min(max, Number(nombre))
  }
  return { lus, rates }
}

const ecrire = (o: Record<string, number>) => Object.entries(o).map(([id, q]) => `${id}.${q}`).join(',')

export function versLienCaisse({ inventaire, materiel }: CaisseProposee): string {
  const trains = ecrire(materiel as Record<string, number>)
  return `#caisse=${ecrire(inventaire)}${trains ? `&trains=${trains}` : ''}`
}

/** `null` si l'adresse ne propose pas de caisse, ou aucune pièce connue. */
export function depuisLienCaisse(fragment: string): CaisseProposee | null {
  const params = new URLSearchParams(fragment.replace(/^#/, ''))
  const pieces = lire(params.get('caisse'), PIECES, 999)
  if (Object.keys(pieces.lus).length === 0) return null
  const trains = lire(params.get('trains'), GENRES, MAX_PAR_GENRE)
  // Un « &trains » coupé avant son « = » est un paramètre inconnu : il compte aussi.
  const inconnus = [...params.keys()].filter((cle) => cle !== 'caisse' && cle !== 'trains').length
  const illisibles = pieces.rates + trains.rates + inconnus
  return { inventaire: pieces.lus, materiel: trains.lus, ...(illisibles > 0 ? { illisibles } : {}) }
}

/** L'adresse voulait remplir la caisse, mais aucune pièce ne s'y lit : il faut le dire. */
export function lienCaisseIllisible(fragment: string): boolean {
  return new URLSearchParams(fragment.replace(/^#/, '')).has('caisse') && depuisLienCaisse(fragment) === null
}
