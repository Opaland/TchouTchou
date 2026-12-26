import { tracer, type Catalogue, type Circuit } from './circuit'

/** Phrase courte qui dit à un enfant quelle pièce poser et comment. */
export function consigne(c: Circuit, cat: Catalogue, etape: number): string {
  const e = c.elements[etape]
  if (!e) return ''
  const p = cat.get(e.piece)
  const z = tracer(c, cat).poses[etape]?.z ?? 0
  const nom = p?.nom ?? e.piece
  if (p?.genre === 'courbe') return `${nom} : elle tourne à ${e.sens === -1 ? 'droite' : 'gauche'}.`
  if (p?.genre === 'rampe') {
    return e.sens === -1 ? `${nom} : elle redescend. Glissez un pilier dessous, en haut.` : `${nom} : elle monte vers le pont.`
  }
  if (z > 1) return `${nom} : sur le pont, posée sur un pilier.`
  return `${nom} : tout droit.`
}
