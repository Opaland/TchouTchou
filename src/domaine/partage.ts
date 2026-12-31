import { enBiais, type Circuit, type Element } from './circuit'

/** Une lettre par pièce de voie : c'est l'écriture des liens partagés et des circuits déjà montrés. */
export const LETTRES: Record<string, Element> = {
  G: { piece: 'courbe-grande', sens: 1 },
  D: { piece: 'courbe-grande', sens: -1 },
  g: { piece: 'courbe-petite', sens: 1 },
  d: { piece: 'courbe-petite', sens: -1 },
  L: { piece: 'droite-longue' },
  C: { piece: 'droite-courte' },
  M: { piece: 'rampe', sens: 1 },
  N: { piece: 'rampe', sens: -1 },
  U: { piece: 'droite-108' },
  T: { piece: 'droite-72' },
  e: { piece: 'droite-54-trous' },
  E: { piece: 'droite-54-tenons' },
  Y: { piece: 'aiguillage-gauche' },
  y: { piece: 'aiguillage-droit' },
  P: { piece: 'passage-a-niveau' },
  K: { piece: 'clochette-brio' },
  A: { piece: 'pont-arcs' },
  O: { piece: 'grand-pont' },
  V: { piece: 'droite-240' },
  F: { piece: 'aiguillage-y' },
  H: { piece: 'aiguillage-y-boutons' },
  Q: { piece: 'plaque-tournante' },
  // Les Y d'un croisement, pris en biais : vers la gauche, puis vers la droite.
  X: { piece: 'aiguillage-y', sens: 1 },
  x: { piece: 'aiguillage-y', sens: -1 },
  W: { piece: 'aiguillage-y-boutons', sens: 1 },
  w: { piece: 'aiguillage-y-boutons', sens: -1 },
}

export function lettre(e: Element): string {
  const trouve = Object.entries(LETTRES).find(([, m]) => m.piece === e.piece && (m.sens ?? 1) === (e.sens ?? 1) && enBiais(m) === enBiais(e))
  return trouve?.[0] ?? '?'
}

/** Le circuit en une ligne de lettres, une par pièce. */
export function encoder(c: Circuit): string {
  return c.elements.map(lettre).join('')
}

/** Le plus de pièces qu'un circuit porte, partout où il se lit : de quoi employer une caisse de 500 rails, avec de la marge. */
export const MAX_PIECES = 600

/** Un texte borné à `max` caractères entiers : jamais un émoji coupé en deux. Les espaces restent, pour la saisie en cours. */
export function couperNom(nom: string, max: number): string {
  return Array.from(nom.replace(/\p{Surrogate}/gu, '')).slice(0, max).join('')
}

/** Ce qui ne se voit pas et dérange : un sens d'écriture forcé retourne la suite de la page, un espace de largeur nulle fait deux noms pareils, U+FFFE et U+FFFF rendent un SVG illisible. */
const INVISIBLES = /[\u00ad\u061c\u180e\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff\ufffe\uffff\p{Surrogate}]/gu
/** De quoi voir quelque chose : ni un espace, ni un liant d'émoji, ni un accent seul, ni une lettre blanche. */
const VISIBLE = /[^\s\p{Cc}\p{Cf}\p{M}\u115f\u1160\u2800\u3164\uffa0]/u

/** Un nom sur une ligne, sans caractère invisible ni espace autour, borné à 60 caractères entiers (ou à `max`). Vide si rien ne s'en voit. */
export function nomPropre(nom: string, max = 60): string {
  const propre = couperNom(nom.replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').replace(INVISIBLES, '').trim(), max)
  return VISIBLE.test(propre) ? propre : ''
}

/** Fragment d'adresse qui rouvre le circuit sur un autre appareil. */
export function versFragment(c: Circuit): string {
  return `#circuit=${encoder(c)}&nom=${encodeURIComponent(nomPropre(c.nom))}`
}

/** Les pièces d'une ligne de lettres ; `null` si elle est vide, trop longue ou porte une lettre inconnue. */
export function decoder(code: string): Element[] | null {
  if (!code || code.length > MAX_PIECES) return null
  const elements: Element[] = []
  for (const l of code) {
    const e = LETTRES[l]
    if (!e) return null
    elements.push({ ...e })
  }
  return elements
}

/** Lit un fragment d'adresse ; `null` s'il ne décrit pas un circuit. */
export function depuisFragment(fragment: string): Circuit | null {
  const params = new URLSearchParams(fragment.replace(/^#/, ''))
  const code = params.get('circuit')
  const elements = code ? decoder(code) : null
  if (!code || !elements) return null
  const nom = nomPropre(params.get('nom') ?? '') || 'Circuit partagé'
  return { id: `partage-${code}`, nom, elements }
}
