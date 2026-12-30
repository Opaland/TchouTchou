/**
 * Les rails en traits noirs sur fond blanc, en millimètres : ce qui sort de l'imprimante pour coller sur un bac
 * (lot 103) ou pour colorier (lot 143). Tout est fait de lignes brisées assez fines pour paraître courbes, même
 * à l'échelle 1 : l'emprise d'un dessin se lit alors sur ses points.
 *
 * Repère d'une pièce : l'origine au début du rail, x dans le sens de la marche, y vers la droite du train (vers le
 * bas de la feuille).
 */
import { AIGUILLAGE_Y_A_CONFIRMER, DEPASSEMENT_ROUTE, type TypePiece } from './pieces'

export type Pt = readonly [x: number, y: number]

export interface Forme {
  points: Pt[]
  /** Un trait qui ne se referme pas. */
  ouvert?: boolean
  /** Rempli de noir ; sinon de blanc, sauf un trait `fin`, qui ne cache rien. */
  noir?: boolean
  /** Un détail : trait fin, sans remplissage. */
  fin?: boolean
  /** Les rainures du rail : on les saute quand le dessin est trop petit pour elles. */
  rainure?: boolean
  /** De même pour les boutons d'un circuit entier. */
  menu?: boolean
}

export interface Boite {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

const RAD = Math.PI / 180
/** Un point tous les 2,5° : sur le bord d'une grande courbe, la corde s'écarte de l'arc de moins d'un dixième de millimètre. */
const PAS = 2.5

/** Un arc autour de (`cx`, `cy`), de `de` à `a` degrés ; 0 est à droite et l'angle descend sur la feuille. */
function arc(cx: number, cy: number, r: number, de: number, a: number, ry = r): Pt[] {
  const n = Math.max(2, Math.ceil(Math.abs(a - de) / PAS))
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = (de + ((a - de) * i) / n) * RAD
    return [cx + r * Math.cos(t), cy + ry * Math.sin(t)] as const
  })
}

const rond = (cx: number, cy: number, r: number): Pt[] => arc(cx, cy, r, 0, 360 - PAS)
const rect = (x: number, y: number, l: number, h: number): Pt[] => [[x, y], [x + l, y], [x + l, y + h], [x, y + h]]

export function boiteDe(formes: readonly Forme[]): Boite {
  const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  for (const { points } of formes)
    for (const [x, y] of points) {
      b.minX = Math.min(b.minX, x)
      b.maxX = Math.max(b.maxX, x)
      b.minY = Math.min(b.minY, y)
      b.maxY = Math.max(b.maxY, y)
    }
  return b
}

export function chemin({ points, ouvert }: Forme): string {
  return `M${points.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L')}${ouvert ? '' : 'Z'}`
}

/** Tourne de `degres` dans le sens des aiguilles, puis décale. */
export function deplacer(formes: readonly Forme[], dx: number, dy: number, degres = 0): Forme[] {
  const [c, s] = [Math.cos(degres * RAD), Math.sin(degres * RAD)]
  return formes.map((f) => ({ ...f, points: f.points.map(([x, y]) => [x * c - y * s + dx, x * s + y * c + dy] as const) }))
}

/** Le bouton d'un rail : un col, et une tête ronde. Relevé sur des rails du même genre, pas publié par Ikea. */
const COL = 8
const TETE = 6
const DEMI_COL = 3
/** De combien un bouton dépasse du bout de son rail. */
export const BOUTON = COL + TETE

/** Le contour d'un bouton posé en (0, 0) et qui sort vers x. */
function bouton(): Pt[] {
  const a = 180 - Math.asin(DEMI_COL / TETE) / RAD
  return [[0, -DEMI_COL], ...arc(COL, 0, TETE, -a, a), [0, DEMI_COL]]
}

/** Un bouton (`sort`) ou un creux au bout d'une voie : en (`x`, `y`), cette voie quittant la pièce vers `degres`. */
export function raccord(x: number, y: number, degres: number, sort: boolean): Forme {
  return deplacer([{ points: bouton(), ouvert: true }], x, y, sort ? degres : degres + 180)[0]!
}

