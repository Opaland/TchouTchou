import { avancerPartiel, echantillonner, emprise, tracer, type Catalogue, type Circuit, type Point, type Pose } from './circuit'
import { creerAlea } from './alea'
import { DEPASSEMENT_ROUTE } from './pieces'

/** Ce qu'on pose autour de la voie pour que l'enfant ait une histoire à se raconter. */
export type GenreDecor = 'tunnel' | 'gare' | 'moulin' | 'ferme' | 'etang' | 'maison' | 'arbre' | 'fleurs'

export interface Decor {
  genre: GenreDecor
  x: number
  y: number
  /** Orientation en degrés, comme le cap d'une pose. */
  cap: number
  /** Rayon de la place occupée au sol. */
  rayon: number
  /** Numéro de variante : couleur de maison, taille d'arbre. */
  variante: number
}

/** Combien de chaque chose, au plus, et la place de chacune : le téléphone doit rester fluide. */
const VOULUS: [GenreDecor, number, number][] = [
  ['moulin', 1, 42],
  ['ferme', 1, 78],
  ['etang', 1, 62],
  ['maison', 4, 36],
  ['arbre', 16, 24],
  ['fleurs', 12, 13],
]

/** Distance gardée entre le bord d'un objet et l'axe de la voie, en plus de la demi-largeur du rail. */
const MARGE = 6

/** Les droites nues posées au sol : un tunnel ou une gare ne vont pas sur un passage à niveau. */
function droitesAuSol(c: Circuit, cat: Catalogue, poses: Pose[]) {
  // Assez longues pour porter un tunnel sans qu'il déborde : au moins la droite courte (ou 14 cm si elle est plus longue).
  const assez = Math.min(140, cat.get('droite-courte')?.longueur ?? 140)
  return c.elements
    .map((el, i) => ({ el, i, piece: cat.get(el.piece) }))
    .filter(({ piece, i }) => piece?.genre === 'droite' && !piece.habit && (piece.longueur ?? 0) >= assez && (poses[i]?.z ?? 0) <= 1)
}

function tunnelsSur(c: Circuit, cat: Catalogue, poses: Pose[], voie: Point[], auPlus: number): Pose[] {
  const n = c.elements.length
  const pris: Pose[] = []
  for (const { el, i } of droitesAuSol(c, cat, poses)) {
    if (pris.length >= auPlus) break
    const m = avancerPartiel(poses[i]!, el, cat, 0.5)
    const voisins = new Set([i, (i + 1) % n, (i + n - 1) % n])
    const degage = voie.every((p) => voisins.has(p.element) || Math.hypot(p.x - m.x, p.y - m.y) >= 105)
    const loinDuPont = voie.every((p) => p.z <= 1 || Math.hypot(p.x - m.x, p.y - m.y) > 160)
    // Un par droite, et « dégagée » les tient à plus d'une longueur de tunnel les uns des autres.
    if (degage && loinDuPont) pris.push(m)
  }
  return pris
}

/** Où poser les tunnels, `auPlus` d'entre eux : chacun au milieu d'une droite nue, au sol, dégagée et loin du pont. */
export function ouPoserLesTunnels(c: Circuit, cat: Catalogue, auPlus: number): Pose[] {
  const voie = echantillonner(c, cat, 12)
  return voie.length === 0 ? [] : tunnelsSur(c, cat, tracer(c, cat).poses, voie, auPlus)
}

export function ouPoserLeTunnel(c: Circuit, cat: Catalogue): Pose | null {
  return ouPoserLesTunnels(c, cat, 1)[0] ?? null
}

export function placerDecor(c: Circuit, cat: Catalogue, largeur: number, tunnels = 1): Decor[] {
  const voie = echantillonner(c, cat, 12)
  if (voie.length === 0) return []
  const { poses } = tracer(c, cat)
  const e = emprise(c, cat, largeur)
  const decor: Decor[] = []
  const couloir = largeur / 2 + MARGE
  const loinDeLaVoie = (x: number, y: number, rayon: number) => voie.every((p) => Math.hypot(p.x - x, p.y - y) >= rayon + couloir)
  /** Les passages à niveau : leur route traverse la voie et déborde de la pièce, le pays la laisse libre. */
  const routes = c.elements.flatMap((el, i) => {
    const type = cat.get(el.piece)
    if (type?.habit !== 'passage') return []
    const demi = (type.longueur ?? 0) / 2
    // Un peu d'air au bout de la rue : un sapin planté au ras la cacherait, vu de trois quarts.
    return [{ m: avancerPartiel(poses[i]!, el, cat, 0.5), long: demi, travers: demi + DEPASSEMENT_ROUTE + 40 }]
  })
  const horsDesRoutes = (x: number, y: number, rayon: number) =>
    routes.every(({ m, long, travers }) => {
      const cap = (m.cap * Math.PI) / 180
      const dx = (x - m.x) * Math.cos(cap) + (y - m.y) * Math.sin(cap)
      const dy = -(x - m.x) * Math.sin(cap) + (y - m.y) * Math.cos(cap)
      return Math.hypot(Math.max(0, Math.abs(dx) - long), Math.max(0, Math.abs(dy) - travers)) >= rayon
    })
  const loinDesAutres = (x: number, y: number, rayon: number) => decor.every((d) => Math.hypot(d.x - x, d.y - y) >= d.rayon + rayon)

  // Le tunnel de verdure et la gare tiennent à la voie : on leur cherche une droite au sol.
  const droites = droitesAuSol(c, cat, poses)
  for (const t of tunnelsSur(c, cat, poses, voie, tunnels)) decor.push({ genre: 'tunnel', x: t.x, y: t.y, cap: t.cap, rayon: 100, variante: 0 })
  gare: for (const { el, i } of droites) {
    const m = avancerPartiel(poses[i]!, el, cat, 0.5)
    for (const cote of [1, -1]) {
      const cap = (m.cap * Math.PI) / 180
      const recul = couloir + 62
      const x = m.x - Math.sin(cap) * cote * recul
      const y = m.y + Math.cos(cap) * cote * recul
      if (loinDeLaVoie(x, y, 62) && horsDesRoutes(x, y, 62) && loinDesAutres(x, y, 62)) {
        // La gare regarde la voie : son quai est du côté des rails.
        decor.push({ genre: 'gare', x, y, cap: m.cap + (cote === 1 ? 180 : 0), rayon: 62, variante: 0 })
        break gare
      }
    }
  }

  const alea = creerAlea(20261226)
  const bord = 230
  const tirer = (genre: GenreDecor, nombre: number, rayon: number, essais: number) => {
    let faits = 0
    for (let essai = 0; essai < essais && faits < nombre; essai++) {
      const x = e.minX - bord + alea() * (e.largeur + 2 * bord)
      const y = e.minY - bord + alea() * (e.profondeur + 2 * bord)
      const variante = Math.floor(alea() * 1000)
      const cap = Math.floor(alea() * 8) * 45
      if (!loinDeLaVoie(x, y, rayon) || !horsDesRoutes(x, y, rayon) || !loinDesAutres(x, y, rayon)) continue
      decor.push({ genre, x, y, cap, rayon, variante })
      faits++
    }
  }
  // Pas de droite libre pour la gare : elle se pose où il reste de la place.
  if (!decor.some((d) => d.genre === 'gare')) tirer('gare', 1, 62, 200)
  for (const [genre, nombre, rayon] of VOULUS) tirer(genre, nombre, rayon, 120)
  return decor
}
