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
}

const PIECES = new Set(catalogue(COTES_DEFAUT).map((p) => p.id))
const GENRES = new Set<string>(VEHICULES.map((v) => v.id))

function lire(liste: string | null, connus: Set<string>, max: number): Record<string, number> {
  const lus: Record<string, number> = {}
  for (const morceau of (liste ?? '').split(',')) {
    const [id = '', nombre = ''] = morceau.split('.')
    if (connus.has(id) && /^\d{1,6}$/.test(nombre) && Number(nombre) > 0) lus[id] = Math.min(max, Number(nombre))
  }
  return lus
}

const ecrire = (o: Record<string, number>) => Object.entries(o).map(([id, q]) => `${id}.${q}`).join(',')

export function versLienCaisse({ inventaire, materiel }: CaisseProposee): string {
  const trains = ecrire(materiel as Record<string, number>)
  return `#caisse=${ecrire(inventaire)}${trains ? `&trains=${trains}` : ''}`
}

/** `null` si l'adresse ne propose pas de caisse, ou aucune pièce connue. */
export function depuisLienCaisse(fragment: string): CaisseProposee | null {
  const params = new URLSearchParams(fragment.replace(/^#/, ''))
  const inventaire = lire(params.get('caisse'), PIECES, 999)
  if (Object.keys(inventaire).length === 0) return null
  return { inventaire, materiel: lire(params.get('trains'), GENRES, MAX_PAR_GENRE) }
}