/** Le bois d'une courbe et ses rainures : l'arc part de l'origine et tourne à gauche (1) ou à droite (-1). */
function courbe(rayon: number, angle: number, largeur: number, sens: 1 | -1): Forme[] {
  const le = (r: number, inverse = false): Pt[] => {
    const pts = arc(0, 0, r, 0, angle).map(([x, y]) => [y, -sens * (rayon - x)] as const)
    return inverse ? pts.reverse() : pts
  }
  return [
    { points: [...le(rayon + largeur / 2), ...le(rayon - largeur / 2, true)] },
    ...[-1, 1].map((s) => ({ points: le(rayon + (s * largeur) / 4), ouvert: true, fin: true, rainure: true })),
  ]
}

const rail = (l: number, largeur: number): Forme[] => [
  { points: rect(0, -largeur / 2, l, largeur) },
  ...[-1, 1].map((s) => ({ points: [[0, (s * largeur) / 4], [l, (s * largeur) / 4]] as Pt[], ouvert: true, fin: true, rainure: true })),
]

/** Le toit d'un tunnel et ses deux bouches, centré sur l'origine, le long de x. */
export function toitTunnel(longueur: number, largeur: number): Forme[] {
  const cote = largeur * 0.9
  return [
    { points: rect(-longueur / 2, -cote, longueur, 2 * cote) },
    ...[1, -1].map((s) => ({ points: arc((s * longueur) / 2, 0, largeur / 2, 90, s === 1 ? 270 : -90), noir: true })),
    { points: [[-longueur / 2 + largeur * 0.75, 0], [longueur / 2 - largeur * 0.75, 0]], ouvert: true, fin: true },
  ]
}

/** La route d'un passage à niveau, sous le rail (`dessous`) puis ses barrières. Centré sur l'origine. */
export function passage(longueur: number, largeur: number): { dessous: Forme[]; dessus: Forme[] } {
  const bout = longueur / 2 + DEPASSEMENT_ROUTE
  const large = longueur - 8
  const tirets = Array.from({ length: Math.floor(bout / 12) }, (_, i) => [-bout + i * 24 + 5, -bout + i * 24 + 17] as const).filter(([, a]) => a < bout)
  return {
    dessous: [{ points: rect(-large / 2, -bout, large, 2 * bout) }, ...tirets.map(([de, a]) => ({ points: [[0, de], [0, a]] as Pt[], ouvert: true, fin: true }))],
    dessus: [-1, 1].flatMap((s) => {
      const y = s * (largeur / 2 + longueur * 0.16)
      const x = s * (large / 2 + largeur * 0.3)
      const e = largeur * 0.14
      return [
        { points: rect(Math.min(0, x), y - e, Math.abs(x), 2 * e) },
        // Une bande sur deux est noire : la barrière se reconnaît sans son rouge.
        ...[0.2, 0.55].map((t) => ({ points: rect(x * t + Math.min(0, x * 0.17), y - e, Math.abs(x) * 0.17, 2 * e), noir: true })),
        { points: rond(x, y, largeur * 0.22) },
      ]
    }),
  }
}

/** Une cloche debout, centrée sur l'origine. */
function cloche(r: number): Forme[] {
  return [
    { points: [[0, -1.05 * r], [0, -1.5 * r]], ouvert: true },
    { points: [[-r, 0.45 * r], ...arc(0, 0.1 * r, r, 180, 360, 1.15 * r), [r, 0.45 * r]] },
    { points: rond(0, 0.78 * r, r * 0.3), noir: true },
  ]
}

/** Les arcs d'un pont vus de dessus, le long de ses deux bords. */
function festons(l: number, nombre: number, largeur: number): Forme[] {
  const pas = (l - 8) / nombre
  return [-1, 1].flatMap((s) =>
    Array.from({ length: nombre }, (_, i) => ({ points: arc(4 + pas * (i + 0.5), (s * largeur) / 2, pas / 2, s === 1 ? 0 : 180, s === 1 ? 180 : 360, largeur * 0.4) })),
  )
}

/** Ce qui se peint sous le rail, le rail, ce qui se peint dessus. */
export interface Etages {
  dessous: Forme[]
  rail: Forme[]
  dessus: Forme[]
}

/**
 * Une pièce de voie vue de dessus. `sens` : celui de l'élément posé (courbe à gauche ou à droite, rampe qui monte ou
 * descend). `cap` : pour la cloche, qui reste debout sur la feuille quel que soit le sens de la voie.
 */
