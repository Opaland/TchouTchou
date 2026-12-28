import { compter, type Element } from '../domaine/circuit'
import { combien } from './JeVeux'

/** Des rails dits en toutes lettres : « 1 petite droite et 2 très petites droites ». */
export function direRails(elements: Element[]): string {
  const dits = Object.entries(compter({ id: '', nom: '', elements })).map(([id, n]) => combien(id, n))
  return dits.length > 1 ? `${dits.slice(0, -1).join(', ')} et ${dits.at(-1)}` : (dits[0] ?? '')
}
