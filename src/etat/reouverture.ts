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

/** La fiche à rouvrir, si la page vient d'être rechargée. */
export function ficheARouvrir(): FicheOuverte | null {
  const visite = window.performance?.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined
  if (visite?.type !== 'reload') return null
  try {
    const lu = JSON.parse(window.sessionStorage.getItem(NOM) ?? 'null') as Partial<FicheOuverte> | null
    if (!lu || (typeof lu.id !== 'string' && lu.id !== null)) return null
    return { id: lu.id, onglet: typeof lu.onglet === 'string' ? lu.onglet : '', defis: lu.defis === true, collection: lu.collection === true, reves: lu.reves === true, croiser: lu.croiser === true }
  } catch {
    return null
  }
}
