import { tracer, type Catalogue, type Circuit, type Element } from './circuit'
import type { Inventaire } from './pieces'
import { appuisPoses, type Appui } from './validation'
import { decoder, encoder, LETTRES, MAX_PIECES } from './partage'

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
  // Court : la consigne tient en trois lignes sur un téléphone. Où le mettre au juste, le plan le montre.
  const dessous = !appui ? '' : appui.par === 'pilier' ? 'un pilier' : 'le tunnel'
  const nom = p?.nom ?? e.piece
  if (p?.genre === 'courbe') return `${nom} : le train tourne à ${e.sens === -1 ? 'droite' : 'gauche'}.`
  if (p?.genre === 'rampe') {
    return e.sens === -1 ? `${nom} : elle descend jusqu’au sol.` : `${nom} : elle monte.${dessous && ` D’abord, ${dessous} dessous.`}`
  }
  // Un aiguillage est pris tout droit : on ne dit pas « à gauche : tout droit », on dit où reste sa branche.
  if (p?.habit === 'aiguillage-gauche' || p?.habit === 'aiguillage-droit') {
    return `Aiguillage : le train passe tout droit. La branche reste libre, du côté ${p.habit === 'aiguillage-gauche' ? 'gauche' : 'droit'}.`
  }
  if (p?.habit === 'y-deux') return `${nom} : le bout étroit d’abord. La voie se sépare en deux.`
  if (p?.habit === 'y-un') return `${nom} : le bout large d’abord. Les deux voies se rejoignent.`
  if (p?.habit === 'plaque') return `${nom} : tourne le rail du milieu dans le sens de la voie.`
  if (z > 1) return `${nom} : en haut.${dessous && ` D’abord, ${dessous} au bout.`}`
  return `${nom} : tout droit.`
}

/**
 * Où l'on en est dans le guide de montage : le circuit (ses lettres, une par pièce), le rang de la
 * pièce à poser, et les rangs des pièces qu'on n'a pas trouvées. Gardé sur l'appareil : le téléphone
 * qui se verrouille, un appui sur « retour » ou une page rechargée ne font pas recommencer à zéro.
 */
export interface Avancement {
  circuit: string
  etape: number
  absentes: number[]
  /** Le circuit tel qu'on le monte après un échange de rails ; l'étape et les absentes le comptent. */
  adapte?: string
}

const LETTRES_CIRCUIT = new RegExp(`^[${Object.keys(LETTRES).join('')}]{1,${MAX_PIECES}}$`)

/** Remet d'aplomb un avancement lu sur l'appareil ; `null` s'il n'y a rien à reprendre. */
export function assainirAvancement(v: unknown): Avancement | null {
  if (typeof v !== 'object' || v === null) return null
  const { circuit, etape, absentes, adapte: lu } = v as Record<string, unknown>
  if (typeof circuit !== 'string' || !LETTRES_CIRCUIT.test(circuit)) return null
  const adapte = typeof lu === 'string' && LETTRES_CIRCUIT.test(lu) && lu !== circuit ? lu : undefined
  // À zéro, rien n'est posé : ce n'est pas un montage en cours, sauf si l'on a déjà échangé un rail.
  if (typeof etape !== 'number' || !Number.isInteger(etape) || etape < (adapte ? 0 : 1) || etape > (adapte ?? circuit).length) return null
  const rangs = Array.isArray(absentes) ? absentes.filter((i): i is number => typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < etape) : []
  return { circuit, etape, absentes: [...new Set(rangs)].sort((a, b) => a - b), ...(adapte ? { adapte } : {}) }
}

/**
 * Ce qu'il faut pour rouvrir le guide de ce circuit là où on l'avait laissé ; `null` si ce n'est pas
 * lui qu'on montait, ou si toutes ses pièces étaient posées : un guide fini se rouvre au début.
 */
export function reprise(a: Avancement | null, c: Circuit): (Pick<Avancement, 'etape' | 'absentes'> & { elements?: Element[] }) | null {
  if (!a || a.circuit !== encoder(c)) return null
  const elements = a.adapte ? decoder(a.adapte) : null
  if (a.etape >= (elements ?? c.elements).length) return null
  return { etape: a.etape, absentes: a.absentes, ...(elements ? { elements } : {}) }
}
