import { create } from 'zustand'
import { catalogue, COTES_DEFAUT, type TypePiece } from '../domaine/pieces'
import { assainirComptage, PHOTOS_MAX, QUANTITE_MAX, type Comptage, type Echec, type ImageEnvoyee } from '../ia/comptage'
import { reduire } from '../ia/photo'

/**
 * Le comptage par photo en cours. Il vit au-dessus des écrans : changer
 * d'onglet ne perd ni les photos choisies, ni une analyse déjà payée.
 * Les photos ne restent qu'en mémoire ; seul le résultat à relire (des
 * nombres et des remarques) est mis de côté jusqu'à la fermeture de l'onglet.
 */
export const NOM_RELECTURE = 'tchoutchou-relecture'
const NOM_ENVOI = 'tchoutchou-envoi'

export interface Photo {
  id: number
  fichier: File
  apercu: string
  /** Le navigateur n'a pas su l'afficher : elle ne partira pas. */
  illisible: boolean
}

export type Souci = Echec | 'photo'

interface Relecture {
  resultat: Comptage
  quantites: Record<string, number>
}

interface EtatComptage {
  ouvert: boolean
  photos: Photo[]
  etape: 'choix' | 'attente' | 'relecture'
  souci: Souci | null
  /** Des photos en trop n'ont pas été gardées. */
  trop: boolean
  /** Nombre de fichiers écartés au dernier choix parce que ce ne sont pas des images. */
  ecartes: number
  /** Une analyse partie a été arrêtée, ou perdue par un rechargement : elle a pu être facturée. */
  interrompue: 'arret' | 'rechargement' | null
  /** Heure de départ de l'analyse en cours. */
  debut: number | null
  resultat: Comptage | null
  quantites: Record<string, number>
  /** Vrai juste après un versement dans la caisse : « Mes rails » montre alors l'annulation. */
  verse: boolean
  ouvrir: () => void
  fermer: () => void
  choisir: (fichiers: File[]) => void
  retirer: (id: number) => void
  marquerIllisible: (id: number) => void
  lancer: (cle: string, pieces: TypePiece[]) => Promise<void>
  arreter: () => void
  allerA: (etape: 'choix' | 'relecture') => void
  regler: (id: string, quantite: number) => void
  /** Le comptage est versé, ou abandonné : plus rien n'est gardé. */
  oublier: (verse: boolean) => void
  accuserVersement: () => void
}

const session = (): Storage | null => {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage
  } catch {
    return null
  }
}

function garder(r: Relecture | null) {
  try {
    if (r) session()?.setItem(NOM_RELECTURE, JSON.stringify(r))
    else session()?.removeItem(NOM_RELECTURE)
  } catch {
    // Sans stockage, la relecture ne survit pas à un rechargement : rien d'autre ne change.
  }
}

function marquerEnvoi(parti: boolean) {
  try {
    if (parti) session()?.setItem(NOM_ENVOI, '1')
    else session()?.removeItem(NOM_ENVOI)
  } catch {
    // Idem.
  }
}

function relire(): Relecture | null {
  try {
    const texte = session()?.getItem(NOM_RELECTURE)
    if (!texte) return null
    const brut: unknown = JSON.parse(texte)
    const ids = catalogue(COTES_DEFAUT).map((p) => p.id)
    const o = typeof brut === 'object' && brut !== null ? (brut as Record<string, unknown>) : {}
    const resultat = assainirComptage(o.resultat, ids)
    const corrige = assainirComptage({ quantites: o.quantites, confiances: {}, remarques: [] }, ids)
    return resultat && corrige ? { resultat, quantites: corrige.quantites } : null
  } catch {
    return null
  }
}

function envoiPerdu(): boolean {
  try {
    const perdu = session()?.getItem(NOM_ENVOI) === '1'
    session()?.removeItem(NOM_ENVOI)
    return perdu
  } catch {
    return false
  }
}

let prochain = 1
let enCours: AbortController | null = null
/** Vrai dès que la demande a quitté l'appareil. */
let parti = false
const gardee = relire()

