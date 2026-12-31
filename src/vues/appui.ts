import { appuisLents } from '../etat/appuisLents'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'

/** Un petit doigt tape souvent deux fois : sous ce délai, le second appui est du même geste. En millisecondes. */
export const DELAI_DOUBLE_APPUI = 450

/**
 * Quand un geste met autre chose sous le même doigt (ou sous la touche Entrée), un second appui, même lent, est
 * encore du même geste : poser un rail, lire un échange ou voir la fête prend plus d'une seconde. En millisecondes.
 */
export const DELAI_GARDE = 1000

/** « Appuis lents » allumé (Réglages, « Au calme ») : le second appui d'une main lente vient jusque-là. En millisecondes. */
export const DELAI_LENT = 1200

/** Le délai d'une garde : le sien d'ordinaire, celui d'une main lente quand le réglage est allumé. Toutes les gardes passent par ici. */
export const delaiDappui = (ordinaire = DELAI_DOUBLE_APPUI) => (appuisLents() ? Math.max(ordinaire, DELAI_LENT) : ordinaire)

/** Un doigt qui tremble ne retombe pas au pixel près. En pixels. */
export const MEME_ENDROIT = 40

/** De combien la page peut bouger sans qu'un bouton passe pour un nouveau venu. En pixels. */
const TREMBLE = 8

const ACTIONNABLE = 'button, a, summary, [role="button"], input[type="checkbox"], input[type="radio"], label'
/** La case « Appuis lents » elle-même : sa main tremble déjà quand le réglage est encore éteint. */
const CASE_LENTS = '[data-appuis-lents]'
/** Une case et son texte ne font qu'un. L'étiquette d'un champ à remplir, elle, n'actionne rien. */
function actionne(cible: EventTarget | null): Element | null {
  const el = cible instanceof Element ? cible.closest(ACTIONNABLE) : null
  const etiquette = el?.closest('label')
  if (!etiquette) return el
  const champ = etiquette.control
  if (el !== etiquette && el !== champ) return el
  return champ instanceof HTMLInputElement && ['checkbox', 'radio', 'file'].includes(champ.type) ? etiquette : null
}
/** Ce qu'on touche exprès plusieurs fois de suite : les « + » et « − » d'un compte, le klaxon et l'avertisseur. Rien ne s'y défait. */
const REPETE = '.compteur button, .klaxon, .avertisseur'

/**
 * La garde commune des « Appuis lents » : sur toute la page, le second appui d'un doigt n'arrive à aucun bouton s'il
 * retombe sur le même, ou sur un autre venu se mettre au même endroit entre-temps. Le délai part de l'appui qui a
 * compté : qui touche d'un pas régulier avance toujours. Sauf pour un bouton armé (« Oui, … »), qui attend un vrai
 * repos. Le clavier et les lecteurs d'écran passent. Réglage éteint, elle ne garde que la case qui l'allume.
 */
export function poserGardeCommune(page: Document): () => void {
  let compte: { bouton: Element | null; x: number; y: number; instant: number; places: Map<Element, DOMRect> } | null = null
  // Toucher le texte d'une case en fabrique aussitôt un second, sur la case : c'est le même appui.
  let relais: Element | null = null
  /** Le bouton touché n'était pas déjà là, sous ce doigt, au moment de l'appui d'avant : une page décalée de trois pixels ne compte pas. */
  const vientDArriver = (avant: DOMRect | undefined, x: number, y: number) =>
    !avant || x < avant.left - TREMBLE || x > avant.right + TREMBLE || y < avant.top - TREMBLE || y > avant.bottom + TREMBLE
  const surClic = (e: globalThis.MouseEvent) => {
    if (relais && e.target === relais) return void (relais = null)
    const bouton = actionne(e.target)
    if (!appuisLents() && !bouton?.matches(CASE_LENTS)) return void (compte = null)
    // Sans compte de clics : le clavier, un lecteur d'écran, ou un téléchargement lancé par la page. Le second doigt
    // de la vue en relief, lui, passe par un appui fabriqué sur un bouton.
    if (e.detail === 0 && (e.isTrusted || !bouton?.matches('button'))) return
    const d = compte
    if (bouton && d && !bouton.matches(REPETE) && e.timeStamp - d.instant < DELAI_LENT) {
      const arriveSousLeDoigt = e.detail > 0 && Math.hypot(e.clientX - d.x, e.clientY - d.y) <= MEME_ENDROIT && vientDArriver(d.places.get(bouton), e.clientX, e.clientY)
      if (d.bouton === bouton || arriveSousLeDoigt) {
        e.preventDefault()
        e.stopPropagation()
        if (bouton.hasAttribute('data-arme')) d.instant = e.timeStamp
        return
      }
    }
    if (bouton instanceof HTMLLabelElement && e.target !== bouton.control) {
      relais = bouton.control
      setTimeout(() => (relais = null))
    }
    compte = { bouton, x: e.clientX, y: e.clientY, instant: e.timeStamp, places: new Map([...page.querySelectorAll(ACTIONNABLE)].map((b) => [b, b.getBoundingClientRect()])) }
  }
  page.addEventListener('click', surClic, true)
  return () => page.removeEventListener('click', surClic, true)
}

