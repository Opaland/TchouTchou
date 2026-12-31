/** Catalogue des pièces. Longueurs en millimètres, angles en degrés. */
import type { Materiel } from './materiel'

export type Genre = 'droite' | 'courbe' | 'rampe' | 'pilier' | 'special'

/**
 * Ce qu'une pièce traversée tout droit a de particulier : c'est une droite pour
 * le calcul, mais on la dessine autrement.
 */
export type Habit = 'passage' | 'clochette' | 'pont-arcs' | 'grand-pont' | 'y-un' | 'y-deux' | 'plaque' | 'aiguillage-gauche' | 'aiguillage-droit'

export interface TypePiece {
  id: string
  nom: string
  genre: Genre
  marque: 'ikea' | 'brio' | 'autre'
  /** Dessin particulier d'une pièce qui se traverse tout droit. */
  habit?: Habit
  /** Vrai si la longueur vient de `MESURES_A_CONFIRMER` : relevée sur photo, pas à la règle. */
  aConfirmer?: boolean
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

/** De combien la route du passage à niveau déborde de la pièce, de chaque côté de la voie. */
export const DEPASSEMENT_ROUTE = 16
/** Sous le petit pont à arcs passe une rivière : de combien elle s'éloigne du milieu de la voie, de chaque côté, en millimètres. */
export const DEMI_RIVIERE = 95

/**
 * Les cotes des rails Brio, valeurs de départ de l'application jusqu'au
 * 27/12/2026. Le rayon de 182 mm y était celui du bord intérieur, pas de l'axe.
 */
export const COTES_BRIO: Cotes = { ...COTES_DEFAUT, droiteLongue: 216, droiteCourte: 144, rayon: 182, rampe: 216 }

/**
 * Longueurs en millimètres des pièces de la maison. Le 27/12/2026, les droites,
 * les ponts, le passage à niveau et la clochette ont été relevés au mètre, lu
 * sur des photos : justes à quelques millimètres près. Le reste (aiguillages,
 * plaque tournante, tunnel, petit pont) vient des photos du 26/12, à ± 10 %.
 *
 * C'est le seul endroit où ces nombres sont écrits : le catalogue, la recherche
 * de circuits, les dessins et les tests les lisent ici.
 */
export const MESURES_A_CONFIRMER: Record<string, number> = {
  'droite-240': 240,
  'droite-108': 100,
  'droite-72': 50,
  'droite-54-trous': 50,
  'droite-54-tenons': 50,
  'aiguillage-gauche': 144,
  'aiguillage-droit': 144,
  'passage-a-niveau': 100,
  'clochette-brio': 50,
  'pont-arcs': 144,
  // Plus long qu'une droite longue.
  'grand-pont': 240,
  // Entre 145 et 150 mm d'un côté à l'autre.
  'plaque-tournante': 147,
  'aiguillage-y': 144,
  'aiguillage-y-boutons': 144,
  tunnel: 100,
}

/**
 * La forme des aiguillages en Y, déduite d'une photo et non mesurée : un trapèze
 * d'un rail de large à l'entrée, les deux voies droites s'écartant chacune de
 * `ecart` degrés, et `entraxe` millimètres entre les centres des deux sorties.
 * Seul, un Y décale la voie : les circuits posent donc les deux ensemble, bouts
 * larges l'un contre l'autre, et la boucle se referme quel que soit cet angle.
 */
export const AIGUILLAGE_Y_A_CONFIRMER = { ecart: 8, entraxe: 41, entree: 40, sortie: 80 }

/** La marge du relevé sur photo : une mesure peut être fausse d'un dixième. */
export const INCERTITUDE_PHOTO = 0.1

/** Une pièce dont la longueur est à confirmer. */
function relevee(id: string): { longueur: number; aConfirmer: true } {
  return { longueur: MESURES_A_CONFIRMER[id] ?? 0, aConfirmer: true }
}

export function catalogue(c: Cotes): TypePiece[] {
  return [
    { id: 'droite-longue', nom: 'Droite longue', genre: 'droite', marque: 'ikea', longueur: c.droiteLongue, voie: true },
    { id: 'droite-courte', nom: 'Droite courte', genre: 'droite', marque: 'ikea', longueur: c.droiteCourte, voie: true },
    // Plus longue qu'une droite longue : elle entre dans les circuits deux côtés à la fois (`grandes.ts`).
    { id: 'droite-240', nom: 'Très grande droite', genre: 'droite', marque: 'ikea', ...relevee('droite-240'), voie: true },
    { id: 'droite-108', nom: 'Petite droite', genre: 'droite', marque: 'autre', ...relevee('droite-108'), voie: true },
    { id: 'droite-72', nom: 'Très petite droite', genre: 'droite', marque: 'autre', ...relevee('droite-72'), voie: true },
    // Le moteur ne sait pas ce qu'est un tenon : ces deux-là ne servent qu'ensemble, l'une derrière l'autre.
    // À l'écran, un trou est un « creux » et un tenon un « bouton » : des mots de parent. Les identifiants ne changent pas.
    { id: 'droite-54-trous', nom: 'Mini-droite à deux creux', genre: 'droite', marque: 'autre', ...relevee('droite-54-trous'), voie: true },
    { id: 'droite-54-tenons', nom: 'Mini-droite à deux boutons', genre: 'droite', marque: 'autre', ...relevee('droite-54-tenons'), voie: true },
    { id: 'courbe-grande', nom: 'Grande courbe', genre: 'courbe', marque: 'ikea', rayon: c.rayon, angle: c.angleGrande, voie: true },
    { id: 'courbe-petite', nom: 'Petite courbe', genre: 'courbe', marque: 'ikea', rayon: c.rayon, angle: c.anglePetite, voie: true },
    { id: 'rampe', nom: 'Rampe de pont', genre: 'rampe', marque: 'ikea', longueur: c.rampe, hauteur: c.hauteurPont, voie: true },
    { id: 'pilier', nom: 'Pilier de pont', genre: 'pilier', marque: 'ikea', hauteur: c.hauteurPont, voie: false },
    // Pris tout droit, un aiguillage est une droite ; sa deuxième sortie n'est pas encore calculée.
    { id: 'aiguillage-gauche', nom: 'Aiguillage à gauche', genre: 'droite', marque: 'autre', habit: 'aiguillage-gauche', ...relevee('aiguillage-gauche'), voie: true },
    { id: 'aiguillage-droit', nom: 'Aiguillage à droite', genre: 'droite', marque: 'autre', habit: 'aiguillage-droit', ...relevee('aiguillage-droit'), voie: true },
    { id: 'passage-a-niveau', nom: 'Passage à niveau', genre: 'droite', marque: 'autre', habit: 'passage', ...relevee('passage-a-niveau'), voie: true },
    // L'identifiant date d'avant ce lot : les caisses gardées sur les appareils le portent.
    { id: 'clochette-brio', nom: 'Rail à clochette', genre: 'droite', marque: 'brio', habit: 'clochette', ...relevee('clochette-brio'), voie: true },
    { id: 'pont-arcs', nom: 'Petit pont à arcs', genre: 'droite', marque: 'autre', habit: 'pont-arcs', ...relevee('pont-arcs'), voie: true },
    // Une droite ; sa longueur ne vaut ni une longue ni une courte : elle entre comme la très grande droite.
    { id: 'grand-pont', nom: 'Grand pont à trois arcs', genre: 'droite', marque: 'autre', habit: 'grand-pont', ...relevee('grand-pont'), voie: true },
    // Les Y : deux voies droites en X, aucune sortie tout droit. Ils ne comptent droits qu'à deux (`equivalences.ts`).
    { id: 'aiguillage-y', nom: 'Y à un bouton', genre: 'droite', marque: 'ikea', habit: 'y-un', ...relevee('aiguillage-y'), voie: true },
    { id: 'aiguillage-y-boutons', nom: 'Y à deux boutons', genre: 'droite', marque: 'ikea', habit: 'y-deux', ...relevee('aiguillage-y-boutons'), voie: true },
    // Six raccords, trois boutons face à trois creux, et deux côtés opposés nus : la boucle la traverse tout droit, les autres restent libres.
    { id: 'plaque-tournante', nom: 'Plaque tournante', genre: 'droite', marque: 'autre', habit: 'plaque', ...relevee('plaque-tournante'), voie: true },
    { id: 'tunnel', nom: 'Tunnel', genre: 'special', marque: 'ikea', ...relevee('tunnel'), voie: false },
    { id: 'gare', nom: 'Gare ou maison', genre: 'special', marque: 'ikea', voie: false },
    { id: 'arbre', nom: 'Arbre', genre: 'special', marque: 'ikea', voie: false },
  ]
}

/**
 * La longueur d'une pièce telle qu'on l'écrit dans « Mes rails », au centimètre : une
 * seule règle d'arrondi pour toutes. Relevée sur photo, elle est dite « environ » ;
 * une pièce sans longueur utile (courbe, rampe, décor) n'en affiche pas.
 */
export function longueurAffichee(p: TypePiece): string | null {
  if (!p.longueur || !(p.aConfirmer || p.genre === 'droite')) return null
  // Une plaque ronde n'a pas de longueur, et un tunnel n'est pas un rail : on dit ce qui est mesuré (issue 355).
  return `${p.aConfirmer ? 'environ ' : ''}${Math.round(p.longueur / 10)} cm${p.habit === 'plaque' ? ' de large' : p.id === 'tunnel' ? ' de long' : ''}`
}

/** Les rayons de « Mes rails » : la liste se lit par sortes de pièces, rampe et pilier avec les ponts. */
export const RANGEMENT: Array<{ nom: string; pieces: string[] }> = [
  { nom: 'Droites', pieces: ['droite-240', 'droite-longue', 'droite-courte', 'droite-108', 'droite-72', 'droite-54-trous', 'droite-54-tenons'] },
  { nom: 'Courbes', pieces: ['courbe-grande', 'courbe-petite'] },
  { nom: 'Ponts et tunnel', pieces: ['rampe', 'pilier', 'pont-arcs', 'grand-pont', 'tunnel'] },
  { nom: 'Pièces spéciales', pieces: ['aiguillage-gauche', 'aiguillage-droit', 'aiguillage-y', 'aiguillage-y-boutons', 'passage-a-niveau', 'clochette-brio', 'plaque-tournante'] },
  { nom: 'Décor', pieces: ['gare', 'arbre'] },
]

/** Des pièces et leurs nombres, dans l'ordre de « Mes rails » : on les cherche dans la caisse comme on les y a comptées. */
export function dansLOrdre(inv: Inventaire): Array<[id: string, quantite: number]> {
  const ordre = RANGEMENT.flatMap((r) => r.pieces)
  const place = (id: string) => (ordre.includes(id) ? ordre.indexOf(id) : ordre.length)
  return Object.entries(inv).sort(([a], [b]) => place(a) - place(b))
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
  vehicules?: Partial<Materiel>
}

/**
 * Ce que montrent les boîtes Ikea, compté sur les photos officielles
 * et croisé avec des relevés de tiers (docs/COFFRETS.md). Seules les pièces que
 * l'application connaît sont comptées ; le reste (maisons, panneaux) attend son lot.
 */
export const COFFRETS: Coffret[] = [
  {
    id: 'lillabo-20',
    nom: 'Lillabo 20 pièces (train de base)',
    contenu: { 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, tunnel: 1 },
    vehicules: { locomotive: 1, wagon: 2 },
  },
  {
    id: 'lillabo-45',
    nom: 'Lillabo 45 pièces (circuit, gare et arbres)',
    contenu: { 'courbe-grande': 12, 'droite-longue': 4, rampe: 2, tunnel: 1, gare: 1, arbre: 6 },
    vehicules: { locomotive: 1, wagon: 2 },
  },
  {
    id: 'lillabo-50',
    nom: 'Lillabo 50 pièces (rails seuls)',
    contenu: {
      'droite-240': 5, 'droite-longue': 5, 'droite-courte': 5, 'droite-108': 5,
      'droite-72': 2, 'droite-54-trous': 2, 'droite-54-tenons': 2,
      'courbe-grande': 10, 'courbe-petite': 10, 'aiguillage-y': 2, 'aiguillage-y-boutons': 2,
    },
  },
  {
    id: 'lillabo-10',
    nom: 'Lillabo lot de 10 rails',
    contenu: { 'courbe-grande': 4, 'droite-longue': 2, 'droite-courte': 2, 'aiguillage-y': 1, 'aiguillage-y-boutons': 1 },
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
