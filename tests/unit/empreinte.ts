/** Une forme résumée en peu de nombres : qu'une pièce bouge, grandisse, change de teinte ou se retourne, et ils changent. */
export interface Vrac {
  positions: readonly number[]
  normales: readonly number[]
  teintes: readonly string[]
  ombre: boolean
}

export function empreinte(lots: readonly Vrac[]): string {
  const parTeinte = new Map<string, number[]>()
  for (const { positions: p, normales: n, teintes, ombre } of lots) {
    teintes.forEach((t, i) => {
      const cle = `${t}${ombre ? '*' : ''}`
      let e = parTeinte.get(cle)
      if (!e) parTeinte.set(cle, (e = [0, 0, 0]))
      const [a, b, c] = [0, 3, 6].map((k) => [0, 1, 2].map((axe) => p[i * 9 + k + axe]!)) as [number[], number[], number[]]
      const [u, v] = [b, c].map((q) => q.map((x, axe) => x - a[axe]!)) as [number[], number[]]
      const face = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!]
      const centre = a.map((x, axe) => (x + b[axe]! + c[axe]!) / 3)
      const normale = [0, 1, 2].map((axe) => n[i * 9 + axe]! + n[i * 9 + 3 + axe]! + n[i * 9 + 6 + axe]!)
      e[0]!++
      // L'aire vue de sa normale : une face à l'envers la ferait baisser.
      e[1]! += face.reduce((s, x, axe) => s + x * normale[axe]!, 0) / 6
      // Où elle est, et de quel côté elle regarde. Le terme impair en x distingue une pièce de son reflet.
      e[2]! += (Math.hypot(...face) / 2) * (centre[0]! ** 2 + centre[0]! * (5 + centre[2]! ** 2 / 100) + 2 * centre[1]! + 3 * centre[2]!) + face[0]! * centre[0]! + face[2]! * centre[2]!
    })
  }
  return [...parTeinte].sort(([a], [b]) => (a < b ? -1 : 1)).map(([t, [n, aire, place]]) => `${t} ${n} ${aire!.toFixed(0)} ${(place! / 100).toFixed(0)}`).join(' | ')
}
