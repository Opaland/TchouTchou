/** Les modèles de locomotive que l'enfant peut choisir. Données pures. */

export type ModeleLoco = 'electrique' | 'vapeur' | 'diesel' | 'rapide'

export interface Locomotive {
  id: ModeleLoco
  /** Nom court, lisible par un lecteur débutant. */
  nom: string
  /** Nom de son avertisseur, pour le bouton. */
  avertisseur: string
  caisse: string
  toit: string
  /** Couleurs des wagons qui la suivent. */
  wagons: [string, string]
  fumee: boolean
}

/**
 * Aucune de ces teintes ne reprend une couleur de la légende des hauteurs
 * (bois, orange, rouge, bleu des piliers) : sur la voie, le rouge veut dire
 * « tout en haut » et rien d'autre.
 */
export const LOCOMOTIVES: Locomotive[] = [
  { id: 'electrique', nom: 'À piles', avertisseur: 'Klaxon', caisse: '#12a5a0', toit: '#ffffff', wagons: ['#e86aa6', '#f4dc3a'], fumee: false },
  { id: 'vapeur', nom: 'Vapeur', avertisseur: 'Sifflet', caisse: '#1f5f4a', toit: '#22302a', wagons: ['#8a5a2b', '#5a7d3a'], fumee: true },
  { id: 'diesel', nom: 'Diesel', avertisseur: 'Corne', caisse: '#f4dc3a', toit: '#2b3a55', wagons: ['#2b3a55', '#6f8f3a'], fumee: false },
  { id: 'rapide', nom: 'Rapide', avertisseur: 'Deux tons', caisse: '#f4f6f8', toit: '#7b3fa6', wagons: ['#f4f6f8', '#f4f6f8'], fumee: false },
]

export const MODELE_DEFAUT: ModeleLoco = 'electrique'

export function locomotive(id: string | null | undefined): Locomotive {
  return LOCOMOTIVES.find((l) => l.id === id) ?? LOCOMOTIVES[0]!
}
