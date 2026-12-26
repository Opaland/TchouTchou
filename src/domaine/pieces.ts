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
 * Cotes de départ. Ikea ne publie pas celles des rails Lillabo : ce sont les
 * valeurs usuelles des rails en bois, à corriger par le calibrage.
 */
export const COTES_DEFAUT: Cotes = {
  droiteLongue: 216,
  droiteCourte: 144,
  rayon: 182,
  angleGrande: 45,
  anglePetite: 22.5,
  rampe: 216,
  hauteurPont: 64,
  largeur: 40,
}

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
  /**
   * Le train du coffret, s'il en a un. Trois véhicules d'après des décomptes de
   * tiers ; leur répartition (une locomotive, deux wagons) reste à vérifier sur la boîte.
   */
  vehicules?: { locomotive?: number; wagon?: number; voiture?: number }
}

export const COFFRETS: Coffret[] = [
  {
    id: 'lillabo-20',
    nom: 'Lillabo 20 pièces (train de base)',
    contenu: { 'courbe-grande': 8, 'droite-longue': 2, 'droite-courte': 2, rampe: 2, pilier: 2 },
    vehicules: { locomotive: 1, wagon: 2 },
  },
  {
    id: 'lillabo-45',
    nom: 'Lillabo 45 pièces (train et rails)',
    contenu: { 'courbe-grande': 12, 'courbe-petite': 4, 'droite-longue': 6, 'droite-courte': 4, rampe: 2, pilier: 2, tunnel: 1, gare: 1, arbre: 4 },
    vehicules: { locomotive: 1, wagon: 2 },
  },
  {
    id: 'lillabo-50',
    nom: 'Lillabo 50 pièces (rails)',
    contenu: { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 2, pilier: 2 },
  },
]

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
