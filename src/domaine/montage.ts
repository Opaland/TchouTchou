import { dejaPoses, enBiais, etage, nombreDeRails, tracer, type Catalogue, type Circuit, type Element } from './circuit'
import type { Inventaire } from './pieces'
import { appuisPoses, type Appui } from './validation'
import { decoder, encoder, LETTRES, MAX_PIECES } from './partage'

/** L'appui à mettre en place avant de poser cette pièce : son bout, en l'air, s'y posera. */
export function appuiAPoser(c: Circuit, cat: Catalogue, etape: number, inv: Inventaire = {}): Appui | undefined {
  return appuisPoses(c, cat, inv).find((s) => s.rang === etape + 1)
}

/**
 * L'étape à montrer quand on en est à ce rang : la suivante si le chemin ne fait que repasser sur les Y d'un
 * croisement, où il n'y a rien à poser. `arriere` : on revient d'une pièce, et on les saute dans l'autre sens.
 */
export function etapeAPoser(elements: readonly Element[], rang: number, arriere = false): number {
  const deja = dejaPoses(elements)
  let i = Math.max(0, rang)
  while (arriere && i > 0 && deja.has(i)) i--
  while (deja.has(i)) i++
  return i
}

/**
 * Le guide compte les rails et les appuis du pont, chacun à son étape, l'appui juste avant le rail qui va
 * s'y poser. Le numéro de l'étape en cours (`appuiPose` : celui de ce rail est déjà passé) et leur nombre.
 */
export function compterPas(c: Circuit, cat: Catalogue, inv: Inventaire, etape: number, appuiPose = false): { numero: number; total: number } {
  const rails = appuisPoses(c, cat, inv).map((s) => s.rang - 1).filter((r) => r >= 0 && r < c.elements.length)
  const passes = rails.filter((r) => r < etape).length + (appuiPose && rails.includes(etape) ? 1 : 0)
  const deja = [...dejaPoses(c.elements)].filter((r) => r < etape).length
  return { numero: etape - deja + passes + 1, total: nombreDeRails(c.elements) + rails.length }
}

/** Phrase courte qui dit à un enfant quel appui mettre en place avant le rail suivant ; vide s'il n'en faut pas. */
export function consigneAppui(c: Circuit, cat: Catalogue, etape: number, inv: Inventaire = {}): string {
  const appui = appuiAPoser(c, cat, etape, inv)
  if (!appui) return ''
  if (appui.genre === 'tunnel') return 'Le tunnel : pose-le sur la voie. Le pont ira dessus.'
  const quoi = appui.par !== 'pilier' ? 'Le tunnel' : appui.etages > 1 ? `${appui.etages} piliers l’un sur l’autre` : 'Un pilier'
  return `${quoi} : le rail suivant ira dessus.`
}

/**
 * Dans un croisement, le premier et le dernier rail de chaque boucle ; vide pour les autres. Un Y a deux voies côte à
 * côte à son bout large : on dit de laquelle partir, à gauche ou à droite dans le sens où l'on pose les rails.
 * Dix mots au plus avec le nom de la pièce, qui en prend jusqu'à quatre.
 */
function boucleDuCroisement({ elements }: Circuit, etape: number, courbe: boolean): string {
  const tourne = courbe ? `tourne à ${elements[etape]?.sens === -1 ? 'droite' : 'gauche'}` : ''
  const avant = elements[etape - 1]
  if (enBiais(avant)) {
    const cote = avant?.sens === -1 ? 'droite' : 'gauche'
    // La première boucle refermée, la seconde repart de l'autre bout des Y.
    const y = dejaPoses(elements).has(etape - 1) ? 'de l’autre Y' : 'du Y'
    return courbe ? `à ${cote} ${y}, ${tourne}` : `voie de ${cote} ${y}`
  }
  if (enBiais(elements[(etape + 1) % elements.length])) return courbe ? `${tourne} et rejoins le Y` : 'rejoins le Y'
  return ''
}

