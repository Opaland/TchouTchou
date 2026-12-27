import { tracer, type Catalogue, type Circuit } from './circuit'
import type { Inventaire } from './pieces'
import { appuisPoses, type Appui } from './validation'

/** L'appui à mettre en place avant de poser cette pièce : son bout, en l'air, s'y posera. */
export function appuiAPoser(c: Circuit, cat: Catalogue, etape: number, inv: Inventaire = {}): Appui | undefined {
  return appuisPoses(c, cat, inv).find((s) => s.rang === etape + 1)
}

/**
 * Phrase courte qui dit à un enfant quelle pièce poser et comment. L'appui du pont se dit avec la pièce
 * qui va s'y poser, pas avec la suivante : il doit être là avant elle.
 */
export function consigne(c: Circuit, cat: Catalogue, etape: number, inv: Inventaire = {}): string {
  const e = c.elements[etape]
  if (!e) return ''
  const p = cat.get(e.piece)
  const depart = tracer(c, cat).poses[etape]
  const z = depart?.z ?? 0
  const appui = appuiAPoser(c, cat, etape, inv)
  const dessous = !appui ? '' : appui.par === 'pilier' ? 'un pilier' : appui.genre === 'tunnel' ? 'le tunnel, à cheval sur la voie' : 'le tunnel'
  const nom = p?.nom ?? e.piece
  if (p?.genre === 'courbe') return `${nom} : le train tourne à ${e.sens === -1 ? 'droite' : 'gauche'}.`
  if (p?.genre === 'rampe') {
    return e.sens === -1 ? `${nom} : elle descend jusqu’au sol.` : `${nom} : elle monte.${dessous && ` D’abord, sous le haut, ${dessous}.`}`
  }
  // Un aiguillage est pris tout droit : on ne dit pas « à gauche : tout droit », on dit où reste sa branche.
  if (p?.habit === 'aiguillage-gauche' || p?.habit === 'aiguillage-droit') {
    return `Aiguillage : le train passe tout droit. La branche reste libre, du côté ${p.habit === 'aiguillage-gauche' ? 'gauche' : 'droit'}.`
  }
  if (z > 1) return `${nom} : en haut.${dessous && ` D’abord, sous le bout, ${dessous}.`}`
  return `${nom} : tout droit.`
}
