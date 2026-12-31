/** Une suite de points rangée par cases, pour trouver le plus proche sans les lire tous : un géant en compte des milliers. */
export interface Voisins {
  /** Le carré de la distance au point le plus proche ; `Infinity` s'il n'y en a pas à `auPlus` de là. */
  proche: (x: number, y: number, auPlus?: number) => number
  /** Un point au moins dans ce rectangle fermé remplit-il la condition ? */
  parmi: (minX: number, maxX: number, minY: number, maxY: number, si: (p: { x: number; y: number }) => boolean) => boolean
}

/** Le côté d'une case, en millimètres. */
const CASE = 120

export function ranger(points: readonly { x: number; y: number }[]): Voisins {
  const cases = new Map<number, { x: number; y: number }[]>()
  const cle = (i: number, j: number) => i * 65536 + j
  const rang = (v: number) => Math.floor(v / CASE)
  let [i0, i1, j0, j1] = [Infinity, -Infinity, Infinity, -Infinity]
  for (const p of points) {
    const [i, j] = [rang(p.x), rang(p.y)]
    ;[i0, i1, j0, j1] = [Math.min(i0, i), Math.max(i1, i), Math.min(j0, j), Math.max(j1, j)]
    const la = cases.get(cle(i, j))
    if (la) la.push(p)
    else cases.set(cle(i, j), [p])
  }
  return {
    proche(x, y, auPlus = Infinity) {
      const [i, j] = [rang(x), rang(y)]
      const loin = Math.max(Math.abs(i - i0), Math.abs(i - i1), Math.abs(j - j0), Math.abs(j - j1))
      let mieux = auPlus ** 2
      let trouve = false
      const lire = (a: number, b: number) => {
        for (const p of cases.get(cle(a, b)) ?? []) {
          const d = (p.x - x) ** 2 + (p.y - y) ** 2
          if (d > mieux) continue
          mieux = d
          trouve = true
        }
      }
      // En carrés de plus en plus grands : passé le meilleur trouvé, plus rien ne peut être plus près.
      for (let r = 0; r <= loin && (Math.max(0, r - 1) * CASE) ** 2 <= mieux; r++) {
        for (const b of r === 0 ? [j] : [j - r, j + r]) if (b >= j0 && b <= j1) for (let a = Math.max(i - r, i0); a <= Math.min(i + r, i1); a++) lire(a, b)
        if (r > 0) for (const a of [i - r, i + r]) if (a >= i0 && a <= i1) for (let b = Math.max(j - r + 1, j0); b <= Math.min(j + r - 1, j1); b++) lire(a, b)
      }
      return trouve ? mieux : Infinity
    },
    parmi(minX, maxX, minY, maxY, si) {
      for (let a = rang(minX); a <= rang(maxX); a++)
        for (let b = rang(minY); b <= rang(maxY); b++)
          for (const p of cases.get(cle(a, b)) ?? []) if (p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY && si(p)) return true
      return false
    },
  }
}
