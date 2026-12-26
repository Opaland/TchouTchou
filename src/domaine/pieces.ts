/** Catalogue des pièces. Longueurs en millimètres, angles en degrés. */

export type Genre = 'droite' | 'courbe' | 'rampe' | 'pilier' | 'special'

export interface TypePiece {
  id: string
  nom: string
  genre: Genre
  marque: 'ikea' | 'brio'
  /** Longueur au sol (droites et rampes). */
  longueur?: number
  /** Rayon de l'axe de la voie (courbes). */
  rayon?: number
  /** Angle parcouru (courbes). */
  angle?: number
  /** Dénivelé (rampes) ou hauteur (piliers). */
  hauteur?: number
  /** Vrai si la pièce entre dans le calcul des circuits. */
  voie: boolean
}

export type Inventaire = Record<string, number>

export interface Cotes {
  droiteLongue: number
  droiteCourte: number
  rayon: number
  angleGrande: number
  anglePetite: number
  rampe: number
  hauteurPont: number
  largeur: number
}

/**
 * Cotes de départ : celles des rails Lillabo, d'après docs/COFFRETS.md. Ikea
 * ne les publie pas ; le calibrage les corrige à la règle.
 */
export const COTES_DEFAUT: Cotes = {
  droiteLongue: 205,
  droiteCourte: 146,
  rayon: 205,
  angleGrande: 45,
  anglePetite: 22.5,
  rampe: 205,
  hauteurPont: 64,
  largeur: 40,
}

/**
 * Les cotes des rails Brio, valeurs de départ de l'application jusqu'au
 * 27/12/2026. Le rayon de 182 mm y était celui du bord intérieur, pas de l'axe.
 */
export const COTES_BRIO: Cotes = { ...COTES_DEFAUT, droiteLongue: 216, droiteCourte: 144, rayon: 182, rampe: 216 }

export function catalogue(c: Cotes): TypePiece[] {
  return [
    { id: 'droite-longue', nom: 'Droite longue', genre: 'droite', marque: 'ikea', longueur: c.droiteLongue, voie: true },
    { id: 'droite-courte', nom: 'Droite courte', genre: 'droite', marque: 'ikea', longueur: c.droiteCourte, voie: true },
    { id: 'courbe-grande', nom: 'Grande courbe', genre: 'courbe', marque: 'ikea', rayon: c.rayon, angle: c.angleGrande, voie: true },
    { id: 'courbe-petite', nom: 'Petite courbe', genre: 'courbe', marque: 'ikea', rayon: c.rayon, angle: c.anglePetite, voie: true },
    { id: 'rampe', nom: 'Rampe de pont', genre: 'rampe', marque: 'ikea', longueur: c.rampe, hauteur: c.hauteurPont, voie: true },
    { id: 'pilier', nom: 'Pilier de pont', genre: 'pilier', marque: 'ikea', hauteur: c.hauteurPont, voie: false },
    { id: 'tunnel', nom: 'Tunnel', genre: 'special', marque: 'ikea', voie: false },
    { id: 'gare', nom: 'Gare ou maison', genre: 'special', marque: 'ikea', voie: false },
    { id: 'arbre', nom: 'Arbre', genre: 'special', marque: 'ikea', voie: false },
    { id: 'clochette-brio', nom: 'Clochette Brio', genre: 'special', marque: 'brio', voie: false },
  ]
}

export function indexer(pieces: TypePiece[]): Map<string, TypePiece> {
  return new Map(pieces.map((p) => [p.id, p]))
}

export interface Coffret {
  id: string
  nom: string
  /** Composition indicative : Ikea ne la détaille pas, on l'ajuste à la main. */
  contenu: Inventaire
}

/**
 * Ce que montrent les boîtes Ikea, compté sur les photos officielles
 * (docs/COFFRETS.md). Seuls les rails que l'application sait poser sont
 * comptés ; le reste (aiguillages, mini-droites) attend son lot.
 */
export const COFFRETS: Coffret[] = [
  {
    id: 'lillabo-20',
    nom: 'Lillabo 20 pièces (train de base)',
    contenu: { 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, tunnel: 1 },
  },
  {
    id: 'lillabo-45',
    nom: 'Lillabo 45 pièces (circuit, gare et arbres)',
    contenu: { 'courbe-grande': 12, 'droite-longue': 4, rampe: 2, tunnel: 1, gare: 1, arbre: 6 },
  },
  {
    id: 'lillabo-50',
    nom: 'Lillabo 50 pièces (rails seuls)',
    contenu: { 'courbe-grande': 10, 'courbe-petite': 10, 'droite-longue': 5, 'droite-courte': 5 },
  },
  {
    id: 'lillabo-10',
    nom: 'Lillabo lot de 10 rails',
    contenu: { 'courbe-grande': 4, 'droite-longue': 2, 'droite-courte': 2 },
  },
  {
    id: 'lillabo-pont',
    nom: 'Lillabo pont (5 pièces)',
    contenu: { rampe: 2, 'droite-longue': 1, pilier: 2 },
  },
]

/**
 * Le coffret que l'on suppose tant que la caisse est vide : assez de rails pour des circuits variés,
 * avec un pont. Les idées montrées avec lui le disent, et s'effacent dès que la vraie caisse est saisie.
 */
export const COFFRET_ESSAI: Coffret = COFFRETS[1]!

export function inventaireDepuisCoffrets(quantites: Record<string, number>): Inventaire {
  const inv: Inventaire = {}
  for (const coffret of COFFRETS) {
    const n = Math.max(0, Math.floor(quantites[coffret.id] ?? 0))
    for (const [id, q] of Object.entries(coffret.contenu)) {
      if (n > 0) inv[id] = (inv[id] ?? 0) + q * n
    }
  }
  return inv
}

export function additionner(a: Inventaire, b: Inventaire): Inventaire {
  const r: Inventaire = { ...a }
  for (const [id, q] of Object.entries(b)) r[id] = (r[id] ?? 0) + q
  return r
}

export function totalVoie(inv: Inventaire, cat: Map<string, TypePiece>): number {
  let n = 0
  for (const [id, q] of Object.entries(inv)) if (cat.get(id)?.voie) n += q
  return n
}
