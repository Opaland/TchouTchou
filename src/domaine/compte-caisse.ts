import { RANGEMENT, type Inventaire } from './pieces'

/** Une ligne de « j'ai / il prend / il reste » ; `reste` négatif : il en manque. */
export interface LigneCompte {
  id: string
  ai: number
  prend: number
  reste: number
}

/** La gare et les arbres sont dans la caisse, mais ce ne sont pas des rails : le tableau les met à part. */
export const estDecor = (id: string): boolean => RANGEMENT.some((r) => r.nom === 'Décor' && r.pieces.includes(id))

/** Chaque sorte que la caisse contient ou que le circuit demande, dans l'ordre de « Mes rails ». */
export function compteCaisse(inv: Inventaire, besoin: Inventaire): LigneCompte[] {
  const rangees = RANGEMENT.flatMap((r) => r.pieces)
  const toutes = [...rangees, ...Object.keys({ ...inv, ...besoin }).filter((id) => !rangees.includes(id))]
  return toutes.flatMap((id) => {
    const ai = inv[id] ?? 0
    const prend = besoin[id] ?? 0
    return ai > 0 || prend > 0 ? [{ id, ai, prend, reste: ai - prend }] : []
  })
}

/**
 * La gare et les arbres dessinés que la caisse contient : ils sont à sortir avec les rails. Pas plus qu'elle n'en a
 * (le reste est pour l'image), et pas les bêtes, qui ne sont pas des pièces. Les tunnels se comptent avec le pont.
 */
export function decorsASortir(dessines: readonly { genre: string }[], inv: Inventaire): Inventaire {
  const besoin: Inventaire = {}
  for (const id of ['gare', 'arbre']) {
    const n = Math.min(inv[id] ?? 0, dessines.filter((d) => d.genre === id).length)
    if (n > 0) besoin[id] = n
  }
  return besoin
}
