import { compter, type Element } from '../domaine/circuit'
import type { Inventaire } from '../domaine/pieces'
import { combien } from './JeVeux'

/** Des pièces dites en toutes lettres : « 1 petite droite et 2 très petites droites ». */
export function direQuantites(sortes: Inventaire): string {
  const dits = Object.entries(sortes).map(([id, n]) => combien(id, n))
  return dits.length > 1 ? `${dits.slice(0, -1).join(', ')} et ${dits.at(-1)}` : (dits[0] ?? '')
}

/** Des rails dits en toutes lettres. */
export const direRails = (elements: Element[]): string => direQuantites(compter({ id: '', nom: '', elements }))
