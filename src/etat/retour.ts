import { useEffect, useLayoutEffect, useRef } from 'react'

/**
 * Le bouton « retour » du téléphone (ou du navigateur) referme l'écran ouvert par-dessus les
 * onglets : la fiche d'un circuit, le guide de montage, l'atelier, « Ma pièce », le comptage par
 * photos. Sans cela il quittait l'application, montage en cours compris.
 *
 * Chaque écran ouvert s'inscrit dans une pile. L'historique du navigateur porte, dans l'état de
 * chaque entrée, la hauteur de pile qu'elle représente (`tchou`). Les deux sont tenus d'accord :
 * un écran qui s'ouvre ajoute une entrée, un écran refermé par son bouton en retire une, et un
 * « retour » referme les écrans au-dessus de la hauteur retrouvée.
 */
interface Ecran {
  fermer: () => void
}

const pile: Ecran[] = []
/** Un recul demandé par nous est en route : son `popstate` n'est pas un geste de la personne. */
let enAttente = false
let delai: number | undefined

function hauteur(): number {
  const etat = window.history.state as { tchou?: unknown } | null
  const n = etat?.tchou
  return typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : 0
}

/**
 * Met l'historique d'accord avec les écrans ouverts. L'application l'appelle une fois au démarrage :
 * après un rechargement, l'entrée courante peut annoncer un écran qui n'est plus ouvert.
 */
export function accorder() {
  if (enAttente) return
  const ici = hauteur()
  if (pile.length > ici) {
    // Un circuit reçu par lien : l'adresse du lien monte avec la fiche. L'entrée du dessous la perd,
    // sinon y revenir (par « Retour aux circuits » comme par le bouton du téléphone) rouvrirait le circuit.
    const adresse = window.location.href
    if (ici === 0 && window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    for (let n = ici + 1; n <= pile.length; n++) window.history.pushState({ tchou: n }, '', adresse)
  } else if (pile.length < ici) {
    enAttente = true
    window.history.go(pile.length - ici)
    // Si l'historique ne peut pas reculer d'autant (onglet restauré), aucun `popstate` ne vient :
    // on ne reste pas sourd au bouton « retour », l'entrée courante prend la bonne hauteur.
    delai = window.setTimeout(() => {
      enAttente = false
      if (hauteur() > pile.length) window.history.replaceState(pile.length > 0 ? { tchou: pile.length } : null, '')
      accorder()
    }, 1000)
  }
}

let prevu = false
/**
 * Accorde une seule fois, quand tous les écrans du même affichage se sont inscrits ou retirés : une
 * fiche qui en remplace une autre ne fait pas reculer puis avancer l'historique pour rien.
 */
function planifier() {
  if (prevu) return
  prevu = true
  queueMicrotask(() => {
    prevu = false
    accorder()
  })
}

function surRetour() {
  if (enAttente) {
    enAttente = false
    window.clearTimeout(delai)
    accorder()
    return
  }
  const cible = hauteur()
  // Un autre lien de circuit vient d'être ouvert par-dessus (le navigateur l'annonce comme un
  // déplacement dans l'historique) : ce n'est pas un retour. Une entrée de hauteur 0 où l'on
  // revient ne porte jamais de lien : `accorder` le lui retire quand la fiche s'ouvre.
  if (cible === 0 && /[#&](circuit|caisse)=/.test(window.location.hash)) return
  while (pile.length > cible) pile.pop()!.fermer()
  // « Suivant » après un retour : l'écran n'est plus là, on revient où l'application en est.
  accorder()
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', surRetour)
  // Chaque écran s'ouvre par le haut : le navigateur ne doit pas remettre, à chaque entrée
  // d'historique retirée, le défilement de l'écran d'avant.
  window.history.scrollRestoration = 'manual'
}

/** Tant que `actif` est vrai, cet écran est ouvert : le bouton « retour » appelle `fermer` au lieu de quitter. */
export function useRetour(actif: boolean, fermer: () => void) {
  const dernier = useRef(fermer)
  useEffect(() => {
    dernier.current = fermer
  })
  // Avant que l'écran soit peint : un « retour » appuyé aussitôt le trouve déjà inscrit.
  useLayoutEffect(() => {
    if (!actif) return
    const ecran: Ecran = { fermer: () => dernier.current() }
    pile.push(ecran)
    planifier()
    return () => {
      const i = pile.indexOf(ecran)
      if (i >= 0) pile.splice(i, 1)
      planifier()
    }
  }, [actif])
}
