import type { Circuit, Element } from './circuit'

const LETTRES: Record<string, Element> = {
  G: { piece: 'courbe-grande', sens: 1 },
  D: { piece: 'courbe-grande', sens: -1 },
  g: { piece: 'courbe-petite', sens: 1 },
  d: { piece: 'courbe-petite', sens: -1 },
  L: { piece: 'droite-longue' },
  C: { piece: 'droite-courte' },
  M: { piece: 'rampe', sens: 1 },
  N: { piece: 'rampe', sens: -1 },
}

export function lettre(e: Element): string {
  const trouve = Object.entries(LETTRES).find(([, m]) => m.piece === e.piece && (m.sens ?? 1) === (e.sens ?? 1))
  return trouve?.[0] ?? '?'
}

/** Le circuit en une ligne de lettres, une par pièce. */
export function encoder(c: Circuit): string {
  return c.elements.map(lettre).join('')
}

const MAX_PIECES = 400

/** Fragment d'adresse qui rouvre le circuit sur un autre appareil. */
export function versFragment(c: Circuit): string {
  return `#circuit=${encoder(c)}&nom=${encodeURIComponent(c.nom)}`
}

/** Lit un fragment d'adresse ; `null` s'il ne décrit pas un circuit. */
export function depuisFragment(fragment: string): Circuit | null {
  const params = new URLSearchParams(fragment.replace(/^#/, ''))
  const code = params.get('circuit')
  if (!code || code.length > MAX_PIECES) return null
  const elements: Element[] = []
  for (const l of code) {
    const e = LETTRES[l]
    if (!e) return null
    elements.push({ ...e })
  }
  const nom = (params.get('nom') ?? '').trim().slice(0, 60) || 'Circuit partagé'
  return { id: `partage-${code}`, nom, elements }
}
