/**
 * Mettre TchouTchou sur l'écran d'accueil. Chrome et ses cousins préviennent qu'ils savent le faire
 * (`beforeinstallprompt`), parfois avant que l'écran ne soit peint : on retient l'offre dès le démarrage.
 * Safari ne prévient pas : on y montre les gestes. Déjà installée, l'application ne propose rien.
 */
import { create } from 'zustand'

/** L'offre du navigateur : elle ne sert qu'une fois. */
export interface Offre extends Event {
  prompt: () => Promise<unknown>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type Appareil = 'iphone' | 'ipad' | 'android' | 'linux-tactile' | 'ordinateur'
/** Ce que le parent a répondu au navigateur ; `souci` : la question n'a pas pu se poser. */
export type Reponse = 'oui' | 'non' | 'souci'

export const NOM_REFUS = 'tchoutchou-installer-refus'
/** Ce navigateur a déjà proposé d'installer : il sait le faire, même quand son offre est usée. */
export const NOM_OFFRE = 'tchoutchou-installer-offre'
/** Ouverte depuis l'écran d'accueil. Pas « fullscreen » : le jeu en plein écran y répondrait aussi. */
const COMME_APPLICATION = '(display-mode: standalone), (display-mode: minimal-ui)'

const retenu = (nom: string) => {
  try {
    return window.localStorage.getItem(nom) !== null
  } catch {
    return false
  }
}
const retenir = (nom: string) => {
  try {
    window.localStorage.setItem(nom, 'oui')
  } catch {
    // Sans stockage, cela vaut pour cette visite.
  }
}

const ouverteCommeApplication = () =>
  (typeof window.matchMedia === 'function' && window.matchMedia(COMME_APPLICATION).matches) || (navigator as { standalone?: boolean }).standalone === true

export const useInstallation = create(() => ({
  offre: null as Offre | null,
  installee: typeof window !== 'undefined' && ouverteCommeApplication(),
  refuse: typeof window !== 'undefined' && retenu(NOM_REFUS),
  offreVue: typeof window !== 'undefined' && retenu(NOM_OFFRE),
}))

/** À appeler dès le démarrage, avant d'attendre quoi que ce soit : l'offre ne se répète pas. */
export function capterInstallation() {
  window.addEventListener('beforeinstallprompt', (e) => {
    // Le bandeau du navigateur recouvrirait l'écran de l'enfant : c'est notre bouton qui propose.
    e.preventDefault()
    // Une offre après coup : l'application a été désinstallée depuis.
    useInstallation.setState({ offre: e as Offre, offreVue: true, installee: ouverteCommeApplication() })
    retenir(NOM_OFFRE)
  })
  // Un refus dans un onglet vaut pour les autres.
  window.addEventListener('storage', (e) => {
    if (e.key === NOM_REFUS || e.key === null) useInstallation.setState({ refuse: retenu(NOM_REFUS) })
  })
  window.addEventListener('appinstalled', () => useInstallation.setState({ offre: null, installee: true }))
  // Installée depuis un onglet, l'application peut passer dans sa fenêtre sans se recharger.
  if (typeof window.matchMedia === 'function') {
    window.matchMedia(COMME_APPLICATION).addEventListener?.('change', (e) => e.matches && useInstallation.setState({ installee: true }))
  }
}

/** « Pas maintenant » : on n'en reparle plus en dehors de Réglages. */
export function refuserInstallation() {
  useInstallation.setState({ refuse: true })
  retenir(NOM_REFUS)
}

/** Laisse le navigateur poser sa question. L'offre est retirée d'abord : un second appui ne la rejoue pas. */
export async function installer(): Promise<Reponse> {
  const { offre } = useInstallation.getState()
  if (!offre) return 'souci'
  useInstallation.setState({ offre: null })
  try {
    await offre.prompt()
    const { outcome } = await offre.userChoice
    if (outcome === 'accepted') return 'oui'
    refuserInstallation()
    return 'non'
  } catch {
    return 'souci'
  }
}

type Navigateur = Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'>

/** Sur quoi l'application est ouverte. L'iPad se présente comme un Mac ; mais aucun Mac n'a d'écran tactile. */
export function quelAppareil(nav: Navigateur = navigator, petitCote = Math.min(window.screen.width, window.screen.height)): Appareil {
  if (/iPhone|iPod/.test(nav.userAgent)) return 'iphone'
  if (/iPad/.test(nav.userAgent)) return 'ipad'
  // Un iPhone qui demande « la version pour ordinateur » se dit Mac lui aussi : sa taille le trahit.
  if (/Mac/.test(nav.platform) && nav.maxTouchPoints > 1) return petitCote < 600 ? 'iphone' : 'ipad'
  if (/Android/.test(nav.userAgent)) return 'android'
  // Une tablette Android qui demande « le site pour ordinateur » se dit Linux ; un portable tactile sous Linux aussi.
  return /Linux/.test(nav.platform) && nav.maxTouchPoints > 1 ? 'linux-tactile' : 'ordinateur'
}

/** Vrai dans Safari même : ailleurs sur iPhone (Chrome, une page ouverte dans une messagerie), les gestes ne sont pas les mêmes. */
export const dansSafari = ({ userAgent }: Pick<Navigator, 'userAgent'> = navigator) =>
  /Version\/[\d.]+.*Safari\//.test(userAgent) && !/(CriOS|FxiOS|EdgiOS|OPiOS|OPT|GSA|YaBrowser|DuckDuckGo|Ddg)\//.test(userAgent)

/** Safari sur Mac sait ajouter une page au Dock depuis macOS Sonoma, livré avec Safari 17. Il ne prévient pas non plus. */
export const safariMac = (nav: Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'> = navigator) =>
  /Mac/.test(nav.platform) && nav.maxTouchPoints <= 1 && dansSafari(nav) && Number(/Version\/(\d+)/.exec(nav.userAgent)?.[1]) >= 17
