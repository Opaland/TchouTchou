/**
 * L'application est-elle gardée en entier sur l'appareil ? Le service worker ne s'active qu'une fois tous ses
 * fichiers rangés ; s'il en manque un, il est jeté. On attend donc qu'il soit actif, pas seulement inscrit.
 */
import { create } from 'zustand'

export type HorsLigne = 'encours' | 'pret' | 'manque' | 'impossible'

export const NOM_DIT = 'tchoutchou-sans-reseau-dit'

export const useHorsLigne = create(() => ({ etat: 'encours' as HorsLigne }))

const dire = (etat: HorsLigne) => useHorsLigne.setState({ etat })

type Suite = (neuve: ServiceWorkerRegistration) => void

/** Une réparation par visite : si elle ne suffit pas, la suivante attendra la prochaine ouverture. */
let reparee = false

/** La page d'accueil est bien dans la réserve : un ménage du navigateur peut l'avoir vidée. */
async function verifier(inscription: ServiceWorkerRegistration, ouvrier: ServiceWorker, suite?: Suite) {
  try {
    const page = await caches.match(new URL('index.html', inscription.scope).href, { ignoreSearch: true })
    if (page) return dire('pret')
  } catch {
    return dire('manque')
  }
  await reparer(inscription, ouvrier, suite)
}

/**
 * Un service worker actif ne remplit sa réserve qu'en s'installant : vidée, elle le resterait à chaque ouverture.
 * On le désinscrit et on le réinscrit. La page ouverte garde l'ancien jusqu'à sa fermeture : rien ne se recharge.
 */
async function reparer(inscription: ServiceWorkerRegistration, ouvrier: ServiceWorker, suite?: Suite) {
  // Une nouvelle version s'installe ou attend : elle apporte sa réserve, on ne la jette pas.
  if (reparee || navigator.onLine === false || inscription.installing || inscription.waiting) return dire('manque')
  reparee = true
  dire('encours')
  try {
    // « En ligne » ne dit pas que le site répond : sans lui, on garde ce qu'on a.
    const reponse = await fetch(ouvrier.scriptURL, { cache: 'no-store' })
    if (!reponse.ok) return dire('manque')
    await inscription.unregister()
    const neuve = await navigator.serviceWorker.register(ouvrier.scriptURL, { scope: inscription.scope })
    if (neuve === inscription) {
      // Chrome rend l'ancienne, toujours vide, tant qu'une page s'en sert. Désinscrite pour de bon, elle part avec
      // cette page : la prochaine ouverture avec du réseau s'inscrit à neuf et remplit la réserve.
      await inscription.unregister()
      return dire('manque')
    }
    suite?.(neuve)
    suivreInscription(neuve, suite)
  } catch (erreur) {
    inscriptionRatee(erreur)
  }
}

/**
 * Suit l'inscription du service worker jusqu'à ce que tout soit gardé. Sans inscription : ce navigateur ne sait pas
 * faire. `suite` reçoit l'inscription neuve quand il a fallu réparer.
 */
export function suivreInscription(inscription: ServiceWorkerRegistration | undefined, suite?: Suite) {
  if (!inscription) return dire('impossible')
  const ouvrier = inscription.active ?? inscription.waiting ?? inscription.installing
  if (!ouvrier) {
    // Inscrit, mais l'installation a déjà échoué : ce navigateur sait faire. On reprend si un nouvel essai commence.
    dire('manque')
    inscription.addEventListener('updatefound', () => suivreInscription(inscription, suite), { once: true })
    return
  }
  const regarder = () => {
    if (ouvrier.state === 'activated') void verifier(inscription, ouvrier, suite)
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

/** Dit pendant cette visite, même si l'appareil n'a pas voulu le retenir. */
let dit = false

/** L'avis a déjà été lu. Si l'appareil ne retient rien, on se tait : l'avis reviendrait à chaque visite. */
export function dejaDit(): boolean {
  if (dit) return true
  try {
    if (window.localStorage.getItem(NOM_DIT) !== null) return true
    window.localStorage.setItem(`${NOM_DIT}-essai`, 'oui')
    window.localStorage.removeItem(`${NOM_DIT}-essai`)
    return false
  } catch {
    return true
  }
}

/** À appeler quand l'avis a eu le temps d'être lu, pas quand il se montre. */
export function marquerDit() {
  dit = true
  try {
    window.localStorage.setItem(NOM_DIT, 'oui')
  } catch {
    // Plus de place depuis : il se taira au moins jusqu'à la prochaine ouverture.
  }
}
