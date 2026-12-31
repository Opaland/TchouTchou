import type { LotGarde } from './lot'

/**
 * La fiche d'un circuit gardé reste ouverte quand on recharge la page (issue 440) : on y revient, avec la liste
 * d'où l'on venait. Un écran ouvert par-dessus les onglets (défis, collection, rêves, croisement) aussi (issue 897). Retenu pour cet onglet seulement : une visite neuve s'ouvre toujours sur les idées.
 */
export interface FicheOuverte {
  /** L'identifiant du circuit dans « Mes circuits » ; `null` quand seul l'écran est ouvert. */
  id: string | null
  onglet: string
  defis: boolean
  collection: boolean
  reves: boolean
  croiser: boolean
  /** « Un deuxième circuit avec le reste » : le premier, vers qui l'on revient (issue 961). */
  paire?: { nom: string; id: string; suite: string; adapte: string | null; trouve: LotGarde; reste: string }
}

const NOM = 'tchoutchou-fiche'

export function retenirFiche(fiche: FicheOuverte | null): void {
  try {
    if (fiche) window.sessionStorage.setItem(NOM, JSON.stringify(fiche))
    else window.sessionStorage.removeItem(NOM)
  } catch {
    // Stockage refusé : la page rechargée s'ouvrira sur les idées.
  }
}

/** « Ma pièce » se retrouve aussi après un rechargement (issue 177) ; même règle : cet onglet seulement. */
const PIECE = 'tchoutchou-ma-piece'

export function retenirPieceOuverte(ouverte: boolean): void {
  try {
    if (ouverte) window.sessionStorage.setItem(PIECE, '1')
    else window.sessionStorage.removeItem(PIECE)
  } catch {
    // Stockage refusé : la page rechargée s'ouvrira sur les idées.
  }
}

/** Vrai si la page vient d'être rechargée pendant qu'on dessinait la pièce. */
export function pieceARouvrir(): boolean {
  if (!vientDEtreRechargee()) return false
  try {
    return window.sessionStorage.getItem(PIECE) === '1'
  } catch {
    return false
  }
}

/**
 * L'atelier ouvert dans cet onglet. La sauvegarde le dit aussi, mais elle est commune à tous les onglets : un autre, qui
 * n'est pas dans l'atelier, a pu l'écrire entre-temps (issue 482). `defi` : celui qu'on relevait, vide sinon.
 */
const ATELIER = 'tchoutchou-atelier'

export function retenirAtelier(defi: string | null): void {
  try {
    if (defi === null) window.sessionStorage.removeItem(ATELIER)
    else window.sessionStorage.setItem(ATELIER, `=${defi}`)
  } catch {
    // Stockage refusé : la page rechargée suivra la sauvegarde commune.
  }
}

/** Vrai si la page vient d'être rechargée dans l'atelier, sur ce défi (vide : sur le circuit de la famille). */
export function atelierARouvrir(defi: string): boolean {
  if (!vientDEtreRechargee()) return false
  try {
    return window.sessionStorage.getItem(ATELIER) === `=${defi}`
  } catch {
    return false
  }
}

function vientDEtreRechargee(): boolean {
  const visite = window.performance?.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined
  return visite?.type === 'reload'
}

function paireLisible(p: unknown): p is NonNullable<FicheOuverte['paire']> {
  if (typeof p !== 'object' || p === null) return false
  const { nom, id, suite, adapte, reste } = p as Record<string, unknown>
  return [nom, id, suite, reste].every((x) => typeof x === 'string') && (adapte === null || typeof adapte === 'string')
}

/** La fiche à rouvrir, si la page vient d'être rechargée. */
export function ficheARouvrir(): FicheOuverte | null {
  if (!vientDEtreRechargee()) return null
  try {
    const lu = JSON.parse(window.sessionStorage.getItem(NOM) ?? 'null') as Partial<FicheOuverte> | null
    if (!lu || (typeof lu.id !== 'string' && lu.id !== null)) return null
    return { id: lu.id, onglet: typeof lu.onglet === 'string' ? lu.onglet : '', defis: lu.defis === true, collection: lu.collection === true, reves: lu.reves === true, croiser: lu.croiser === true, ...(paireLisible(lu.paire) ? { paire: lu.paire } : {}) }
  } catch {
    return null
  }
}