export function vueDessus(p: TypePiece, largeur: number, sens: 1 | -1 = 1, cap = 0, rayonBranche = 205): Etages {
  const l = p.longueur ?? 0
  const w = largeur
  const vide: Etages = { dessous: [], rail: [], dessus: [] }
  if (p.genre === 'courbe') return { ...vide, rail: courbe(p.rayon ?? 0, p.angle ?? 0, w, sens) }
  if (p.genre === 'rampe') {
    // Trois chevrons qui montrent le haut.
    const chevrons = [0.25, 0.5, 0.75].map((t) => ({ points: [[l * t - 7 * sens, -11], [l * t + 7 * sens, 0], [l * t - 7 * sens, 11]] as Pt[], ouvert: true }))
    return { ...vide, rail: rail(l, w), dessus: chevrons.map((f) => ({ ...f, fin: true })) }
  }
  if (p.genre !== 'droite') return vide
  switch (p.habit) {
    case 'y-un':
    case 'y-deux': {
      const [de, a] = p.habit === 'y-deux' ? [w / 2, w] : [w, w / 2]
      const e = AIGUILLAGE_Y_A_CONFIRMER.entraxe / 2
      return {
        ...vide,
        rail: [
          { points: [[0, -de], [l, -a], [l, a], [0, de]] },
          ...[-1, 1].flatMap((voie) =>
            [-1, 1].map((r) => ({ points: [[0, (de === w ? voie * e : 0) + (r * w) / 4], [l, (a === w ? voie * e : 0) + (r * w) / 4]] as Pt[], ouvert: true, fin: true, rainure: true })),
          ),
        ],
      }
    }
    case 'passage': {
      const r = passage(l, w)
      return { dessous: deplacer(r.dessous, l / 2, 0), rail: rail(l, w), dessus: deplacer(r.dessus, l / 2, 0) }
    }
    case 'clochette': {
      const r = w * 0.56
      return { dessous: [{ points: rect(l / 2 - 1.2 * r, 0, 2.4 * r, w / 2 + 2.5 * r) }], rail: rail(l, w), dessus: deplacer(cloche(r), l / 2, w / 2 + 1.35 * r, cap) }
    }
    case 'plaque': {
      const r = l / 2 / Math.cos(22.5 * RAD)
      const coins = Array.from({ length: 8 }, (_, i) => [l / 2 + r * Math.cos((22.5 + 45 * i) * RAD), r * Math.sin((22.5 + 45 * i) * RAD)] as const)
      return { dessous: [{ points: coins }, { points: rond(l / 2, 0, l * 0.42) }], rail: rail(l, w), dessus: [{ points: rond(l / 2, 0, 5), noir: true }] }
    }
    case 'aiguillage-gauche':
    case 'aiguillage-droit':
      // La branche s'arrête à peine plus loin que le bout droit, même avec de très grandes courbes.
      return { ...vide, dessous: courbe(rayonBranche, Math.min(45, Math.asin(Math.min(1, (l + 20) / rayonBranche)) / RAD), w, p.habit === 'aiguillage-gauche' ? 1 : -1), rail: rail(l, w) }
    case 'pont-arcs':
      return { ...vide, dessous: festons(l, 2, w), rail: rail(l, w) }
    case 'grand-pont':
      return { ...vide, dessous: festons(l, 3, w), rail: rail(l, w) }
    default:
      return { ...vide, rail: rail(l, w) }
  }
}

/** La gare, l'arbre et la bête en traits, dans un carré de 100 centré : les mêmes silhouettes que sur le plan. */
export function figure(genre: 'gare' | 'arbre' | 'animal'): Forme[] {
  if (genre === 'gare')
    return [
      { points: rect(-36, -8, 72, 48) },
      { points: [[-46, -8], [0, -44], [46, -8]] },
      { points: rect(-9, 12, 18, 28) },
      { points: rond(0, -20, 9) },
      { points: [[0, -25], [0, -20], [4, -20]], ouvert: true, fin: true },
      ...[-27, 15].map((x) => ({ points: rect(x, 10, 12, 12), fin: true })),
    ]
  if (genre === 'arbre')
    return [{ points: rect(-8, 10, 16, 34) }, { points: rond(0, -12, 32) }, { points: rond(-12, -20, 6), fin: true }, { points: rond(13, -6, 6), fin: true }]
  const corne = (s: number): Forme => ({ points: [[s * 24, -26], [s * 33, -35], [s * 30, -46]], ouvert: true })
  return [
    corne(-1),
    corne(1),
    { points: arc(-36, -12, 14, 0, 360 - PAS, 9) },
    { points: arc(36, -12, 14, 0, 360 - PAS, 9) },
    { points: arc(0, 0, 30, 0, 360 - PAS, 38) },
    { points: arc(-15, -12, 11, 0, 360 - PAS, 9), fin: true },
    { points: rond(-12, -6, 4), noir: true },
    { points: rond(12, -6, 4), noir: true },
    { points: arc(0, 24, 26, 0, 360 - PAS, 17) },
    { points: rond(-9, 24, 3.5), noir: true },
    { points: rond(9, 24, 3.5), noir: true },
  ]
}

