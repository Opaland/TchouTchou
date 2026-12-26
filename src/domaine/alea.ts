/** Générateur pseudo-aléatoire à graine : mêmes tirages pour une même graine. */
export type Alea = () => number

export function creerAlea(graine: number): Alea {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function entier(alea: Alea, min: number, max: number): number {
  return min + Math.floor(alea() * (max - min + 1))
}

export function melanger<T>(alea: Alea, liste: T[]): T[] {
  const r = [...liste]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(alea() * (i + 1))
    ;[r[i], r[j]] = [r[j]!, r[i]!]
  }
  return r
}
