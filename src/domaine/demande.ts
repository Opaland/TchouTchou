/**
 * « Je veux… » : au moins tant de pièces de telle sorte dans chaque circuit proposé.
 * « Au moins » et non « exactement » : un parent le comprend sans réfléchir, et le
 * nombre le plus grand veut alors dire « toutes les miennes ».
 */
import { compter, type Catalogue, type Circuit } from './circuit'
import { ouPoserLesTunnels } from './decor'
import { employables, PAIRES } from './equivalences'
import { GRANDES } from './grandes'
import { LARGEUR_VOIE, PILIER_TUNNEL, supports } from './validation'
import { RANGEMENT, type Inventaire } from './pieces'

/** Identifiant de pièce → nombre demandé. Vide : tout est autorisé. */
export type Voulu = Record<string, number>

/** De combien en combien on demande : un pont prend deux rampes, une qui monte et une qui descend. */
export function pas(id: string): number {
  return id === 'rampe' ? 2 : 1
}

/** Le plus qu’on puisse demander : ce que la caisse permet de poser. */
export function maximum(inv: Inventaire, id: string): number {
  if (id === 'rampe') return (inv[id] ?? 0) - ((inv[id] ?? 0) % 2)
  // Les mini-droites et les Y ne se posent qu’à deux.
  const paire = PAIRES.find((x) => x.includes(id))
  if (paire) return Math.min(...paire.map((x) => inv[x] ?? 0))
  return inv[id] ?? 0
}

/**
 * Les sortes qu’on peut demander avec cette caisse : ses rails et son tunnel, dans l’ordre de « Mes rails ».
 * Pas une droite qu’aucun circuit n’emploie avec ces cotes : la demander ne donnerait jamais rien.
 */
export function demandables(inv: Inventaire, cat: Catalogue): string[] {
  const droites = employables(cat, inv)
  return RANGEMENT.flatMap((r) => r.pieces).filter((id) => (cat.get(id)?.voie || id === 'tunnel') && maximum(inv, id) > 0 && (cat.get(id)?.genre !== 'droite' || droites.has(id) || GRANDES.some((g) => g.includes(id))))
}

/** La demande telle qu’elle vaut pour cette caisse : jamais plus qu’elle, et rien qu’elle n’ait pas. */
export function borner(voulu: Voulu, inv: Inventaire, cat: Catalogue): Voulu {
  const sortie: Voulu = {}
  for (const id of demandables(inv, cat)) {
    const n = Math.min(Math.ceil((voulu[id] ?? 0) / pas(id)) * pas(id), maximum(inv, id))
    if (n > 0) sortie[id] = n
  }
  return sortie
}

/** Les sortes que `borne` ne donne plus autant que `voulu`, et combien il en reste. */
export function reduites(voulu: Voulu, borne: Voulu): Array<{ id: string; avant: number; reste: number }> {
  return Object.entries(voulu).flatMap(([id, avant]) => ((borne[id] ?? 0) < avant ? [{ id, avant, reste: borne[id] ?? 0 }] : []))
}

/** Remet d’aplomb une demande lue sur l’appareil. */
export function assainirVoulu(v: unknown): Voulu {
  const sortie: Voulu = {}
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return sortie
  for (const [id, q] of Object.entries(v)) {
    if (typeof q === 'number' && Number.isFinite(q) && q >= 1) sortie[id] = Math.min(999, Math.floor(q))
  }
  return sortie
}

/** Combien de pièces de cette sorte le circuit contient. Un tunnel n’est pas un rail : on compte ceux qui portent son pont, puis ceux qu’on peut poser sur ses droites. */
export function contient(c: Circuit, cat: Catalogue, id: string, auPlus = 99): number {
  if (id !== PILIER_TUNNEL) return compter(c)[id] ?? 0
  const portent = supports(c, cat, LARGEUR_VOIE).filter((s) => s.genre === 'tunnel').length
  return portent >= auPlus ? portent : portent + ouPoserLesTunnels(c, cat, auPlus - portent).length
}

export function respecte(c: Circuit, cat: Catalogue, voulu: Voulu): boolean {
  return Object.entries(voulu).every(([id, n]) => contient(c, cat, id, n) >= n)
}

/** Les tunnels à montrer sur un circuit : un seul d’ordinaire, davantage s’ils sont demandés. */
export function tunnelsVoulus(inv: Inventaire, voulu: Voulu): number {
  return Math.min(inv['tunnel'] ?? 0, Math.max(1, voulu['tunnel'] ?? 0))
}