/** L'épaisseur du bois d'un rail vu de côté, approchée. */
const BOIS_DE_COTE = 12

/** Le dessin d'une étiquette, à l'échelle 1 (`reduit` : une pièce dont on ne connaît pas la taille). */
export interface DessinEtiquette {
  formes: Forme[]
  boite: Boite
  /** D'où on la regarde. */
  cote?: true
  reduit?: true
}

/**
 * Le dessin à comparer à la pièce : ses vraies longueurs, ses boutons et ses creux. Ce qui se reconnaît mieux de
 * profil (rampe, ponts, pilier) est vu de côté.
 */
export function dessinEtiquette(p: TypePiece, largeur: number, rayonBranche?: number): DessinEtiquette {
  const l = p.longueur ?? 0
  const fini = (formes: Forme[], plus: Partial<DessinEtiquette> = {}): DessinEtiquette => ({ formes, boite: boiteDe(formes), ...plus })
  if (p.genre === 'pilier') {
    const h = p.hauteur ?? 0
    return fini([{ points: rect(-25, -h, 50, h) }, { points: [[-25, -h + 10], [25, -h + 10]], ouvert: true, fin: true }], { cote: true })
  }
  if (p.genre === 'rampe') {
    const h = p.hauteur ?? 0
    const haut = (dessus: number): Pt[] => Array.from({ length: 41 }, (_, i) => {
      const t = i / 40
      return [l * t, -dessus - h * t * t * (3 - 2 * t)] as const
    })
    return fini([{ points: [...haut(BOIS_DE_COTE), ...haut(0).reverse()] }], { cote: true })
  }
  if (p.habit === 'pont-arcs' || p.habit === 'grand-pont') {
    const nombre = p.habit === 'pont-arcs' ? 2 : 3
    const pas = l / nombre
    const arcs = Array.from({ length: nombre }, (_, i) => {
      const cx = pas * (i + 0.5)
      return { points: [...arc(cx, 0, pas / 2, 180, 360), ...arc(cx, 0, pas / 2 - 8, 360, 180)] }
    })
    return fini([...arcs, { points: rect(0, 0, l, BOIS_DE_COTE) }], { cote: true })
  }
  if (p.id === 'tunnel') return fini(toitTunnel(l, largeur))
  if (p.id === 'gare' || p.id === 'arbre') return fini(figure(p.id).map((f) => ({ ...f, points: f.points.map(([x, y]) => [x * 0.6, y * 0.6] as const) })), { reduit: true })
  const { dessous, rail: bois, dessus } = vueDessus(p, largeur, 1, 0, rayonBranche)
  const bouts: Forme[] = []
  if (p.genre === 'courbe') {
    const a = p.angle ?? 0
    const r = p.rayon ?? 0
    bouts.push(raccord(0, 0, 180, false), raccord(r * Math.sin(a * RAD), -r * (1 - Math.cos(a * RAD)), -a, true))
    // Posée en arche, elle prend le moins de place.
    return fini(deplacer([...bois, ...bouts], 0, 0, a / 2))
  }
  const e = AIGUILLAGE_Y_A_CONFIRMER.entraxe / 2
  if (p.habit === 'y-un') bouts.push(raccord(0, -e, 180, false), raccord(0, e, 180, false), raccord(l, 0, 0, true))
  else if (p.habit === 'y-deux') bouts.push(raccord(0, 0, 180, false), raccord(l, -e, 0, true), raccord(l, e, 0, true))
  else if (p.habit === 'plaque') {
    // Trois boutons face à trois creux.
    for (const a of [-45, 0, 45]) {
      bouts.push(raccord(l / 2 + (l / 2) * Math.cos(a * RAD), (l / 2) * Math.sin(a * RAD), a, true))
      bouts.push(raccord(l / 2 - (l / 2) * Math.cos(a * RAD), -(l / 2) * Math.sin(a * RAD), a + 180, false))
    }
  } else bouts.push(raccord(0, 0, 180, p.id === 'droite-54-tenons'), raccord(l, 0, 0, p.id !== 'droite-54-trous'))
  return fini([...dessous, ...bois, ...bouts, ...dessus])
}
