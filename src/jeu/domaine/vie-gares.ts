/**
 * La vie autour des gares : moulin, mare aux canards, vaches et moutons qui broutent. Où la poser sans rien cacher,
 * comment elle remue, et quand elle salue un train qui arrive. Pur, sans interface. Millimètres, degrés, secondes.
 */
import { gareSous, type Partie } from './partie'
import { placeAiguillage, type PlaceGare } from './places'
import { aiguillages, type Reseau } from './reseau'

export type GenreVie = 'moulin' | 'etang' | 'vaches' | 'moutons'

/** Ce qu'un coin touché fait entendre, ceux de la fiche compris (issue 833). */
export type VoixDuCoin = 'vache' | 'mouton' | 'etang' | 'moulin'
export const voixDe = (genre: GenreVie | 'ferme' | 'animal'): VoixDuCoin => (genre === 'moulin' || genre === 'etang' ? genre : genre === 'moutons' ? 'mouton' : 'vache')

/** Un coin vivant, à côté d'une gare. */
export interface CoinDeVie {
  gare: string
  genre: GenreVie
  x: number
  y: number
  cap: number
  /** Le rayon de la place qu'il occupe au sol, et sa hauteur. */
  rayon: number
  hauteur: number
  /** De combien il est agrandi par rapport aux décors d'« En relief ». */
  echelle: number
}

interface Point {
  x: number
  y: number
}

/** Un rectangle au sol, dans le repère d'un point : `long` dans son cap, `cote` vers sa gauche. */
export interface Emprise extends Point {
  cap: number
  long: [number, number]
  cote: [number, number]
}

export interface Alentours {
  voie: readonly Point[]
  /** Les voies dessinées que le train ne prend pas : rien ne s'y pose, mais l'image ne se cadre pas sur elles. */
  deviee?: readonly Point[]
  gares: ReadonlyArray<{ id: string; coeur: Emprise; quai: Emprise; agrement?: Emprise; clocher?: Point & { rayon: number; hauteur: number }; voulus: readonly GenreVie[] }>
  /** Les boutons d'aiguillage : ni couverts ni cachés. */
  boutons: readonly Point[]
  /** Ce qui est déjà posé au sol. */
  pris: ReadonlyArray<Point & { rayon: number }>
}

/** Ce que chaque gare aimerait avoir près d'elle : d'abord ce qui la raconte, puis de l'eau ou des bêtes. */
const VOULUS: Record<string, readonly GenreVie[]> = {
  ville: ['moulin', 'etang'],
  plage: ['etang', 'moutons'],
  ferme: ['vaches', 'etang'],
  foret: ['moutons', 'etang'],
  colline: ['moutons', 'etang'],
}

/** La place et la hauteur de chacun, à l'échelle des décors d'« En relief », et son agrandissement voulu : canards et moutons doivent se voir au téléphone. */
const TAILLES: Record<GenreVie, { rayon: number; hauteur: number; echelle: number }> = {
  moulin: { rayon: 46, hauteur: 112, echelle: 1.1 },
  etang: { rayon: 60, hauteur: 30, echelle: 1.2 },
  vaches: { rayon: 68, hauteur: 48, echelle: 0.95 },
  moutons: { rayon: 60, hauteur: 38, echelle: 1.4 },
}
/** Faute de place, on rapetisse un peu, jamais plus ; les moutons partent de plus gros. */
const REDUCTIONS = [1, 0.85, 0.7]
const reductionsDe = (genre: GenreVie, second: boolean) => (genre === 'moutons' ? (second ? REDUCTIONS : [...REDUCTIONS, 0.6, 0.5]) : second ? [1] : REDUCTIONS)
/** Bien assez de choses à regarder : au-delà, la table se remplit et le téléphone peine. */
const AU_PLUS = 6
const MARES_AU_PLUS = 2

/** Du milieu de la voie au flanc d'un train, avec un peu d'air. */
const GABARIT = 40
const BOUTON = 38
const AIR = 8
/** Ce qui sépare un second coin des autres. */
const ECART = 60
/** La table s'ouvre vue du côté des y négatifs, ou, téléphone debout, du côté des x négatifs. */
const REGARDS: readonly Point[] = [{ x: 0, y: 1 }, { x: 1, y: 0 }]
/** Vue de là, une chose haute de 1 cache le sol sur 1,3 derrière elle, au plus fort de la perspective. */
const CACHE = 1.3
/** Hors de l'emprise des rails, l'image n'est plus sûre de tout montrer. */
const BORD = 60
const PORTEE = 460
/** La hauteur d'une gare, qui cache ce qui est derrière. */
const HAUTEUR_GARE = 90

