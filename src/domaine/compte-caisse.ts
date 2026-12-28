import { RANGEMENT, type Inventaire } from './pieces'

/** Une ligne de « j'ai / il prend / il reste » ; `reste` négatif : il en manque. */
export interface LigneCompte {
  id: string
  ai: number
  prend: number
  reste: number
}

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
