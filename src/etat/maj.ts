/**
 * La mise à jour de l'application installée. Rien ne se recharge tout seul : une
 * nouvelle version attend qu'on touche « Mettre à jour » (issue 472). On lui
 * demande des nouvelles au retour au premier plan et chaque heure, car une
 * application laissée ouverte ne recharge jamais de page.
 */
import { create } from 'zustand'
import { registerSW } from 'virtual:pwa-register'
import { inscriptionRatee, suivreInscription } from './horsLigne'

const CHAQUE_HEURE = 60 * 60 * 1000

/** Vrai quand une nouvelle version attend, ou a déjà pris la place sous cet onglet. */
export const useMaj = create(() => ({ prete: false }))

let activer: (() => Promise<void>) | null = null
let inscrit: ServiceWorkerRegistration | undefined
/** Cet onglet a demandé la mise à jour : lui seul se recharge de lui-même. */
let demandee = false
/** La nouvelle version sert déjà, activée depuis un autre onglet : il ne reste qu'à recharger. */
let activee = false

/** Demande au serveur s'il y a une version suivante. */
export function chercherNouvelles() {
  // Hors ligne, la demande échouerait : la suivante la remplacera.
  if (navigator.onLine !== false) void inscrit?.update().catch(() => undefined)
}

export function appliquer() {
  // Rien n'attend : la nouvelle version sert déjà (autre onglet, ou première visite
  // jamais rechargée). Lui demander de prendre la place ne ferait rien.
  if (activee || !inscrit?.waiting) {
    window.location.reload()
    return
  }
  demandee = true
  void activer?.()
}

/** Après une réparation, l'outil d'inscription écoute encore l'ancienne : une version suivante s'annonce d'ici. */
function suivreNeuve(neuve: ServiceWorkerRegistration) {
  inscrit = neuve
  neuve.addEventListener('updatefound', () => {
    const arrivant = neuve.installing
    // La première installation est la réparation elle-même.
    if (!arrivant || !neuve.active) return
    arrivant.addEventListener('statechange', () => {
      if (arrivant.state === 'installed') useMaj.setState({ prete: true })
      if (arrivant.state !== 'activated') return
      activee = true
      if (demandee) window.location.reload()
    })
  })
  activer = async () => neuve.waiting?.postMessage({ type: 'SKIP_WAITING' })
}

export function surveiller() {
  // Sans service worker, rien ne s'inscrit et rien ne le dirait.
  if (!('serviceWorker' in navigator)) suivreInscription(undefined)
  activer = registerSW({
    immediate: true,
    onNeedRefresh: () => useMaj.setState({ prete: true }),
    onNeedReload: () => {
      activee = true
      if (demandee) window.location.reload()
      else useMaj.setState({ prete: true })
    },
    onRegisterError: inscriptionRatee,
    onRegisteredSW: (_adresse, inscription) => {
      inscrit = inscription
      // La réserve vidée se répare par une inscription neuve : c'est elle qu'on interroge ensuite.
      suivreInscription(inscription, suivreNeuve)
      if (!inscription) return
      const chercher = () => {
        if (document.visibilityState === 'visible') chercherNouvelles()
      }
      document.addEventListener('visibilitychange', chercher)
      window.setInterval(chercher, CHAQUE_HEURE)
    },
  })
}
