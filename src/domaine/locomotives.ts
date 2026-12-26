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

export const LOCOMOTIVES: Locomotive[] = [
  { id: 'electrique', nom: 'À piles', avertisseur: 'Klaxon', caisse: '#d63a2f', toit: '#ffffff', wagons: ['#2a5fb0', '#f2b632'], fumee: false },
  { id: 'vapeur', nom: 'Vapeur', avertisseur: 'Sifflet', caisse: '#1f5f4a', toit: '#d63a2f', wagons: ['#8a5a2b', '#d63a2f'], fumee: true },
  { id: 'diesel', nom: 'Diesel', avertisseur: 'Corne', caisse: '#f2932b', toit: '#2b3a55', wagons: ['#2b3a55', '#6f8f3a'], fumee: false },
  { id: 'rapide', nom: 'Rapide', avertisseur: 'Deux tons', caisse: '#f4f6f8', toit: '#2a5fb0', wagons: ['#f4f6f8', '#f4f6f8'], fumee: false },
]

export const MODELE_DEFAUT: ModeleLoco = 'electrique'

export function locomotive(id: string | null | undefined): Locomotive {
  return LOCOMOTIVES.find((l) => l.id === id) ?? LOCOMOTIVES[0]!
}
