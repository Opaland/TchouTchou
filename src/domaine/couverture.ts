/**
 * Les pièces de la caisse qu'un lot d'idées emploie, et pourquoi il en laisse.
 * Les droites et les courbes ordinaires n'ont pas besoin d'être nommées : on ne
 * suit que les pièces à part, celles qu'on remarque quand elles manquent.
 */
import type { Catalogue, Circuit } from './circuit'
import { RANGEMENT, totalVoie, type Inventaire } from './pieces'
import { aSortir } from './validation'

/** La très grande droite, puis les ponts, le tunnel et les pièces spéciales, dans l'ordre de « Mes rails ». */
export const PIECES_A_PART: string[] = ['droite-240', ...RANGEMENT.filter((r) => r.nom === 'Ponts et tunnel' || r.nom === 'Pièces spéciales').flatMap((r) => r.pieces)]

/** Ce qu'il faut sortir de la caisse pour ce circuit, comme la fiche le dit : ses rails, ses appuis et son tunnel. */
export function piecesEmployees(c: Circuit, cat: Catalogue, inv: Inventaire): Set<string> {
  return new Set(Object.entries(aSortir(c, cat, inv)).filter(([, q]) => q > 0).map(([id]) => id))
}

/**
 * Les rails de la caisse qui peuvent entrer dans une idée : les deux Y ne referment la boucle qu'ensemble,
 * un Y sans partenaire reste dans la caisse et ne se compte pas.
 */
export function totalUtile(inv: Inventaire, cat: Catalogue): number {
  const sans = (id: string) => (cat.get(id)?.voie ? (inv[id] ?? 0) : 0)
  return totalVoie(inv, cat) - Math.abs(sans('aiguillage-y') - sans('aiguillage-y-boutons'))
}

export interface Laissee {
  id: string
  raison: string
}

/** Ce qui l'empêche à coup sûr, avec cette caisse ; `null` si ce sont seulement ces idées-ci. */
export function empechement(id: string, inv: Inventaire): string | null {
  if (id === 'pilier' && (inv['rampe'] ?? 0) < 2) return 'les piliers tiennent un pont, et un pont demande deux rampes.'
  if (id === 'rampe' && (inv['rampe'] ?? 0) < 2) return 'un pont demande deux rampes : une qui monte et une qui descend.'
  // Sans pilier, un tunnel ne tient le pont que là où une voie passe dessous.
  if (id === 'rampe' && !(inv['pilier'] ?? 0) && !(inv['tunnel'] ?? 0)) return 'un pont tient sur des piliers, et la caisse n’en a pas.'
  // Boutons contre boutons, creux contre creux : une mini-droite ne s'emboîte dans la voie qu'avec l'autre.
  if (id === 'droite-54-trous' && !(inv['droite-54-tenons'] ?? 0)) return 'elle ne se pose qu’avec une mini-droite à deux boutons, et la caisse n’en a pas.'
  if (id === 'droite-54-tenons' && !(inv['droite-54-trous'] ?? 0)) return 'elle ne se pose qu’avec une mini-droite à deux creux, et la caisse n’en a pas.'
  // Les deux Y ne referment la boucle qu'ensemble.
  if (id === 'aiguillage-y' && !(inv['aiguillage-y-boutons'] ?? 0)) return 'il ne referme la boucle qu’avec un Y à deux boutons, et la caisse n’en a pas.'
  if (id === 'aiguillage-y-boutons' && !(inv['aiguillage-y'] ?? 0)) return 'il ne referme la boucle qu’avec un Y à un bouton, et la caisse n’en a pas.'
  return null
}

/** Les pièces à part de la caisse qu'aucun de ces circuits n'emploie, et pourquoi, en mots simples. */
export function pasEmployees(circuits: Circuit[], cat: Catalogue, inv: Inventaire): Laissee[] {
  if (circuits.length === 0) return []
  const prises = new Set(circuits.flatMap((c) => [...piecesEmployees(c, cat, inv)]))
  return PIECES_A_PART.filter((id) => (inv[id] ?? 0) > 0 && !prises.has(id)).map((id) => ({
    id,
    raison: empechement(id, inv) ?? 'pas de place pour cette pièce dans ces idées-ci.',
  }))
}