export const useComptage = create<EtatComptage>()((set, get) => ({
  ouvert: false,
  photos: [],
  etape: 'choix',
  souci: null,
  trop: false,
  ecartes: 0,
  interrompue: envoiPerdu() ? 'rechargement' : null,
  debut: null,
  resultat: gardee?.resultat ?? null,
  quantites: gardee?.quantites ?? {},
  verse: false,
  ouvrir: () => set((s) => ({ ouvert: true, etape: s.etape === 'attente' ? 'attente' : s.resultat && s.photos.length === 0 ? 'relecture' : s.etape })),
  fermer: () => set({ ouvert: false }),
  choisir: (fichiers) =>
    set((s) => {
      const images = fichiers.filter((f) => f.type.startsWith('image/'))
      const place = PHOTOS_MAX - s.photos.length
      const nouvelles = images.slice(0, Math.max(0, place)).map((fichier) => ({ id: prochain++, fichier, apercu: URL.createObjectURL(fichier), illisible: false }))
      return { photos: [...s.photos, ...nouvelles], trop: images.length > place, ecartes: fichiers.length - images.length, souci: null, interrompue: null }
    }),
  retirer: (id) =>
    set((s) => {
      s.photos.filter((p) => p.id === id).forEach((p) => URL.revokeObjectURL(p.apercu))
      return { photos: s.photos.filter((p) => p.id !== id), trop: false, ecartes: 0, souci: null }
    }),
  marquerIllisible: (id) => set((s) => ({ photos: s.photos.map((p) => (p.id === id ? { ...p, illisible: true } : p)) })),
  lancer: async (cle, pieces) => {
    const { photos, etape } = get()
    if (etape === 'attente' || photos.length === 0 || photos.some((p) => p.illisible)) return
    const abandon = new AbortController()
    enCours = abandon
    parti = false
    set({ souci: null, interrompue: null, etape: 'attente', debut: Date.now() })
    const images: ImageEnvoyee[] = []
    try {
      // L'une après l'autre : six grandes photos décodées ensemble peuvent manquer de mémoire sur un téléphone.
      for (const p of photos) {
        images.push(await reduire(p.fichier))
        if (abandon.signal.aborted) return
      }
    } catch {
      if (!abandon.signal.aborted) set({ souci: 'photo', etape: 'choix', debut: null })
      return
    }
    marquerEnvoi(true)
    parti = true
    // Le client Anthropic est lourd : il n'est chargé que pour une analyse.
    const issue = await import('../ia/analyse').then(
      (m) => m.analyser(cle, pieces, images, abandon.signal),
      () => ({ ok: false as const, echec: 'reseau' as const }),
    )
    if (abandon.signal.aborted) return
    marquerEnvoi(false)
    if (issue.ok) {
      garder({ resultat: issue.comptage, quantites: issue.comptage.quantites })
      set({ resultat: issue.comptage, quantites: issue.comptage.quantites, etape: 'relecture', debut: null })
    } else {
      set({ souci: issue.echec === 'abandon' ? null : issue.echec, etape: 'choix', debut: null })
    }
  },
  arreter: () => {
    enCours?.abort()
    enCours = null
    marquerEnvoi(false)
    set({ etape: 'choix', debut: null, interrompue: parti ? 'arret' : null })
  },
  allerA: (etape) => set((s) => (etape === 'relecture' && !s.resultat ? {} : { etape })),
  regler: (id, quantite) =>
    set((s) => {
      if (!s.resultat) return {}
      const quantites = { ...s.quantites, [id]: Math.max(0, Math.min(QUANTITE_MAX, Math.floor(quantite))) }
      garder({ resultat: s.resultat, quantites })
      return { quantites }
    }),
  oublier: (verse) => {
    get().photos.forEach((p) => URL.revokeObjectURL(p.apercu))
    garder(null)
    set({ ouvert: false, photos: [], etape: 'choix', souci: null, trop: false, ecartes: 0, interrompue: null, resultat: null, quantites: {}, verse })
  },
  accuserVersement: () => set({ verse: false }),
}))
