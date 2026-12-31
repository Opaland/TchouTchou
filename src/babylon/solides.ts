/**
 * Des formes pleines faites de triangles, sans aucun moteur 3D : les trains et les pièces particulières y sont
 * construits une seule fois, puis montrés par Babylon (`peindre.ts`) ou par la vue three.js (`trois/vehicules.ts`).
 * Millimètres ; y vers le haut ; un triangle se lit dans le sens inverse des aiguilles d'une montre vu du dehors.
 */
export type V3 = [x: number, y: number, z: number]
export type V2 = [u: number, v: number]

/** `peinte` : une simple teinte, qui se réunit aux autres. Vitres et phares s'allument la nuit, l'eau brille et les nuages changent de teinte : ils restent à part. */
export interface Matiere {
  couleur: string
  rugosite: number
  sorte: 'peinte' | 'vitre' | 'phare' | 'eau' | 'nuage'
}

export interface Solide {
  /** Trois sommets par triangle, trois nombres par sommet. */
  positions: number[]
  normales: number[]
  matiere: Matiere
  /** Porte une ombre : un détail posé sur une caisse n'en porte pas, et coûte une fois de moins à dessiner. */
  ombre: boolean
}

const moins = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unitaire = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

/** Des triangles de même matière, qu'on ajoute un à un ; sans normales données, la face est plate. */
function ebauche(matiere: Matiere, ombre = false) {
  const solide: Solide = { positions: [], normales: [], matiere, ombre }
  const triangle = (a: V3, b: V3, c: V3, na?: V3, nb = na, nc = na) => {
    const face = na ?? unitaire(croix(moins(b, a), moins(c, a)))
    solide.positions.push(...a, ...b, ...c)
    solide.normales.push(...face, ...(nb ?? face), ...(nc ?? face))
  }
  return { solide, triangle }
}

/** Applique à chaque sommet et à chaque normale une rotation ou un reflet. */
function transformer(s: Solide, f: (v: V3) => V3): Solide {
  for (const l of [s.positions, s.normales]) for (let i = 0; i < l.length; i += 3) [l[i], l[i + 1], l[i + 2]] = f([l[i]!, l[i + 1]!, l[i + 2]!])
  return s
}

export function deplacer(s: Solide, x: number, y: number, z: number): Solide {
  for (let i = 0; i < s.positions.length; i += 3) {
    s.positions[i]! += x
    s.positions[i + 1]! += y
    s.positions[i + 2]! += z
  }
  return s
}

/** La même chose, `fois` plus grande. */
export function agrandir(s: Solide, fois: number): Solide {
  for (let i = 0; i < s.positions.length; i++) s.positions[i]! *= fois
  return s
}

/** Autour de x : un quart de tour couche vers l'avant (+z) ce qui était debout. */
export function basculer(s: Solide, angle: number): Solide {
  const [c, d] = [Math.cos(angle), Math.sin(angle)]
  return transformer(s, ([x, y, z]) => [x, y * c - z * d, y * d + z * c])
}

/** Autour de la verticale ; un demi-tour regarde vers l'arrière. */
export function pivoter(s: Solide, angle: number): Solide {
  const [c, d] = [Math.cos(angle), Math.sin(angle)]
  return transformer(s, ([x, y, z]) => [x * c + z * d, y, z * c - x * d])
}

/** Autour de l'avant : un quart de tour met en travers de la voie ce qui était debout. */
export function rouler(s: Solide, angle: number): Solide {
  const [c, d] = [Math.cos(angle), Math.sin(angle)]
  return transformer(s, ([x, y, z]) => [x * c - y * d, x * d + y * c, z])
}

/** Son reflet de l'autre côté de l'axe, triangles remis à l'endroit. */
export function refleter(s: Solide): Solide {
  transformer(s, ([x, y, z]) => [-x, y, z])
  for (const l of [s.positions, s.normales]) {
    for (let i = 0; i < l.length; i += 9) for (let k = 0; k < 3; k++) [l[i + 3 + k], l[i + 6 + k]] = [l[i + 6 + k]!, l[i + 3 + k]!]
  }
  return s
}

