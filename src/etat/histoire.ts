import { ecranLu, geste, pourHistoire, profondeur, type Ecran } from '../domaine/navigation'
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

function suivre() {
  if (enRecul) return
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
  // L'atelier se quitte et s'ouvre par ses propres portes : elles rangent le brouillon comme il faut.
  if (s.atelier && !ecran.atelier) s.fermerAtelier()
  if (!s.atelier && ecran.atelier) s.ouvrirAtelier()
  useMagasin.setState({ onglet: ecran.onglet, ouvert: ecran.ouvert, montage: ecran.montage, marquage: null, dejaGarde: null })
}

export function brancherHistoire() {
  // L'entrée où l'on se trouve dit l'écran du moment ; ce qu'on avait empilé sous elle reste compté.
  window.history.replaceState(pourHistoire(ecranActuel(), ecranLu(window.history.state)?.pile ?? 0), '')
  useMagasin.subscribe(suivre)
  window.addEventListener('popstate', (e) => {
    if (enRecul) {
      enRecul = false
      window.clearTimeout(filet)
      // L'écran a pu changer encore pendant le recul : c'est lui qui a raison.
      suivre()
      return
    }
    const entree = ecranLu(e.state)
    if (entree) montrer(entree.ecran)
  })
}