const versRepere = (e: Emprise, p: Point) => {
  const c = (e.cap * Math.PI) / 180
  const [dx, dy] = [p.x - e.x, p.y - e.y]
  return { long: dx * Math.cos(c) + dy * Math.sin(c), cote: -dx * Math.sin(c) + dy * Math.cos(c) }
}

/** La distance d'un point à un rectangle ; nulle dedans. */
export function ecartA(e: Emprise, p: Point): number {
  const { long, cote } = versRepere(e, p)
  return Math.hypot(Math.max(e.long[0] - long, 0, long - e.long[1]), Math.max(e.cote[0] - cote, 0, cote - e.cote[1]))
}

/** Des points posés sur tout un rectangle, tous les 20 mm au plus. */
function semis(e: Emprise): Point[] {
  const c = (e.cap * Math.PI) / 180
  const pas = ([a, b]: [number, number]) => Array.from({ length: Math.ceil((b - a) / 20) + 1 }, (_, i, l = Math.ceil((b - a) / 20)) => a + ((b - a) * i) / Math.max(1, l))
  return pas(e.long).flatMap((l) => pas(e.cote).map((k) => ({ x: e.x + l * Math.cos(c) - k * Math.sin(c), y: e.y + l * Math.sin(c) + k * Math.cos(c) })))
}

/** Vrai si une chose de cette taille, posée en `c`, passe devant `p` pour qui regarde la table comme elle s'ouvre. */
export const cache = (c: Point & { rayon: number; hauteur: number }, p: Point): boolean =>
  REGARDS.some((r) => {
    const derriere = (p.x - c.x) * r.x + (p.y - c.y) * r.y
    const cote = Math.abs((p.x - c.x) * r.y - (p.y - c.y) * r.x)
    return derriere > 0 && derriere < c.hauteur * CACHE + c.rayon * 0.5 && cote < c.rayon + 14
  })

/** Vrai si le milieu d'un coin de ce rayon disparaît derrière une chose haute et mince. */
const derriereLui = (h: Point & { rayon: number; hauteur: number }, p: Point, rayon: number): boolean => cache({ ...h, rayon: h.rayon + rayon * 0.3 }, p)

/**
 * Au moins un coin vivant par gare, puis un second là où il reste de la place : au plus près de la gare, sans
 * toucher ni cacher la voie, un quai ou un aiguillage. Toujours les mêmes places pour le même réseau.
 */
