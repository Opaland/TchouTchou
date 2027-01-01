import { useEffect, useRef, useState } from 'react'
import type { Role } from '../domaine/a-deux'
import { compter, type Element } from '../domaine/circuit'
import { dire, gainVoix, taire, useGainVoix, useVoixFrancaise, voixFrancaise } from '../etat/voix'
import { combien } from './JeVeux'

/** Un peu plus lent que la parole ordinaire : on s'adresse à un petit. */
const DEBIT = 0.9

const FEMININ = /^(droite|courbe|rampe|plaque|gare)/
const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
/** « Y » se lirait « i » : on écrit la lettre comme elle se dit. */
const enSons = (t: string) => t.replace(/\bY\b/g, 'i grec')

const nomDit = (nom: string) => (nom.startsWith('Y ') ? enSons(nom) : nom.charAt(0).toLowerCase() + nom.slice(1))

const ROLE_DIT: Record<Role['id'], string> = { navigateur: 'tu lis le plan', conducteur: 'tu poses la pièce', chasseur: 'tu vérifies' }

/** À deux ou à trois, à chacun son rôle : « Lou, tu lis le plan. Max, tu poses la pièce. » Rien sans équipe. */
export const lireRoles = (roles: { role: Role; prenom: string }[]) => roles.map(({ role, prenom }) => `${prenom}, ${ROLE_DIT[role.id]}.`).join(' ')

/** « La grande courbe », « L’aiguillage », « Le i grec à un bouton ». */
export function avecArticle(id: string, nom: string): string {
  const dit = nomDit(nom)
  if (/^[aeouéè]/.test(dit)) return `L’${dit}`
  return `${FEMININ.test(id) ? 'La' : 'Le'} ${dit}`
}

/** « 1 droite longue », dit « une droite longue » : écrit « 1 », la voix dirait « un droite longue ». */
export const lireCompte = (id: string, compte: string) => enSons(compte.replace(/^1\u00a0/, FEMININ.test(id) ? 'une ' : 'un ').replace('\u00a0', ' '))

/** « une petite droite et 2 très petites droites ». */
function direQuantites(sortes: Record<string, number>): string {
  const dits = Object.entries(sortes).map(([id, n]) => lireCompte(id, combien(id, n)))
  return dits.length > 1 ? `${dits.slice(0, -1).join(', ')} et ${dits.at(-1)}` : (dits[0] ?? '')
}

/** La consigne écrite, dite à un enfant : « Grande courbe : le train tourne à gauche. » → « La grande courbe. Le train tourne à gauche. » */
export function lireConsigne(id: string, consigne: string): string {
  const [nom, ...suite] = consigne.split(' : ')
  return `${avecArticle(id, nom ?? '')}. ${majuscule(aDire(suite.join(', ')))}`
}

/** Un aiguillage ou un Y s'explique en deux phrases à l'écran ; à l'oreille, une seule suffit pour bien le poser. */
function aDire(suite: string): string {
  const branche = /La branche reste libre, du côté (gauche|droit)/.exec(suite)
  if (branche) return `tout droit, la branche à ${branche[1] === 'droit' ? 'droite' : 'gauche'}.`
  return enSons(suite.replace(/^(le bout (?:étroit|large) d’abord\.).*$/, '$1'))
}

/** La même pièce, posée pareil, une fois de plus : « Encore une grande courbe, à gauche. » */
export function lireEncore(id: string, consigne: string): string {
  const [nom, ...suite] = consigne.split(' : ')
  const reste = aDire(suite.join(', ')).replace(/^le train tourne /, '').replace(/^tout droit(, |\.$)/, '').replace(/\.$/, '')
  return `Encore ${FEMININ.test(id) ? 'une' : 'un'} ${nomDit(nom ?? '')}${reste ? `, ${reste}` : ''}.`
}

/** L'appui du pont a déjà son article : « Un pilier : le rail suivant ira dessus. » */
export const lireAppui = (consigne: string) => consigne.split(' : ').map(majuscule).join('. ')

/** `avant` : l'échange reprend le rail d'avant, déjà posé. */
export function lireEchange(posees: Element[], retirees: number, avant = false): string {
  return `Tu ne l’as pas ? ${avant ? 'Reprends le rail d’avant. ' : ''}À la place, prends ${direQuantites(compter({ id: '', nom: '', elements: posees }))}.${retirees > 1 && !avant ? ' Ça remplace aussi le rail suivant.' : ''} Puis touche le bouton rouge.`
}

