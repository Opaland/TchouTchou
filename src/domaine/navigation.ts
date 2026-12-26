import type { Circuit } from './circuit'
import { decoder, encoder, nomPropre } from './partage'

export const ONGLETS = ['rails', 'idees', 'favoris', 'reglages'] as const
export type Onglet = (typeof ONGLETS)[number]

/** Ce qui est à l'écran : un onglet, et par-dessus un circuit ouvert, son guide de montage, ou l'atelier. */
export interface Ecran {
  onglet: Onglet
  ouvert: Circuit | null
  atelier: boolean
  montage: boolean
}

/** Nombre d'écrans ouverts par-dessus les onglets : autant d'appuis sur « retour » pour y revenir. */
export function profondeur(e: Ecran): number {
  // L'atelier ouvert depuis la fiche d'un circuit (« Modifier ce circuit ») est posé sur elle.
  if (e.atelier) return e.ouvert ? 2 : 1
  if (!e.ouvert) return 0
  return e.montage ? 2 : 1
}

export function memeEcran(a: Ecran, b: Ecran): boolean {
  if (a.onglet !== b.onglet || a.atelier !== b.atelier) return false
  if ((a.montage && a.ouvert !== null) !== (b.montage && b.ouvert !== null)) return false
  if (a.ouvert === null || b.ouvert === null) return a.ouvert === b.ouvert
  return a.ouvert.id === b.ouvert.id && a.ouvert.nom === b.ouvert.nom && encoder(a.ouvert) === encoder(b.ouvert)
}

/** Une entrée de l'historique du navigateur : l'écran qu'elle montre, et combien d'entrées l'application a empilées sous elle. */
export interface Entree {
  ecran: Ecran
  pile: number
}

export type Geste = { type: 'rien' } | { type: 'empiler' } | { type: 'remplacer' } | { type: 'reculer'; pas: number }

/**
 * Ce qu'il faut faire de l'historique pour qu'il suive l'écran. Ouvrir empile, pour que le bouton
 * retour du téléphone referme ; refermer recule, pour ne pas laisser d'entrée morte ; le reste remplace.
 */
export function geste(entree: Entree | null, ecran: Ecran): Geste {
  if (!entree) return { type: 'remplacer' }
  if (memeEcran(entree.ecran, ecran)) return { type: 'rien' }
  const ecart = profondeur(ecran) - profondeur(entree.ecran)
  if (ecart > 0) return { type: 'empiler' }
  const pas = Math.min(-ecart, entree.pile)
  return pas > 0 ? { type: 'reculer', pas } : { type: 'remplacer' }
}

const CLE = 'tchoutchou'

/** L'écran tel qu'il s'écrit dans l'historique : le circuit y tient en une ligne de lettres. */
export function pourHistoire(e: Ecran, pile: number): Record<string, unknown> {
  return {
    [CLE]: {
      onglet: e.onglet,
      atelier: e.atelier,
      montage: e.montage,
      pile,
      ouvert: e.ouvert ? { id: e.ouvert.id, nom: e.ouvert.nom, code: encoder(e.ouvert) } : null,
    },
  }
}

/** Relit une entrée de l'historique ; `null` si elle ne vient pas de l'application. */
export function ecranLu(etat: unknown): Entree | null {
  const o = (typeof etat === 'object' && etat !== null ? (etat as Record<string, unknown>)[CLE] : null) as Record<string, unknown> | null | undefined
  if (typeof o !== 'object' || o === null) return null
  const onglet = ONGLETS.find((x) => x === o.onglet)
  const pile = o.pile
  if (!onglet || typeof pile !== 'number' || !Number.isInteger(pile) || pile < 0 || pile > 50) return null
  let ouvert: Circuit | null = null
  const c = o.ouvert as Record<string, unknown> | null
  if (typeof c === 'object' && c !== null && typeof c.id === 'string' && typeof c.nom === 'string' && typeof c.code === 'string') {
    const elements = decoder(c.code)
    if (elements) ouvert = { id: c.id.slice(0, 500), nom: nomPropre(c.nom) || 'Circuit', elements }
  }
  return { ecran: { onglet, ouvert, atelier: o.atelier === true, montage: o.montage === true && ouvert !== null }, pile }
}
