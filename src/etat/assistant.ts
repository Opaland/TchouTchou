/**
 * La demande à Claude en cours. Elle vit au-dessus des écrans : ouvrir un des
 * circuits conseillés puis revenir ne perd pas une réponse déjà payée. Seule
 * l'envie est mise de côté, dans cet onglet et le temps de l'attente : une page
 * rechargée peut alors dire la demande perdue, et la rendre à écrire.
 */
import { create } from 'zustand'
import { borner } from '../domaine/demande'
import { catalogue, indexer } from '../domaine/pieces'
import { formesMontees } from '../domaine/montes'
import { signature, type Cause, type OptionsSolveur, type Proposition } from '../domaine/solveur'
import { ENVIE_MAX, type Choix } from '../ia/assistant'
import { texteSain, type Echec } from '../ia/comptage'
import type { Demande, Reponse } from '../solveur.worker'
import { direQuOnAttend, siAttendueAilleurs } from './autreFenetre'
import { retenirLaPage } from './avantDePartir'
import { useCle } from './cle'
import { compacter, relire } from './lot'
import { useMagasin } from './magasin'

interface Etat {
  envie: string
  /** L'encart reste comme on l'a laissé : un refus ne doit pas se replier sur son message. */
  ouvert: boolean
  deplier: (ouvert: boolean) => void
  etape: 'saisie' | 'attente' | 'reponse'
  message: string
  choix: Choix[]
  souci: Echec | 'horsligne' | 'perime' | null
  /** Une demande partie a été perdue par un rechargement : elle a pu être facturée. */
  perdue: boolean
  /** On est parti saisir une clé pour demander à Claude : Réglages propose d'en revenir. */
  attendCle: boolean
  /** En revenant, l'encart, tout en bas des idées, vient sous les yeux une fois. */
  viser: boolean
  chercherCle: () => void
  revenirDeLaCle: () => void
  ecrire: (envie: string) => void
  lancer: (cle: string) => Promise<void>
  arreter: () => void
  recommencer: () => void
  revoir: () => void
  /** L'encart s'ouvre sur l'envie perdue. Elle reste de côté : aller chercher sa clé peut encore recharger la page. */
  reprendre: () => void
  /** « Compris » : l'avis ne reviendra plus. */
  accuserPerte: () => void
}

const NOM_ENVOI = 'tchoutchou-envoi-claude'

/** L'envie de la demande en route, ou rien. */
let seTaire = () => undefined as void
function marquerEnvoi(envie: string | null) {
  seTaire()
  seTaire = envie === null ? () => undefined : direQuOnAttend(NOM_ENVOI, envie)
  try {
    if (envie === null) window.sessionStorage.removeItem(NOM_ENVOI)
    else window.sessionStorage.setItem(NOM_ENVOI, envie)
  } catch {
    // Sans stockage, un rechargement perd la demande sans pouvoir le dire : rien d'autre ne change.
  }
}

/** L'envie qu'attendait une page d'avant, quand elle s'est fermée. La marque reste jusqu'à la demande suivante, ou « Compris ». */
function envoiPerdu(): string | null {
  try {
    return window.sessionStorage.getItem(NOM_ENVOI)?.slice(0, ENVIE_MAX) ?? null
  } catch {
    return null
  }
}

/** Les conseils reçus, tant que l'onglet reste ouvert : ils sont payés, un rechargement ne les perd pas. */
const NOM_CONSEILS = 'tchoutchou-conseils-claude'

/** Des conseils ne valent que pour la caisse, les mesures et la pièce qui ont servi à les chercher. */
const donnees = (s: ReturnType<typeof useMagasin.getState>) => JSON.stringify([s.inventaire, s.cotes, s.piece, s.ecartes, s.neufs])

function garderConseils(conseils: { message: string; choix: Choix[] } | null) {
  try {
    const lot = conseils && compacter(conseils.choix.map((c) => c.proposition))
    if (!conseils || !lot) window.sessionStorage.removeItem(NOM_CONSEILS)
    else window.sessionStorage.setItem(NOM_CONSEILS, JSON.stringify({ message: conseils.message, lot, pourquoi: conseils.choix.map((c) => c.pourquoi), pour: donnees(useMagasin.getState()) }))
  } catch {
    // Sans stockage, un rechargement perd les conseils : rien d'autre ne change.
  }
}

/** Les conseils d'avant le rechargement ; rien s'ils sont abîmés ou s'ils valaient pour une autre caisse. */
function relireConseils(): { message: string; choix: Choix[] } | null {
  try {
    const o = JSON.parse(window.sessionStorage.getItem(NOM_CONSEILS) ?? 'null') as { message?: unknown; lot?: unknown; pourquoi?: unknown; pour?: unknown } | null
    const message = texteSain(o?.message, 500)
    if (!o || !message || o.pour !== donnees(useMagasin.getState()) || !Array.isArray(o.pourquoi)) return null
    const lot = Array.isArray(o.lot) && o.lot.length === 0 ? [] : relire(o.lot)
    const raisons = o.pourquoi as unknown[]
    return lot && { message, choix: lot.map((proposition, i) => ({ proposition, pourquoi: texteSain(raisons[i]) ?? '' })) }
  } catch {
    return null
  }
}

