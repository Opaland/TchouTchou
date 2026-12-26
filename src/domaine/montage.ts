import { tracer, type Catalogue, type Circuit } from './circuit'

/** Phrase courte qui dit à un enfant quelle pièce poser et comment. */
export function consigne(c: Circuit, cat: Catalogue, etape: number): string {
  const e = c.elements[etape]
  if (!e) return ''
  const p = cat.get(e.piece)
  const z = tracer(c, cat).poses[etape]?.z ?? 0
  const nom = p?.nom ?? e.piece
  if (p?.genre === 'courbe') return `${nom} : le train tourne à ${e.sens === -1 ? 'droite' : 'gauche'}.`
  if (p?.genre === 'rampe') {
    return e.sens === -1 ? `${nom} : elle descend. Un pilier sous le haut.` : `${nom} : elle monte vers le pont.`
  }
  // Un aiguillage est pris tout droit : on ne dit pas « à gauche : tout droit », on dit où reste sa branche.
  if (p?.habit === 'aiguillage-gauche' || p?.habit === 'aiguillage-droit') {
    return `Aiguillage : le train passe tout droit. La branche reste libre, du côté ${p.habit === 'aiguillage-gauche' ? 'gauche' : 'droit'}.`
  }
  if (z > 1) return `${nom} : en haut, sur un pilier.`
  return `${nom} : tout droit.`
}
