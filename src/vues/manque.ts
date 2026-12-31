import type { Inventaire } from '../domaine/pieces'
import { combien } from './JeVeux'

/** Jusqu'à trois pièces, on est tout près : au-delà, « il ne manque que » ne serait plus vrai. */
const PRESQUE = 3

/** « 1 droite, 2 courbes et 1 pilier ». */
export function enumerer(inv: Inventaire): string {
  const lignes = Object.entries(inv).map(([id, n]) => combien(id, n))
  return lignes.length > 1 ? `${lignes.slice(0, -1).join(', ')} et ${lignes.at(-1)}` : (lignes[0] ?? '')
}

export function direManque(manque: Inventaire): string {
  if (Object.keys(manque).length === 0) return 'Tout est dans la caisse !'
  const debut = Object.values(manque).reduce((s, n) => s + n, 0) <= PRESQUE ? 'Il ne manque que' : 'Il manque'
  return `${debut} : ${enumerer(manque)}.`
}
