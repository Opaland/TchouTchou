/** Les modèles de locomotive que l'enfant peut choisir. Données pures. */

export type ModeleLoco = 'electrique' | 'vapeur' | 'diesel' | 'grandeVitesse' | 'tramtrain' | 'regional' | 'marchandises' | 'autorail'

export interface Locomotive {
  id: ModeleLoco
  /** Nom court, lisible par un lecteur débutant : c'est lui qu'on lit sous le dessin. */
  nom: string
  /** Nom entier, dit par le lecteur d'écran. Il contient toujours le nom court. */
  designation: string
  /** Nom de son avertisseur, pour le bouton. */
  avertisseur: string
  /** Vitesse la plus grande du vrai train, en km/h : pour le compteur du poste de conduite. */
  vitesseMax: number
  /** Nombre de véhicules derrière celui de tête. */
  voitures: number
  /**
   * La rame ne se défait pas : elle garde ses véhicules à elle, quoi que la famille ait compté dans
   * sa caisse. Les autres tirent autant de véhicules qu'on en a compté.
   */
  indivisible: boolean
  caisse: string
  toit: string
  /** Couleurs des wagons qui la suivent. */
  wagons: [string, string]
  fumee: boolean
}

type Fiche = Omit<Locomotive, 'designation' | 'voitures' | 'indivisible'> & Partial<Pick<Locomotive, 'designation' | 'voitures' | 'indivisible'>>

/**
 * Aucune de ces teintes ne reprend une couleur de la légende des hauteurs
 * (bois, orange, rouge, bleu des piliers) : sur la voie, le rouge veut dire
 * « tout en haut » et rien d'autre.
 *
 * Les quatre derniers sont des jouets en bois « inspirés de » vrais trains :
 * une silhouette et des couleurs voisines, jamais un logo, un nom de marque ou
 * une livrée recopiée. Leurs vitesses sont celles des trains qui les inspirent
 * (tram-train de la ligne Lyon Saint-Paul – Brignais : 100 km/h) ; celles des
 * quatre premiers sont des ordres de grandeur choisis.
 */
const FICHES: Fiche[] = [
  { id: 'electrique', nom: 'À piles', avertisseur: 'Klaxon', vitesseMax: 80, caisse: '#12a5a0', toit: '#ffffff', wagons: ['#e86aa6', '#f4dc3a'], fumee: false },
  { id: 'vapeur', nom: 'Vapeur', avertisseur: 'Sifflet', vitesseMax: 120, caisse: '#1f5f4a', toit: '#22302a', wagons: ['#8a5a2b', '#5a7d3a'], fumee: true },
  { id: 'diesel', nom: 'Diesel', avertisseur: 'Corne', vitesseMax: 140, caisse: '#f4dc3a', toit: '#2b3a55', wagons: ['#2b3a55', '#6f8f3a'], fumee: false },
  // Un nom de famille de trains, pas une marque : ni sigle ni nom commercial d'un exploitant.
  { id: 'grandeVitesse', nom: 'Train à grande vitesse', designation: 'Train à grande vitesse', avertisseur: 'Deux tons', vitesseMax: 320, indivisible: true, caisse: '#f4f6f8', toit: '#7b3fa6', wagons: ['#f4f6f8', '#f4f6f8'], fumee: false },
  // Gris clair, bandeau bleu nuit, face avant sombre : palette sobre, à confirmer sur photos.
  { id: 'tramtrain', nom: 'Tram-train', designation: 'Tram-train de l’Ouest lyonnais', avertisseur: 'Cloche', vitesseMax: 100, voitures: 3, indivisible: true, caisse: '#a6b3d2', toit: '#1b2a5c', wagons: ['#a6b3d2', '#a6b3d2'], fumee: false },
  { id: 'regional', nom: 'À étage', designation: 'Train régional à étage', avertisseur: 'Trompe', vitesseMax: 160, caisse: '#7a4fc0', toit: '#dfe3ea', wagons: ['#7a4fc0', '#7a4fc0'], fumee: false },
  { id: 'marchandises', nom: 'Marchandises', designation: 'Locomotive de marchandises', avertisseur: 'Corne', vitesseMax: 140, caisse: '#6cc04a', toit: '#8a9199', wagons: ['#8a9199', '#3d4652'], fumee: false },
  { id: 'autorail', nom: 'Autorail', designation: 'Petit autorail bleu', avertisseur: 'Tut-tut', vitesseMax: 140, voitures: 0, indivisible: true, caisse: '#3fb0f0', toit: '#f4f6f8', wagons: ['#3fb0f0', '#3fb0f0'], fumee: false },
]

export const LOCOMOTIVES: Locomotive[] = FICHES.map((f) => ({ ...f, designation: f.designation ?? `Locomotive ${f.nom.toLowerCase()}`, voitures: f.voitures ?? 2, indivisible: f.indivisible ?? false }))

export const MODELE_DEFAUT: ModeleLoco = 'electrique'

/** Les noms d'avant, encore écrits sur des appareils : le « rapide » est devenu le train à grande vitesse. */
const ANCIENS: Record<string, ModeleLoco> = { rapide: 'grandeVitesse' }

export function locomotive(id: string | null | undefined): Locomotive {
  const cherche = (id && Object.hasOwn(ANCIENS, id) ? ANCIENS[id] : id) ?? null
  return LOCOMOTIVES.find((l) => l.id === cherche) ?? LOCOMOTIVES[0]!
}
