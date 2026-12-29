/**
 * L'application est-elle gardée en entier sur l'appareil ? Le service worker ne s'active qu'une fois tous ses
 * fichiers rangés ; s'il en manque un, il est jeté. On attend donc qu'il soit actif, pas seulement inscrit.
 */
import { create } from 'zustand'

export type HorsLigne = 'encours' | 'pret' | 'manque' | 'impossible'

export const NOM_DIT = 'tchoutchou-sans-reseau-dit'

export const useHorsLigne = create(() => ({ etat: 'encours' as HorsLigne }))

const dire = (etat: HorsLigne) => useHorsLigne.setState({ etat })

/** La page d'accueil est bien dans la réserve : un ménage du navigateur peut l'avoir vidée. */
async function verifier(portee: string) {
  try {
    const page = await caches.match(new URL('index.html', portee).href, { ignoreSearch: true })
    dire(page ? 'pret' : 'manque')
  } catch {
    dire('manque')
  }
}

/** Suit l'inscription du service worker jusqu'à ce que tout soit gardé. Sans inscription : ce navigateur ne sait pas faire. */
export function suivreInscription(inscription: ServiceWorkerRegistration | undefined) {
  const ouvrier = inscription?.active ?? inscription?.waiting ?? inscription?.installing
  if (!inscription || !ouvrier) return dire('impossible')
  const regarder = () => {
    if (ouvrier.state === 'activated') void verifier(inscription.scope)
    // Un fichier n'est pas arrivé : le navigateur jette tout, et recommencera à la prochaine ouverture.
    else if (ouvrier.state === 'redundant' && !inscription.active) dire('manque')
  }
  ouvrier.addEventListener('statechange', regarder)
  regarder()
}

/** L'inscription a échoué : refusée par le navigateur, ou coupée par le réseau. */
export function inscriptionRatee(erreur: unknown) {
  dire((erreur as { name?: string } | null)?.name === 'SecurityError' ? 'impossible' : 'manque')
}

/** Vrai une seule fois par appareil. Si l'appareil ne retient rien, on se tait : l'avis reviendrait à chaque visite. */
export function premiereFois(): boolean {
  try {
    if (window.localStorage.getItem(NOM_DIT) !== null) return false
    window.localStorage.setItem(NOM_DIT, 'oui')
    return true
  } catch {
    return false
  }
}