/** Phrase courte qui dit à un enfant quel rail poser et comment. */
export function consigne(c: Circuit, cat: Catalogue, etape: number): string {
  const e = c.elements[etape]
  if (!e) return ''
  const p = cat.get(e.piece)
  const depart = tracer(c, cat).poses[etape]
  const z = depart?.z ?? 0
  const nom = p?.nom ?? e.piece
  const boucle = enBiais(e) ? '' : boucleDuCroisement(c, etape, p?.genre === 'courbe')
  if (boucle) return `${nom} : ${boucle}.`
  if (p?.genre === 'courbe') return `${nom} : le train tourne à ${e.sens === -1 ? 'droite' : 'gauche'}.`
  if (p?.genre === 'rampe') {
    if (e.sens !== -1) return `${nom} : elle monte.`
    return etage(z, cat) > 1 ? `${nom} : elle descend d’un étage.` : `${nom} : elle descend jusqu’au sol.`
  }
  if (enBiais(e)) {
    return p?.habit === 'y-un' ? `${nom} : pose-le le premier.` : `${nom} : emboîte les deux bouts étroits.`
  }
  // Un aiguillage est pris tout droit : on ne dit pas « à gauche : tout droit », on dit où reste sa branche.
  if (p?.habit === 'aiguillage-gauche' || p?.habit === 'aiguillage-droit') {
    return `Aiguillage : le train passe tout droit. La branche reste libre, du côté ${p.habit === 'aiguillage-gauche' ? 'gauche' : 'droit'}.`
  }
  if (p?.habit === 'y-deux') return `${nom} : le bout étroit d’abord. La voie se sépare en deux.`
  if (p?.habit === 'y-un') return `${nom} : le bout large d’abord. Les deux voies se rejoignent.`
  if (p?.habit === 'plaque') return `${nom} : tourne le rail du milieu dans le sens de la voie.`
  if (z > 1) return etage(z, cat) > 1 ? `${nom} : au ${etage(z, cat)}e étage.` : `${nom} : en haut.`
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
  /** L'appui du pont qui précède le rail de l'étape est déjà passé. */
  appui?: true
  /** Les rangs des rails dont l'appui n'a pas été trouvé. */
  sansAppui?: number[]
}

const LETTRES_CIRCUIT = new RegExp(`^[${Object.keys(LETTRES).join('')}]{1,${MAX_PIECES}}$`)

/** Remet d'aplomb un avancement lu sur l'appareil ; `null` s'il n'y a rien à reprendre. */
/** Ce qui ne change jamais quand on échange un rail contre un autre : le tour que fait la voie, et ses rampes dans l'ordre. */
function allure(code: string): string {
  const elements = decoder(code) ?? []
  const virage = elements.reduce((s, e) => s + (e.piece === 'courbe-grande' ? 2 : e.piece === 'courbe-petite' ? 1 : 0) * (e.sens ?? 1), 0)
  return `${virage} ${elements.filter((e) => e.piece === 'rampe').map((e) => e.sens ?? 1).join()}`
}

export function assainirAvancement(v: unknown): Avancement | null {
  if (typeof v !== 'object' || v === null) return null
  const { circuit, etape, absentes, adapte: lu, appui: pose, sansAppui: sans } = v as Record<string, unknown>
  if (typeof circuit !== 'string' || !LETTRES_CIRCUIT.test(circuit)) return null
  const adapte = typeof lu === 'string' && LETTRES_CIRCUIT.test(lu) && lu !== circuit && allure(lu) === allure(circuit) ? lu : undefined
  const appui = pose === true
  // À zéro, rien n'est posé : ce n'est pas un montage en cours, sauf si l'on a déjà échangé un rail ou passé un appui.
  if (typeof etape !== 'number' || !Number.isInteger(etape) || etape < (adapte || appui ? 0 : 1) || etape > (adapte ?? circuit).length) return null
  const rangs = (liste: unknown, fin: number) =>
    Array.isArray(liste) ? [...new Set(liste.filter((i): i is number => typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < fin))].sort((a, b) => a - b) : []
  const sansAppui = rangs(sans, appui ? etape + 1 : etape)
  return { circuit, etape, absentes: rangs(absentes, etape), ...(adapte ? { adapte } : {}), ...(appui ? { appui } : {}), ...(sansAppui.length ? { sansAppui } : {}) }
}

/**
 * Ce qu'il faut pour rouvrir le guide de ce circuit là où on l'avait laissé ; `null` si ce n'est pas
 * lui qu'on montait, ou si toutes ses pièces étaient posées : un guide fini se rouvre au début.
 */
export function reprise(a: Avancement | null, c: Circuit): (Pick<Avancement, 'etape' | 'absentes' | 'appui' | 'sansAppui'> & { elements?: Element[] }) | null {
  if (!a || a.circuit !== encoder(c)) return null
  const elements = a.adapte ? decoder(a.adapte) : null
  if (a.etape >= (elements ?? c.elements).length) return null
  const { etape, absentes, appui, sansAppui } = a
  return { etape, absentes, ...(appui ? { appui } : {}), ...(sansAppui ? { sansAppui } : {}), ...(elements ? { elements } : {}) }
}