export function placerVie(a: Alentours): CoinDeVie[] {
  const xs = a.voie.map((p) => p.x)
  const ys = a.voie.map((p) => p.y)
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const rails = [...a.voie, ...(a.deviee ?? [])]
  const aVoir = [...rails, ...a.boutons, ...a.gares.flatMap((g) => semis(g.quai))]
  const poses: CoinDeVie[] = []
  /** Le cap d'un moulin dont les ailes se voient des deux côtés d'où la table s'ouvre : entre les deux yeux, plus près du premier, le plus courant. */
  const deFace = (p: Point) => {
    const loin = Math.max(x1 - x0, y1 - y0) * 1.6
    const vers = REGARDS.map((r) => [(x0 + x1) / 2 - r.x * loin - p.x, (y0 + y1) / 2 - r.y * loin - p.y] as const)
    const [dx, dy] = [0, 1].map((k) => vers.reduce((n, v, i) => n + ((2 - i) * v[k]!) / Math.hypot(v[0], v[1]), 0)) as [number, number]
    return (Math.atan2(-dx, dy) * 180) / Math.PI
  }

  /** `large` : de combien il s'écarte des autres coins, pour que deux troupeaux n'en fassent pas un. */
  const chercher = (g: Alentours['gares'][number], genre: GenreVie, reduction: number, large: number): CoinDeVie | null => {
    const t = TAILLES[genre]
    const echelle = t.echelle * reduction
    const [rayon, hauteur] = [t.rayon * echelle, t.hauteur * echelle]
    const milieu = { x: g.coeur.x, y: g.coeur.y }
    let meilleur: Point | null = null
    let note = Infinity
    for (let d = 90; d <= PORTEE; d += 12) {
      for (let k = 0; k < 36; k++) {
        const angle = (k * Math.PI) / 18
        const p = { x: milieu.x + d * Math.cos(angle), y: milieu.y + d * Math.sin(angle) }
        const dehors = Math.max(x0 - p.x, p.x - x1, y0 - p.y, p.y - y1, 0)
        if (dehors > BORD || d >= note) continue
        // Derrière une maison, ou à la place du décor de la gare : seulement s'il n'y a pas mieux.
        const derriere = a.gares.some(({ coeur }) => REGARDS.some((r) => ecartA(coeur, { x: p.x - r.x * HAUTEUR_GARE * 0.8, y: p.y - r.y * HAUTEUR_GARE * 0.8 }) < rayon * 0.5))
        const clocher = a.gares.some(({ clocher: h }) => h && derriereLui(h, p, rayon))
        const genant = a.gares.filter(({ agrement }) => agrement && ecartA(agrement, p) < rayon + AIR).length
        const n = d + dehors * 2 + (derriere || clocher ? 90 : 0) + genant * 150
        if (n >= note) continue
        if (rails.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < rayon + GABARIT)) continue
        if (a.boutons.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < rayon + BOUTON + AIR)) continue
        if (a.gares.some(({ coeur }) => ecartA(coeur, p) < rayon + AIR)) continue
        if (a.pris.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < rayon + q.rayon + AIR)) continue
        const ici = { ...p, rayon, hauteur }
        if (poses.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < rayon + q.rayon + AIR + large || cache(q, p) || cache(ici, q))) continue
        if (aVoir.some((q) => cache(ici, q))) continue
        meilleur = p
        note = n
      }
    }
    return meilleur && { gare: g.id, genre, ...meilleur, cap: genre === 'moulin' ? deFace(meilleur) : 0, rayon, hauteur, echelle }
  }

  const ajouter = (g: Alentours['gares'][number], genres: readonly GenreVie[], second = false) => {
    for (const genre of genres) {
      if (genre === 'etang' && poses.filter((c) => c.genre === 'etang').length >= MARES_AU_PLUS) continue
      for (const r of reductionsDe(genre, second)) {
        const coin = chercher(g, genre, r, second ? ECART : 0)
        if (coin) return void poses.push(coin)
      }
    }
  }
  for (const g of a.gares) ajouter(g, g.voulus)
  for (const g of a.gares) {
    if (poses.length >= AU_PLUS) break
    const deja = poses.find((c) => c.gare === g.id)?.genre
    ajouter(g, g.voulus.filter((v) => v !== deja), true)
  }
  return poses
}

/** Le quai, puis la gare derrière lui, puis ce qui la décore (voir `rendu/decor.ts`), dans le repère du quai. */
const deGare = (p: PlaceGare): { quai: Emprise; coeur: Emprise; agrement: Emprise } => {
  const vers = (a: number, b: number): [number, number] => (p.signe > 0 ? [a, b] : [-b, -a])
  const ici = { x: p.x, y: p.y, cap: p.cap }
  return {
    quai: { ...ici, long: [-95, 95], cote: vers(-23, 23) },
    coeur: { ...ici, long: [-97, 97], cote: vers(-24, 82) },
    agrement: { ...ici, long: [-120, 110], cote: vers(82, 150) },
  }
}

const pointsDe = (r: Reseau): Point[] => [...r.segments.values()].flatMap((s) => s.points)

/** Le clocher de la ville, plus haut que sa gare et à côté d'elle (voir `rendu/decor.ts`). */
const clocherDe = (p: PlaceGare) => {
  const c = (p.cap * Math.PI) / 180
  const [long, cote] = [-90, p.signe * 85]
  return { x: p.x + long * Math.cos(c) - cote * Math.sin(c), y: p.y + long * Math.sin(c) + cote * Math.cos(c), rayon: 25, hauteur: 155 }
}

/** La vie autour des gares d'un niveau. */
export function vieDuNiveau(r: Reseau, places: ReadonlyMap<string, PlaceGare>): CoinDeVie[] {
  return placerVie({
    voie: pointsDe(r),
    gares: [...places].map(([id, p]) => ({ id, ...deGare(p), ...(id === 'ville' ? { clocher: clocherDe(p) } : {}), voulus: VOULUS[id] ?? ['moutons', 'etang'] })),
    boutons: aiguillages(r).map((a) => placeAiguillage(r, a)),
    pris: [],
  })
}

/** Une gare du circuit de la famille, au milieu de son bâtiment ; `cap` : son quai est à sa gauche. */
export interface GareLibre extends Point {
  id: string
  cap: number
}