const perdue = envoiPerdu()
const conseils = relireConseils()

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
    if (signal.aborted) return abandonner()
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
  envie: perdue ?? '',
  // Les conseils retrouvés se voient : l'encart était ouvert quand ils sont arrivés.
  ouvert: conseils !== null && perdue === null,
  deplier: (ouvert) => set({ ouvert }),
  etape: conseils && perdue === null ? 'reponse' : 'saisie',
  message: conseils?.message ?? '',
  choix: conseils?.choix ?? [],
  souci: null,
  perdue: perdue !== null,
  attendCle: false,
  viser: false,
  chercherCle: () => set({ attendCle: true }),
  revenirDeLaCle: () => set({ attendCle: false, ouvert: true, viser: true }),
  ecrire: (envie) => set({ envie }),
  lancer: async (cle) => {
    const { envie, etape } = get()
    if (etape === 'attente' || envie.trim() === '') return
    const abandon = new AbortController()
    enCours = abandon
    set({ etape: 'attente', souci: null, perdue: false })
    const appel = navigator.onLine === false ? null : await import('../ia/assistant-appel').catch(() => null)
    if (abandon.signal.aborted) return
    if (!appel) {
      set({ etape: 'saisie', souci: navigator.onLine === false ? 'horsligne' : 'perime' })
      return
    }
    const { inventaire, cotes, piece, ecartes, neufs, favoris, montesRetires } = useMagasin.getState()
    const cat = indexer(catalogue(cotes))
    marquerEnvoi(envie)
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
          montes: neufs ? formesMontees(favoris, montesRetires) : [],
        }
        const lot = await calculer<Proposition[]>({ inventaire, cotes, options }, abandon.signal)
        if (lot.length > 0) return { trouve: lot, retenu: demande }
        const cause = await calculer<Cause | { cause: Cause }>({ inventaire, cotes, options, diagnostic: true }, abandon.signal)
        return { trouve: typeof cause === 'string' ? cause : cause.cause, retenu: demande }
      },
      abandon.signal,
    )
    if (abandon.signal.aborted) return
    if (issue.ok || (issue.echec !== 'reseau' && issue.echec !== 'abandon')) marquerEnvoi(null)
    // Comme au comptage : une page qui se recharge coupe la demande, et cela ressemble à une panne de réseau. La
    // marque reste un instant, pour la page suivante ; si celle-ci est encore là, c'était une panne, déjà dite.
    else window.setTimeout(() => enCours === abandon && marquerEnvoi(null), 1000)
    if (issue.ok) {
      garderConseils(issue)
      set({ etape: 'reponse', message: issue.message, choix: issue.choix })
    } else set({ etape: 'saisie', souci: issue.echec === 'abandon' ? null : issue.echec })
  },
  arreter: () => {
    enCours?.abort()
    enCours = null
    marquerEnvoi(null)
    set({ etape: 'saisie' })
  },
  // Les conseils sont payés : une autre envie les garde de côté jusqu'à la réponse suivante.
  recommencer: () => set({ etape: 'saisie', souci: null }),
  reprendre: () => set({ perdue: false, ouvert: true }),
  accuserPerte: () => {
    marquerEnvoi(null)
    set({ perdue: false })
  },
  revoir: () => set((s) => (s.message ? { etape: 'reponse', souci: null } : {})),
}))

if (perdue !== null)
  siAttendueAilleurs(NOM_ENVOI, perdue, () => {
    const { perdue: dite, envie } = useAssistant.getState()
    // On a déjà répondu à l'avis, ou relancé : rien à défaire.
    if (!dite) return
    marquerEnvoi(null)
    useAssistant.setState({ perdue: false, envie: envie === perdue ? '' : envie })
  })

// Une clé effacée ou changée, ici ou dans un autre onglet, ne paie plus rien.
useCle.subscribe((s, avant) => {
  if (s.cle !== avant.cle && useAssistant.getState().etape === 'attente') useAssistant.getState().arreter()
})

// Parti de Réglages par le menu, on ne cherche plus sa clé pour Claude : le bouton pour en revenir ne reste pas.
useMagasin.subscribe((s, avant) => {
  if (avant.onglet === 'reglages' && s.onglet !== 'reglages' && useAssistant.getState().attendCle) useAssistant.setState({ attendCle: false })
})

// Des conseils donnés pour une autre caisse ou une autre pièce ne se monteraient peut-être plus.
// On compare le contenu : la même caisse relue d'un autre onglet ne retire rien.
useMagasin.subscribe((s, avant) => {
  if (donnees(s) === donnees(avant)) return
  if (useAssistant.getState().etape === 'attente') useAssistant.getState().arreter()
  garderConseils(null)
  useAssistant.setState({ etape: 'saisie', message: '', choix: [] })
})

retenirLaPage(() => useAssistant.getState().etape === 'attente', useAssistant.subscribe)
