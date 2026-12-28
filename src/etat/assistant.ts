/**
 * La demande à Claude en cours. Elle vit au-dessus des écrans : ouvrir un des
 * circuits conseillés puis revenir ne perd pas une réponse déjà payée. Rien
 * n'est écrit sur l'appareil.
 */
import { create } from 'zustand'
import { borner } from '../domaine/demande'
import { catalogue, indexer } from '../domaine/pieces'
import { signature, type Cause, type OptionsSolveur, type Proposition } from '../domaine/solveur'
import type { Choix } from '../ia/assistant'
import type { Echec } from '../ia/comptage'
import type { Demande, Reponse } from '../solveur.worker'
import { useMagasin } from './magasin'

interface Etat {
  envie: string
  /** L'encart reste comme on l'a laissé : un refus ne doit pas se replier sur son message. */
  ouvert: boolean
  deplier: (ouvert: boolean) => void
  etape: 'saisie' | 'attente' | 'reponse'
  message: string
  choix: Choix[]
  souci: Echec | 'horsligne' | null
  ecrire: (envie: string) => void
  lancer: (cle: string) => Promise<void>
  arreter: () => void
  recommencer: () => void
}

let enCours: AbortController | null = null

/** Le solveur, dans son ouvrier à lui : celui des idées n'est pas dérangé. */
function calculer<T>(demande: Omit<Demande, 'numero'>, signal: AbortSignal): Promise<T> {
  return new Promise((finir, echouer) => {
    const ouvrier = new Worker(new URL('../solveur.worker.ts', import.meta.url), { type: 'module' })
    const fermer = () => {
      signal.removeEventListener('abort', abandonner)
      ouvrier.terminate()
    }
    const abandonner = () => {
      fermer()
      echouer(new Error('abandon'))
    }
    signal.addEventListener('abort', abandonner)
    ouvrier.onmessage = (e: MessageEvent<Reponse>) => {
      fermer()
      finir(e.data.resultat as T)
    }
    ouvrier.onerror = () => {
      fermer()
      echouer(new Error('solveur'))
    }
    ouvrier.postMessage({ ...demande, numero: 0 } satisfies Demande)
  })
}

export const useAssistant = create<Etat>()((set, get) => ({
  envie: '',
  ouvert: false,
  deplier: (ouvert) => set({ ouvert }),
  etape: 'saisie',
  message: '',
  choix: [],
  souci: null,
  ecrire: (envie) => set({ envie }),
  lancer: async (cle) => {
    const { envie, etape } = get()
    if (etape === 'attente' || envie.trim() === '') return
    const abandon = new AbortController()
    enCours = abandon
    set({ etape: 'attente', souci: null })
    const appel = navigator.onLine === false ? null : await import('../ia/assistant-appel').catch(() => null)
    if (abandon.signal.aborted) return
    if (!appel) {
      set({ etape: 'saisie', souci: 'horsligne' })
      return
    }
    const { inventaire, cotes, piece, ecartes } = useMagasin.getState()
    const cat = indexer(catalogue(cotes))
    const issue = await appel.demanderConseil(
      cle,
      { envie: envie.trim(), inventaire, pieces: catalogue(cotes) },
      async ({ espace, voulu, grand }) => {
        const demande = borner(voulu, inventaire, cat)
        const options: OptionsSolveur = {
          graine: 1,
          essais: 2500,
          nombre: 4,
          largeur: cotes.largeur,
          espace,
          // La pièce dessinée et les circuits écartés valent aussi ici.
          piece: piece ?? undefined,
          voulu: Object.keys(demande).length > 0 ? demande : undefined,
          grand,
          ecartes: ecartes.map(signature),
        }
        const lot = await calculer<Proposition[]>({ inventaire, cotes, options }, abandon.signal)
        if (lot.length > 0) return lot
        const cause = await calculer<Cause | { cause: Cause }>({ inventaire, cotes, options, diagnostic: true }, abandon.signal)
        return typeof cause === 'string' ? cause : cause.cause
      },
      abandon.signal,
    )
    if (abandon.signal.aborted) return
    if (issue.ok) set({ etape: 'reponse', message: issue.message, choix: issue.choix })
    else set({ etape: 'saisie', souci: issue.echec === 'abandon' ? null : issue.echec })
  },
  arreter: () => {
    enCours?.abort()
    enCours = null
    set({ etape: 'saisie' })
  },
  recommencer: () => set({ etape: 'saisie', message: '', choix: [], souci: null }),
}))