/** Une touche tenue enfoncée ne compte pas pour plusieurs appuis. */
export const sansRepetition = (e: KeyboardEvent) => {
  if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault()
}

export function creerGarde() {
  let depart = Number.NEGATIVE_INFINITY
  const depuis = (instant: number) => instant - depart
  const partir = (instant: number) => {
    depart = instant
  }
  /** Vrai s'il faut ignorer cet appui. Le délai repart alors, sauf avis contraire : tant qu'on tapote, rien ne se passe. */
  const tropTot = (instant: number, repart = true) => {
    const trop = depuis(instant) < delaiDappui(DELAI_GARDE)
    if (trop && repart) partir(instant)
    return trop
  }
  return { partir, depuis, tropTot }
}

/** Une garde d'une seconde : `partir` la lance, `tropTot` dit s'il faut ignorer un appui. Les instants sont ceux des événements. */
export const useGarde = () => useState(creerGarde)[0]

/** La même, pour des boutons qui montrent qu'ils n'obéissent pas : `eteint` est vrai tant qu'elle dure. */
export function useGardeVisible() {
  const garde = useGarde()
  const [attente, setAttente] = useState(0)
  useEffect(() => {
    if (!attente) return
    const fin = window.setTimeout(() => setAttente(0), delaiDappui(DELAI_GARDE))
    return () => window.clearTimeout(fin)
  }, [attente])
  const partir = (instant: number) => {
    garde.partir(instant)
    setAttente(instant)
  }
  const tropTot = (instant: number, repart = true) => {
    const trop = garde.tropTot(instant, false)
    if (trop && repart) partir(instant)
    return trop
  }
  return { partir, tropTot, depuis: garde.depuis, eteint: attente > 0 }
}

/**
 * Pour le bouton qui reçoit le focus à la place de celui qu'on vient d'actionner au clavier : une touche tenue, ou un
 * second Entrée dans la seconde, ne l'actionne pas. `arriver` se dit quand le focus arrive ; au doigt, rien ne change.
 */
export function useFocusRecu() {
  const garde = useGarde()
  return useMemo(
    () => ({
      arriver: () => garde.partir(performance.now()),
      /** Un appui sans compte de clics vient du clavier ou du lecteur d'écran. */
      ignore: (e: MouseEvent) => e.detail === 0 && garde.tropTot(e.timeStamp),
    }),
    [garde],
  )
}

/**
 * Pour un bouton à deux états : le second appui d'un double appui ne défait pas le premier.
 * Au clavier ou au lecteur d'écran, deux appuis voulus passent toujours : ils n'ont pas de compte de clics.
 */
export function useSansDoubleAppui() {
  const dernier = useRef<{ bouton: EventTarget | null; instant: number }>({ bouton: null, instant: 0 })
  return (e: MouseEvent, geste: () => void, repart = true) => {
    const double = e.detail > 0 && dernier.current.bouton === e.currentTarget && e.timeStamp - dernier.current.instant < delaiDappui()
    // Le délai repart à chaque appui, même ignoré : un enfant qui tapote ne change l'état qu'une fois. Sauf avis
    // contraire, pour un bouton qui avance d'un cran à chaque fois : tapoté, il continue.
    if (!double || repart) dernier.current = { bouton: e.currentTarget, instant: e.timeStamp }
    if (!double) geste()
  }
}