export function boite(l: number, h: number, p: number, matiere: Matiere, ombre = true): Solide {
  const { solide, triangle } = ebauche(matiere, ombre)
  const demi: V3 = [l / 2, h / 2, p / 2]
  for (let axe = 0; axe < 3; axe++) {
    for (const sens of [1, -1]) {
      const coin = (u: number, v: number): V3 => {
        const q: V3 = [0, 0, 0]
        q[axe] = sens * demi[axe]!
        q[(axe + 1) % 3] = u * sens * demi[(axe + 1) % 3]!
        q[(axe + 2) % 3] = v * demi[(axe + 2) % 3]!
        return q
      }
      triangle(coin(-1, -1), coin(1, -1), coin(1, 1))
      triangle(coin(-1, -1), coin(1, 1), coin(-1, 1))
    }
  }
  return solide
}

/** Un point du cercle, compté depuis +z vers +x. */
const rond = (i: number, pans: number): [sin: number, cos: number] => [Math.sin((i / pans) * 2 * Math.PI), Math.cos((i / pans) * 2 * Math.PI)]

/** Cylindre debout, centré ; `haut` et `bas` sont ses deux rayons. */
export function cylindre(haut: number, bas: number, hauteur: number, pans: number, matiere: Matiere, ombre = false): Solide {
  const { solide, triangle } = ebauche(matiere, ombre)
  const pente = (bas - haut) / hauteur
  for (let i = 0; i < pans; i++) {
    const [[s0, c0], [s1, c1]] = [rond(i, pans), rond(i + 1, pans)]
    const [h0, h1]: [V3, V3] = [[haut * s0, hauteur / 2, haut * c0], [haut * s1, hauteur / 2, haut * c1]]
    const [b0, b1]: [V3, V3] = [[bas * s0, -hauteur / 2, bas * c0], [bas * s1, -hauteur / 2, bas * c1]]
    const [n0, n1] = [unitaire([s0, pente, c0]), unitaire([s1, pente, c1])]
    triangle(h0, b0, h1, n0, n0, n1)
    triangle(b0, b1, h1, n0, n1, n1)
    triangle(h0, h1, [0, hauteur / 2, 0], [0, 1, 0])
    triangle(b1, b0, [0, -hauteur / 2, 0], [0, -1, 0])
  }
  return solide
}

/** Une pièce « au tour » : son profil [rayon, hauteur], tourné autour de la verticale. */
export function tournage(profil: V2[], pans: number, matiere: Matiere, ombre = false): Solide {
  const { solide, triangle } = ebauche(matiere, ombre)
  // La normale d'un point du profil : celle du trait qui le touche, ou la moyenne des deux.
  const traits = profil.slice(1).map(([r, h], k): V2 => [h - profil[k]![1], profil[k]![0] - r])
  const normales = profil.map((_, k): V2 => {
    const [a, b]: [V2, V2] = [traits[k - 1] ?? [0, 0], traits[k] ?? [0, 0]]
    return [a[0] + b[0], a[1] + b[1]]
  })
  const point = ([r, h]: V2, i: number): V3 => {
    const [s, c] = rond(i, pans)
    return [r * s, h, r * c]
  }
  for (let i = 0; i < pans; i++) {
    for (let k = 0; k < profil.length - 1; k++) {
      const coin = (p: number, q: number) => ({ p: point(profil[p]!, q), n: unitaire(point(normales[p]!, q)) })
      const [a, b, c, d] = [coin(k, i), coin(k, i + 1), coin(k + 1, i + 1), coin(k + 1, i)]
      triangle(a.p, b.p, d.p, a.n, b.n, d.n)
      triangle(c.p, d.p, b.p, c.n, d.n, b.n)
    }
  }
  return solide
}

