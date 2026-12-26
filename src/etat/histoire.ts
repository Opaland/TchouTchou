import { ecranLu, geste, pourHistoire, profondeur, type Ecran } from '../domaine/navigation'
import { depuisFragment, encoder } from '../domaine/partage'
import { useMagasin } from './magasin'

/**
 * L'écran suit l'historique du navigateur : le bouton retour du téléphone referme le guide de
 * montage, puis le circuit, au lieu de quitter l'application. Un rechargement, lui, repart des
 * onglets comme une relance : le montage commencé se reprend par son bandeau (`Reprise`).
 */

const ecranActuel = (): Ecran => {
  const { onglet, ouvert, atelier, montage } = useMagasin.getState()
  return { onglet, ouvert, atelier, montage }
}

/** Vrai pendant qu'on recule soi-même dans l'historique : le « retour » qui en résulte n'est pas un geste de l'utilisateur. */
let enRecul = false
let filet: number | undefined

/** Vrai pendant qu'on applique une entrée de l'historique : l'écran passe par des états qui ne sont pas à écrire. */
let enMontre = false

function suivre() {
  if (enRecul || enMontre) return
  const entree = ecranLu(window.history.state)
  const ecran = ecranActuel()
  const g = geste(entree, ecran)
  if (g.type === 'rien') return
  if (g.type === 'empiler') {
    let pile = entree?.pile ?? 0
    // Le guide rouvert d'un coup depuis les onglets (« Reprendre le montage ») : la fiche du circuit
    // s'empile aussi, pour que le retour referme le guide sur elle et non sur le vide.
    if (ecran.montage && profondeur(ecran) - (entree ? profondeur(entree.ecran) : 0) === 2) {
      window.history.pushState(pourHistoire({ ...ecran, montage: false }, ++pile), '')
    }
    window.history.pushState(pourHistoire(ecran, pile + 1), '')
  }
  else if (g.type === 'remplacer') window.history.replaceState(pourHistoire(ecran, entree?.pile ?? 0), '')
  else {
    enRecul = true
    window.history.go(-g.pas)
    // Si le navigateur ne recule pas (historique vidé sous nos pieds), on ne reste pas sourd.
    filet = window.setTimeout(() => {
      enRecul = false
      const la = ecranLu(window.history.state)
      window.history.replaceState(pourHistoire(ecranActuel(), la?.pile ?? 0), '')
    }, 1000)
  }
}

/** Le bouton retour ou avance a été touché : l'écran devient celui de l'entrée où l'on arrive. */
function montrer(ecran: Ecran) {
  const s = useMagasin.getState()
  enMontre = true
  try {
    // L'atelier se quitte et s'ouvre par ses propres portes : elles rangent le brouillon comme il faut.
    if (s.atelier && !ecran.atelier) s.fermerAtelier()
    if (!s.atelier && ecran.atelier) s.ouvrirAtelier()
    useMagasin.setState({ onglet: ecran.onglet, ouvert: ecran.ouvert, montage: ecran.montage, marquage: null, dejaGarde: null })
  } finally {
    enMontre = false
  }
}

/**
 * En reculant, on peut retomber sur l'entrée d'un lien reçu alors que l'écran montre autre chose
 * (le circuit retouché puis gardé) : l'adresse ne doit pas garder l'ancien lien, un rechargement le rouvrirait.
 */
function oublierLienPerime() {
  if (!/[#&]circuit=/.test(window.location.hash)) return
  const lien = depuisFragment(window.location.hash)
  const { ouvert } = useMagasin.getState()
  if (lien && ouvert && encoder(lien) === encoder(ouvert)) return
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
}

export function brancherHistoire() {
  useMagasin.subscribe(suivre)
  window.addEventListener('popstate', (e) => {
    if (enRecul) {
      enRecul = false
      window.clearTimeout(filet)
      // L'écran a pu changer encore pendant le recul : c'est lui qui a raison.
      suivre()
      oublierLienPerime()
      return
    }
    const entree = ecranLu(e.state)
    if (entree) montrer(entree.ecran)
  })
  // Après un rechargement, l'application repart des onglets alors que l'historique est resté sur la
  // fiche ou le guide : on recule d'autant, sinon le premier « retour » rouvrirait ce qu'on a fermé.
  suivre()
}