/** À moins de cela, ce que la fiche montre déjà suffit à faire vivre une gare. */
const VOISIN = 260

/**
 * En jeu libre, le pays de la fiche vit déjà : on n'ajoute un coin qu'à la gare qui n'a rien de vivant à côté,
 * et jamais sur ce que la famille a posé. `deviee` : la voie qui s'écarte des aiguillages, que le train ne prend pas.
 */
export function vieDuCircuit(r: Reseau, gares: readonly GareLibre[], pris: Alentours['pris'], vivants: ReadonlyArray<Point & { genre: string }>, deviee: readonly Point[] = []): CoinDeVie[] {
  const seules = gares.filter((g) => !vivants.some((v) => Math.hypot(v.x - g.x, v.y - g.y) < VOISIN))
  // Ce que le pays n'a pas encore d'abord : deux moulins côte à côte n'apprennent rien.
  const deja = (v: GenreVie) => Number(vivants.some((d) => d.genre === v))
  const emprises = gares.map((g) => {
    const ici = { x: g.x, y: g.y, cap: g.cap }
    return { id: g.id, coeur: { ...ici, long: [-64, 64], cote: [-24, 62] } as Emprise, quai: { ...ici, long: [-62, 62], cote: [30, 62] } as Emprise }
  })
  const coins = placerVie({
    voie: pointsDe(r),
    deviee,
    gares: emprises.map((e) => ({ ...e, voulus: seules.some((s) => s.id === e.id) ? [...new Set<GenreVie>([...VOULUS[e.id]!, 'moutons'])].sort((v, w) => deja(v) - deja(w)) : [] })),
    boutons: [],
    pris,
  })
  return coins.filter((c, i) => coins.findIndex((x) => x.gare === c.gare) === i)
}

/** Où se tient chaque bête d'un troupeau, autour de son milieu et avant agrandissement, et vers où elle regarde. */
export const TROUPEAU: ReadonlyArray<Point & { cap: number }> = [
  { x: -2, y: 33, cap: 170 },
  { x: -33, y: -12, cap: 20 },
  { x: 32, y: -20, cap: 200 },
]

/** Un bouton garde au moins cette place autour de lui, en pixels, même s'il est dessiné plus petit : 44 de large. */
const CIBLE = 22

/**
 * Un coin et un bouton d'aiguillage sont tous deux sous le doigt. Le coin ne répond que s'il est deux fois mieux
 * visé, et loin du bouton : un appui maladroit tourne l'aiguillage. Distances au doigt et `disque` dessiné, en pixels.
 */
export const coinMieuxVise = (coin: number, bouton: number, disque: number): boolean => bouton > Math.max(CIBLE, disque) && coin < bouton / 2

/** Combien une bête a la tête dans l'herbe, de 0 (elle regarde) à 1 ; chacune à son tour. */
export function brouter(t: number, rang: number): number {
  const PERIODE = 7
  const ici = (((t + rang * 2.6) % PERIODE) + PERIODE) % PERIODE
  const doux = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v))
  const baisse = doux(ici / 0.8) * (1 - doux((ici - 4.6) / 0.8))
  // En bas, elle mâche : la tête remonte un peu et redescend.
  return baisse * (0.9 + 0.1 * Math.cos(t * 7 + rang))
}

/** Combien de ronds s'élargissent à la fois sur une mare, et le temps que chacun met à toucher la rive. */
export const RONDS = 2
const TRAVERSEE = 4.5
/** La taille de chaque rond, de 0 (au milieu) à 1 (à la rive). */
export const rondsDansLEau = (t: number): number[] => Array.from({ length: RONDS }, (_, i) => (((t / TRAVERSEE + i / RONDS) % 1) + 1) % 1)

/**
 * Les gares où un train vient de s'arrêter. `aQuai` retient qui y est déjà : on ne salue chacun qu'une fois par
 * arrêt, et pas ceux qui étaient là à l'ouverture (`aQuai` nul).
 */
export function arrivees(p: Partie, aQuai: ReadonlySet<string> | null): { gares: string[]; aQuai: Set<string> } {
  const ici = new Set<string>()
  const gares: string[] = []
  for (const r of p.rames) {
    if (r.pilote === 'wagon' || r.vitesse > 0) continue
    const g = gareSous(p, r)
    if (!g) continue
    const cle = `${r.id}@${g.id}`
    ici.add(cle)
    if (aQuai && !aQuai.has(cle)) gares.push(g.id)
  }
  return { gares, aQuai: ici }
}