const aire2 = (a: V2, b: V2, c: V2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

/** Découpe un contour, même creux, en triangles : on lui coupe les oreilles une à une. Un contour qui se croise ou se répète est refusé : il laisserait un trou. */
export function trianguler(contour: V2[]): [V2, V2, V2][] {
  const tour = contour.reduce((s, p, i) => s + p[0] * contour[(i + 1) % contour.length]![1] - contour[(i + 1) % contour.length]![0] * p[1], 0)
  const reste = tour < 0 ? [...contour].reverse() : [...contour]
  const triangles: [V2, V2, V2][] = []
  while (reste.length > 3) {
    const n = reste.length
    const i = reste.findIndex((b, k) => {
      const [a, c] = [reste[(k + n - 1) % n]!, reste[(k + 1) % n]!]
      if (aire2(a, b, c) <= 1e-9) return false
      return !reste.some((p) => p !== a && p !== b && p !== c && aire2(a, b, p) >= 0 && aire2(b, c, p) >= 0 && aire2(c, a, p) >= 0)
    })
    if (i < 0) throw new Error(`Ce contour ne se découpe pas : ${JSON.stringify(contour)}`)
    triangles.push([reste[(i + n - 1) % n]!, reste[i]!, reste[(i + 1) % n]!])
    reste.splice(i, 1)
  }
  if (reste.length === 3) triangles.push([reste[0]!, reste[1]!, reste[2]!])
  return triangles
}

/** Une découpe plate, à une seule face, tournée vers +z. */
export function feuille(contour: V2[], matiere: Matiere, ombre = false): Solide {
  const { solide, triangle } = ebauche(matiere, ombre)
  for (const [a, b, c] of trianguler(contour)) triangle([...a, 0], [...b, 0], [...c, 0], [0, 0, 1])
  return solide
}

/** La même découpe, épaisse, de z = 0 à z = `epais`. */
export function planche(contour: V2[], epais: number, matiere: Matiere, ombre = false): Solide {
  const { solide, triangle } = ebauche(matiere, ombre)
  for (const [a, b, c] of trianguler(contour)) {
    triangle([...a, epais], [...b, epais], [...c, epais], [0, 0, 1])
    triangle([...c, 0], [...b, 0], [...a, 0], [0, 0, -1])
  }
  const sens = contour.reduce((s, p, i) => s + p[0] * contour[(i + 1) % contour.length]![1] - contour[(i + 1) % contour.length]![0] * p[1], 0) < 0 ? [...contour].reverse() : contour
  sens.forEach((a, i) => {
    const b = sens[(i + 1) % sens.length]!
    triangle([...a, 0], [...b, 0], [...b, epais])
    triangle([...a, 0], [...b, epais], [...a, epais])
  })
  return solide
}

/** Un rond plat qui regarde devant (+z). */
export function disque(rayon: number, pans: number, matiere: Matiere): Solide {
  const { solide, triangle } = ebauche(matiere)
  const p = (i: number): V3 => [rayon * Math.cos((i / pans) * 2 * Math.PI), rayon * Math.sin((i / pans) * 2 * Math.PI), 0]
  for (let i = 0; i < pans; i++) triangle(p(i), p(i + 1), [0, 0, 0], [0, 0, 1])
  return solide
}

/** Une surface de la demi-sphère du haut, en quartiers. */
export function dome(rayon: number, pans: number, etages: number, matiere: Matiere, ombre = false): Solide {
  const { solide, triangle } = ebauche(matiere, ombre)
  const p = (i: number, k: number): V3 => {
    const [haut, tour] = [((k / etages) * Math.PI) / 2, (i / pans) * 2 * Math.PI]
    return [-rayon * Math.sin(haut) * Math.cos(tour), rayon * Math.cos(haut), rayon * Math.sin(haut) * Math.sin(tour)]
  }
  for (let k = 0; k < etages; k++) {
    for (let i = 0; i < pans; i++) {
      const [a, b, c, d] = [p(i + 1, k), p(i, k), p(i, k + 1), p(i + 1, k + 1)]
      if (k > 0) triangle(a, b, d, unitaire(a), unitaire(b), unitaire(d))
      triangle(b, c, d, unitaire(b), unitaire(c), unitaire(d))
    }
  }
  return solide
}

/** Un demi-anneau dressé dans le plan x/y, aplati en hauteur : une arche. */
export function arche(rayon: number, fer: number, cotes: number, pans: number, aplati: number, matiere: Matiere): Solide {
  const { solide, triangle } = ebauche(matiere, true)
  const p = (j: number, i: number): { p: V3; n: V3 } => {
    const [v, u] = [(j / cotes) * 2 * Math.PI, (i / pans) * Math.PI]
    const n: V3 = [Math.cos(v) * Math.cos(u), Math.cos(v) * Math.sin(u), Math.sin(v)]
    return {
      p: [(rayon + fer * Math.cos(v)) * Math.cos(u), (rayon + fer * Math.cos(v)) * Math.sin(u) * aplati, fer * Math.sin(v)],
      n: unitaire([n[0], n[1] / aplati, n[2]]),
    }
  }
  for (let j = 1; j <= cotes; j++) {
    for (let i = 1; i <= pans; i++) {
      const [a, b, c, d] = [p(j, i - 1), p(j - 1, i - 1), p(j - 1, i), p(j, i)]
      triangle(a.p, b.p, d.p, a.n, b.n, d.n)
      triangle(b.p, c.p, d.p, b.n, c.n, d.n)
    }
  }
  return solide
}

/**
 * Une peau de triangles peints, un solide par matière : lisse sur les arrondis, franche là où deux faces
 * font plus de 45 degrés.
 */
export function peau(triangles: { sommets: [V3, V3, V3]; matiere: Matiere }[]): Solide[] {
  // Bien des chanfreins font 45 degrés tout juste : à la précision des cartes graphiques, celle du premier dessin,
  // chacun tombe du même côté qu'alors, et les trains gardent leurs reflets.
  const simple = (v: V3): V3 => [Math.fround(v[0]), Math.fround(v[1]), Math.fround(v[2])]
  const faces = triangles.map(({ sommets }) => {
    const [a, b, c] = sommets.map(simple) as [V3, V3, V3]
    return unitaire(croix(moins(c, b), moins(a, b)))
  })
  const cle = (v: V3) => v.map((k) => Math.round(k * 1e3)).join()
  const autour = new Map<string, V3[]>()
  triangles.forEach(({ sommets }, k) => {
    for (const v of sommets) {
      const liste = autour.get(cle(v))
      if (liste) liste.push(faces[k]!)
      else autour.set(cle(v), [faces[k]!])
    }
  })
  const parMatiere = new Map<Matiere, ReturnType<typeof ebauche>>()
  triangles.forEach(({ sommets, matiere }, k) => {
    const f = faces[k]!
    const normale = (v: V3) =>
      unitaire(autour.get(cle(v))!.filter((g) => f[0] * g[0] + f[1] * g[1] + f[2] * g[2] > Math.cos(Math.PI / 4)).reduce<V3>((s, g) => [s[0] + g[0], s[1] + g[1], s[2] + g[2]], [0, 0, 0]))
    let e = parMatiere.get(matiere)
    if (!e) parMatiere.set(matiere, (e = ebauche(matiere, true)))
    e.triangle(...sommets, normale(sommets[0]), normale(sommets[1]), normale(sommets[2]))
  })
  return [...parMatiere.values()].map((e) => e.solide)
}

/** Des solides réunis : tout ce qui est peint en un lot (la teinte triangle par triangle), et un lot par vitre ou phare. */
export interface Lot {
  /** `null` : le lot peint. */
  matiere: Matiere | null
  ombre: boolean
  positions: number[]
  normales: number[]
  /** La teinte de chaque triangle. */
  teintes: string[]
}

export function reunir(solides: readonly Solide[]): Lot[] {
  const lots = new Map<string, Lot>()
  const rangs = new Map<Matiere, number>()
  for (const s of solides) {
    const peinte = s.matiere.sorte === 'peinte'
    if (!rangs.has(s.matiere)) rangs.set(s.matiere, rangs.size)
    // Vitres et phares ne portent pas d'ombre : la caisse autour et son fond la font déjà.
    const ombre = peinte && s.ombre
    const cle = peinte ? `peint/${ombre}` : `${rangs.get(s.matiere)}`
    let lot = lots.get(cle)
    if (!lot) lots.set(cle, (lot = { matiere: peinte ? null : s.matiere, ombre, positions: [], normales: [], teintes: [] }))
    for (const v of s.positions) lot.positions.push(v)
    for (const v of s.normales) lot.normales.push(v)
    for (let i = 0; i < s.positions.length; i += 9) lot.teintes.push(s.matiere.couleur)
  }
  return [...lots.values()]
}

/** Les bornes de ce qui est posé, par axe. */
export function bornes(lots: readonly Pick<Lot, 'positions'>[]): { min: V3; max: V3 } {
  const [min, max]: [V3, V3] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]]
  for (const { positions } of lots) {
    positions.forEach((v, i) => {
      min[i % 3] = Math.min(min[i % 3]!, v)
      max[i % 3] = Math.max(max[i % 3]!, v)
    })
  }
  return { min, max }
}