/** `tunnels` : ceux qui se posent par-dessus la voie, une fois les rails montés. */
export const direAToi = (tunnels = 0) => (tunnels > 0 ? `À toi ! Pose ${tunnels > 1 ? 'les tunnels' : 'le tunnel'}, puis fais rouler ton train.` : 'À toi ! Fais rouler ton vrai train.')

/** Le plateau à préparer, pour qui ne lit pas encore (issue 63). */
export const lirePlateau = (pieces: Record<string, number>) => `Prépare ton plateau. Sors juste ces pièces : ${direQuantites(pieces)}.`

/** La fin du guide (issue 63) : le plateau était juste, une pièce qui y reste dit une erreur. Écrit et dit. */
export const direPlateau = (tunnels = 0) => `Regarde ton plateau : ${tunnels > 0 ? `il ne doit rester que ${tunnels > 1 ? 'les tunnels' : 'le tunnel'}` : 'il doit être vide'}.`

export function lireBilan(manque: Record<string, number>, trous: boolean, tunnels = 0, sansPlateau = false): string {
  if (Object.keys(manque).length === 0) return ['Bravo ! Toutes les pièces y sont.', !sansPlateau && direPlateau(tunnels), direAToi(tunnels)].filter(Boolean).join(' ')
  return `C’est fini ! Il manque ${direQuantites(manque)}.${trous ? ' Regarde les trous sur le plan.' : ''}`
}

/** La fête, dite en entier : la voix allumée, un lecteur d'écran se tait. */
export function lireFete(manque: Record<string, number>, etoile: boolean): string {
  const manquait = Object.keys(manque).length > 0 ? ` Il manquait ${direQuantites(manque)}.` : ''
  return `Bravo, tu l’as monté ! ${etoile ? 'Ton étoile est allumée.' : 'Il est rangé dans « Mes circuits ».'}${manquait}`
}

/** Une étape de mission, dite à un enfant : « Étape 1. Accroche une voiture à ta locomotive. » */
export const lireEtape = (rang: number, texte: string) => `Étape ${rang}. ${texte.replace(/\b1 voiture\b/, 'une voiture')}`

/** Seulement avec une voix de l'appareil : sans elle, le navigateur en choisirait une, peut-être en ligne. */
export function direAuPetit(phrase: string) {
  const voix = voixFrancaise()
  if (voix) dire(phrase, gainVoix(), voix, DEBIT)
}

/**
 * Le haut-parleur du guide, éteint au départ. Allumé, il dit la phrase de l'étape, puis celle de chaque étape
 * suivante, sans jamais en superposer deux. `etape` change à chaque étape : deux rails pareils de suite se disent
 * deux fois. `phrase` suit l'étape d'avant (« Encore une… ») ; `seule` se comprend sans elle : c'est elle qu'on dit
 * quand on allume, ou quand on revient d'une autre application.
 */
export function useLecture(etape: string, phrase: string, seule: string) {
  const voix = useVoixFrancaise()
  // Coupées dans « Au calme » ou par « Son » : pas de bouton qui ne dirait rien. Un autre onglet peut les changer.
  const audible = useGainVoix() > 0
  const [allume, setAllume] = useState(false)
  const possible = voix && audible
  const parle = allume && possible
  const dite = useRef('')
  useEffect(() => {
    if (!parle || dite.current === etape) return
    dite.current = etape
    direAuPetit(phrase)
  }, [parle, etape, phrase])
  // Éteinte, coupée d'un autre onglet, ou le guide quitté : la voix s'arrête au milieu de sa phrase.
  useEffect(() => {
    if (!parle) return
    window.addEventListener('pagehide', taire)
    return () => {
      window.removeEventListener('pagehide', taire)
      taire()
    }
  }, [parle])
  useEffect(() => {
    if (!parle) return
    // Au retour, on ne sait plus où l'on en était : l'étape se redit.
    const change = () => (document.hidden ? taire() : direAuPetit(seule))
    document.addEventListener('visibilitychange', change)
    return () => document.removeEventListener('visibilitychange', change)
  }, [parle, seule])
  const basculer = () => {
    if (!parle) {
      // Dit pendant le geste même : un iPhone ne laisse pas parler une page qu'on n'a pas touchée.
      dite.current = etape
      direAuPetit(seule)
    }
    setAllume(!parle)
  }
  /** Redit l'étape, si la voix est allumée. */
  const redire = () => {
    if (parle) direAuPetit(seule)
  }
  return { possible, parle, basculer, redire }
}
