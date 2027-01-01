import { create } from 'zustand'
import { PRENOMS_MIN, prenomsSaisis } from '../domaine/a-deux'
import { useRefus } from './refus'

/**
 * Qui monte à deux ou à trois (issue 87). Les prénoms ne quittent pas l'appareil : ni dans la copie de secours, ni dans un
 * lien, ni dans ce qui est envoyé pour le comptage ou les conseils.
 */
export const CLE_EQUIPE = 'tchoutchou-equipe-v1'

export interface Equipe {
  prenoms: string[]
  actif: boolean
}

const PERSONNE: Equipe = { prenoms: [], actif: false }

export function lireEquipe(): Equipe {
  try {
    const d = JSON.parse(localStorage.getItem(CLE_EQUIPE) ?? 'null') as Partial<Equipe> | null
    const prenoms = prenomsSaisis(Array.isArray(d?.prenoms) ? d.prenoms : [])
    return { prenoms, actif: d?.actif === true && prenoms.length >= PRENOMS_MIN }
  } catch {
    return PERSONNE
  }
}

function ecrire(e: Equipe): void {
  try {
    if (e.prenoms.length > 0) localStorage.setItem(CLE_EQUIPE, JSON.stringify(e))
    else localStorage.removeItem(CLE_EQUIPE)
  } catch {
    // Mémoire pleine ou refusée : l'équipe vaut pour cette visite seulement, et l'écran le dit.
    useRefus.setState({ refuse: true })
  }
}

export const useEquipe = create<Equipe & { jouer: (prenoms: string[]) => void; arreter: () => void; effacer: () => void }>((set, get) => {
  const garder = (e: Equipe) => {
    set(e)
    ecrire(e)
  }
  return {
    ...(typeof window === 'undefined' ? PERSONNE : lireEquipe()),
    jouer: (prenoms) => garder({ prenoms: prenomsSaisis(prenoms), actif: prenomsSaisis(prenoms).length >= PRENOMS_MIN }),
    arreter: () => garder({ prenoms: get().prenoms, actif: false }),
    effacer: () => garder(PERSONNE),
  }
})

// Effacés ou changés dans un autre onglet : celui-ci suit, sinon il les réécrirait (issue 1090).
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key === CLE_EQUIPE || e.key === null) useEquipe.setState(lireEquipe())
  })
