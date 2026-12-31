import { create } from 'zustand'
import { TRIS, type Tri } from '../domaine/notes'
import { useRefus } from './refus'

/** L'ordre choisi pour lire les idées : il tient d'une visite à l'autre. L'ordre de départ ne laisse rien sur l'appareil. */
export const CLE_TRI = 'tchoutchou-tri-idees-v1'

/** Absent, inconnu ou abîmé : l'ordre de départ. */
export function lireTri(): Tri {
  try {
    const lu = localStorage.getItem(CLE_TRI)
    return TRIS.find((t) => t === lu) ?? 'ordre'
  } catch {
    return 'ordre'
  }
}

export const useTri = create(() => ({ tri: lireTri() }))

export function garderTri(tri: Tri) {
  useTri.setState({ tri })
  try {
    if (tri === 'ordre') localStorage.removeItem(CLE_TRI)
    else localStorage.setItem(CLE_TRI, tri)
  } catch {
    // Mémoire pleine ou refusée : l'ordre vaut pour cette visite seulement, et l'écran le dit.
    useRefus.setState({ refuse: true })
  }
}

/** L'ordre d'ici, si la dernière reprise d'une copie l'a remplacé : l'annuler le rend. */
let avantCopie: Tri | null = null
export function reprendreTri(lu?: Tri) {
  avantCopie = lu ? useTri.getState().tri : null
  if (lu) garderTri(lu)
}
export function annulerTri() {
  if (avantCopie) garderTri(avantCopie)
  avantCopie = null
}
