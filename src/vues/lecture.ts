import { useEffect, useRef, useState } from 'react'
import { compter, type Element } from '../domaine/circuit'
import { dire, gainVoix, taire, useVoixFrancaise } from '../etat/voix'
import { combien } from './JeVeux'

/** Un peu plus lent que la parole ordinaire : on s'adresse à un petit. */
const DEBIT = 0.9

const FEMININ = /^(droite|courbe|rampe|plaque)/
const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
/** « Y » se lirait « i » : on écrit la lettre comme elle se dit. */
const enSons = (t: string) => t.replace(/\bY\b/g, 'i grec')

/** « La grande courbe », « L’aiguillage », « Le i grec à un bouton ». */
function avecArticle(id: string, nom: string): string {
  const dit = nom.startsWith('Y ') ? enSons(nom) : nom.charAt(0).toLowerCase() + nom.slice(1)
  if (/^[aeouéè]/.test(dit)) return `L’${dit}`
  return `${FEMININ.test(id) ? 'La' : 'Le'} ${dit}`
}

/** « une petite droite et 2 très petites droites » : écrit « 1 », la voix dirait « un petite droite ». */
function direQuantites(sortes: Record<string, number>): string {
  const dits = Object.entries(sortes).map(([id, n]) => enSons(combien(id, n).replace(/^1\u00a0/, FEMININ.test(id) ? 'une ' : 'un ').replace('\u00a0', ' ')))
  return dits.length > 1 ? `${dits.slice(0, -1).join(', ')} et ${dits.at(-1)}` : (dits[0] ?? '')
}

/** La consigne écrite, dite à un enfant : « Grande courbe : le train tourne à gauche. » → « La grande courbe. Le train tourne à gauche. » */
export function lireConsigne(id: string, consigne: string): string {
  const [nom, ...suite] = consigne.split(' : ')
  return `${avecArticle(id, nom ?? '')}. ${majuscule(suite.join(', '))}`
}

/** L'appui du pont a déjà son article : « Un pilier : le rail suivant ira dessus. » */
export const lireAppui = (consigne: string) => consigne.split(' : ').map(majuscule).join('. ')

export function lireEchange(posees: Element[], retirees: number): string {
  return `Tu ne l’as pas ? À la place, prends ${direQuantites(compter({ id: '', nom: '', elements: posees }))}.${retirees > 1 ? ' Ça remplace aussi le rail suivant.' : ''}`
}

export function lireBilan(manque: Record<string, number>, trous: boolean): string {
  if (Object.keys(manque).length === 0) return 'Bravo ! Toutes les pièces y sont. À toi ! Fais rouler ton vrai train.'
  return `C’est fini ! Il manque ${direQuantites(manque)}.${trous ? ' Regarde les trous sur le plan.' : ''}`
}

/**
 * Le haut-parleur du guide, éteint au départ. Allumé, il dit la phrase de l'étape, puis celle de chaque étape
 * suivante, sans jamais en superposer deux. `etape` change à chaque étape : deux rails pareils de suite se disent
 * deux fois.
 */
export function useLecture(etape: string, phrase: string) {
  const voix = useVoixFrancaise()
  // Coupées dans « Au calme » ou par « Son » : pas de bouton qui ne dirait rien. Ces réglages sont sur d'autres écrans.
  const [audible] = useState(() => gainVoix() > 0)
  const [allume, setAllume] = useState(false)
  const possible = voix && audible
  const parle = allume && possible
  const dite = useRef('')
  useEffect(() => {
    if (!parle || dite.current === etape) return
    dite.current = etape
    dire(phrase, gainVoix(), DEBIT)
  }, [parle, etape, phrase])
  useEffect(() => {
    const cachee = () => {
      if (document.hidden) taire()
    }
    document.addEventListener('visibilitychange', cachee)
    window.addEventListener('pagehide', taire)
    return () => {
      document.removeEventListener('visibilitychange', cachee)
      window.removeEventListener('pagehide', taire)
      taire()
    }
  }, [])
  const basculer = () => {
    if (parle) taire()
    else {
      // Dit pendant le geste même : un iPhone ne laisse pas parler une page qu'on n'a pas touchée.
      dite.current = etape
      dire(phrase, gainVoix(), DEBIT)
    }
    setAllume(!parle)
  }
  return { possible, parle, basculer }
}