/** Le cadre où se disent les demandes de confirmation. Il est là, vide, avant la première : sinon elle ne se lirait pas. */
function zoneDAnnonce(): HTMLElement {
  const deja = document.getElementById('annonce-confirmer')
  if (deja) return deja
  const zone = document.createElement('div')
  zone.id = 'annonce-confirmer'
  zone.className = 'cache'
  zone.setAttribute('aria-live', 'assertive')
  document.body.append(zone)
  return zone
}

/**
 * Pour un geste qui défait quelque chose : le premier appui l'arme, le bouton dit alors « Oui, … », et le second
 * le fait. Un enfant qui tapote ne fait rien : des appuis rapprochés comptent pour un seul. Toucher ou viser autre
 * chose, ou Échap, désarme. Au clavier, ce sont deux fois Entrée (une touche tenue enfoncée ne compte pas).
 */
export function useDeuxGestes(aConfirmer = true) {
  useEffect(() => void zoneDAnnonce(), [])
  const [demande, setArme] = useState(false)
  // Plus rien à défaire (le train s'est arrêté, le plein écran s'est quitté autrement) : le bouton se désarme.
  if (demande && !aConfirmer) setArme(false)
  const arme = demande && aConfirmer
  const bouton = useRef<HTMLButtonElement>(null)
  const dernier = useRef(-Infinity)
  useEffect(() => {
    if (!arme) return
    const ailleurs = (e: Event) => {
      if (!(e.target instanceof Node) || !bouton.current?.contains(e.target)) setArme(false)
    }
    const echap = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setArme(false)
    }
    document.addEventListener('pointerdown', ailleurs, true)
    document.addEventListener('focusin', ailleurs)
    document.addEventListener('keydown', echap)
    return () => {
      document.removeEventListener('pointerdown', ailleurs, true)
      document.removeEventListener('focusin', ailleurs)
      document.removeEventListener('keydown', echap)
    }
  }, [arme])
  // Le bouton armé change de nom sous le focus : bien des lecteurs d'écran ne le redisent pas. Une annonce à part le dit.
  useEffect(() => {
    if (!arme) return
    const zone = zoneDAnnonce()
    zone.textContent = 'Pour confirmer, appuyez une seconde fois.'
    return () => {
      zone.textContent = ''
    }
  }, [arme])
  /** Sans rien à confirmer, un seul appui suffit (un double appui n'en fait toujours qu'un). */
  const appuyer = (e: MouseEvent, geste: () => void) => {
    // Un appui fabriqué pour le second doigt n'a pas de compte de clics : il est pourtant d'un doigt.
    // Avec « Appuis lents », deux touches rapprochées ne confirment pas non plus.
    const rapproche = (e.detail > 0 || !e.nativeEvent.isTrusted || appuisLents()) && e.timeStamp - dernier.current < delaiDappui()
    dernier.current = e.timeStamp
    if (rapproche) return
    if (aConfirmer && !arme) return setArme(true)
    setArme(false)
    geste()
  }
  return { arme, appuyer, props: { ref: bouton, onKeyDown: sansRepetition, 'data-arme': arme || undefined } }
}

/**
 * Un appui franc sur une image qu'on fait aussi tourner : un doigt qui a glissé, ou un second doigt, n'a rien touché.
 * `appui` reçoit le point visé, en pixels de l'image.
 */
export function ecouterAppuis(image: HTMLElement, appui: (x: number, y: number) => void): void {
  let depart: { id: number; x: number; y: number } | null = null
  image.addEventListener('pointerdown', (e) => {
    depart = e.isPrimary && e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null
  })
  image.addEventListener('pointermove', (e) => {
    if (depart?.id === e.pointerId && Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > (e.pointerType === 'touch' ? 16 : 8)) depart = null
  })
  image.addEventListener('pointerup', (e) => {
    const pose = depart
    depart = null
    if (!pose || pose.id !== e.pointerId) return
    const r = image.getBoundingClientRect()
    appui(e.clientX - r.x, e.clientY - r.y)
  })
}
