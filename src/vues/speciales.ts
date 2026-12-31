import type { Catalogue, Circuit } from '../domaine/circuit'
import type { Decor } from '../domaine/decor'

/** Les pièces de la maison que le plan dessine à part, dans l'ordre où la légende les explique. */
const DITES: Record<string, { nom: string; dans: string }> = {
  'passage-a-niveau': { nom: 'Passage à niveau : la route croise les rails', dans: 'un passage à niveau' },
  'clochette-brio': { nom: 'Rail à clochette', dans: 'un rail à clochette' },
  'pont-arcs': { nom: 'Petit pont à arcs', dans: 'un petit pont à arcs' },
  'grand-pont': { nom: 'Grand pont à trois arcs', dans: 'un grand pont à trois arcs' },
  'plaque-tournante': { nom: 'Plaque tournante', dans: 'une plaque tournante' },
}

export interface Speciale {
  id: string
  /** Ce qu'en dit la légende. */
  nom: string
}

/** Celles de ce circuit ; un passage à niveau posé en décorant compte comme les autres. */
export function speciales(c: Circuit, cat: Catalogue, decors: readonly Pick<Decor, 'genre'>[] = []): Speciale[] {
  const la = new Set(c.elements.map((e) => e.piece).filter((id) => cat.has(id)))
  if (decors.some((d) => d.genre === 'passage')) la.add('passage-a-niveau')
  return Object.entries(DITES).flatMap(([id, { nom }]) => (la.has(id) ? [{ id, nom }] : []))
}

/** « , avec un passage à niveau et un petit pont à arcs » : la fin du nom du plan, pour qui l'écoute. */
export function direSpeciales(liste: readonly Speciale[]): string {
  const mots = liste.map((s) => DITES[s.id]!.dans)
  if (mots.length === 0) return ''
  return `, avec ${mots.length === 1 ? mots[0] : `${mots.slice(0, -1).join(', ')} et ${mots.at(-1)}`}`
}
