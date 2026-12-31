import type { Circuit, Element } from '../domaine/circuit'
import { decoder, encoder } from '../domaine/partage'

/**
 * Les rails échangés sur une fiche, tant que la page reste ouverte dans cet onglet, rechargements compris. D'ordinaire
 * l'échange se retient avec le montage ; mais l'appareil ne retient qu'un montage, et un autre circuit peut l'occuper.
 */
const NOM = 'tchoutchou-echange'

export function retenirEchange(circuit: Circuit, elements: Element[] | null): void {
  try {
    if (elements) window.sessionStorage.setItem(NOM, JSON.stringify([encoder(circuit), encoder({ ...circuit, elements })]))
    else window.sessionStorage.removeItem(NOM)
  } catch {
    // Stockage refusé : l'échange vaut pour cette visite de la fiche.
  }
}

/** Les rails échangés de ce circuit ; `null` s'il n'y en a pas, ou si ce qui est écrit ne se lit pas. */
export function echangeRetenu(circuit: Circuit): Element[] | null {
  try {
    const lu = JSON.parse(window.sessionStorage.getItem(NOM) ?? 'null') as unknown
    if (!Array.isArray(lu) || lu[0] !== encoder(circuit) || typeof lu[1] !== 'string' || lu[1] === lu[0]) return null
    return decoder(lu[1])
  } catch {
    return null
  }
}
