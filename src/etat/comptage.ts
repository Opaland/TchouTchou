import { create } from 'zustand'
import { direQuOnAttend, siAttendueAilleurs } from './autreFenetre'
import { retenirLaPage } from './avantDePartir'
import { catalogue, COTES_DEFAUT, type Inventaire, type TypePiece } from '../domaine/pieces'
import { assainirComptage, PHOTOS_MAX, QUANTITE_MAX, type Comptage, type Echec, type ImageEnvoyee } from '../ia/comptage'
import { reduire } from '../ia/photo'

/**
 * Le comptage par photo en cours. Il vit au-dessus des écrans : changer
 * d'onglet ne perd ni les photos choisies, ni une analyse déjà payée.
 * Les photos ne restent qu'en mémoire ; seul le résultat à relire (des
 * nombres et des remarques) est mis de côté jusqu'à la fermeture de l'onglet.
 * Un comptage versé dans la caisse reste de côté tant que ce versement peut
 * s'annuler : l'annuler rend le comptage à relire, il a été payé.
 */
export const NOM_RELECTURE = 'tchoutchou-relecture'
export const NOM_VERSE = 'tchoutchou-verse'
const NOM_ENVOI = 'tchoutchou-envoi'

export interface Photo {
  id: number
  fichier: File
  apercu: string
  /** Le navigateur n'a pas su l'afficher : elle ne partira pas. */
  illisible: boolean
}

/** « horsligne » : on sait que rien n'est parti. « reseau » : la connexion a lâché en route, on ne le sait pas. */
export type Souci = Echec | 'photo' | 'horsligne' | 'perime'

interface Relecture {
  resultat: Comptage
  quantites: Record<string, number>
}

/** Un comptage versé, et la caisse telle qu'elle était juste avant : c'est à elle qu'on reconnaît son annulation. */
export interface Verse extends Relecture {
  avant: Inventaire
  /** Le numéro de la caisse où il a été versé : regarder une autre caisse ne le fait pas oublier. */
  caisse?: number
}

/** Deux caisses au même contenu, quel que soit l'ordre des pièces ; une pièce à zéro vaut une pièce absente. */
export function memeCaisse(a: Inventaire | null, b: Inventaire | null): boolean {
  if (!a || !b) return false
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((id) => (a[id] ?? 0) === (b[id] ?? 0))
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
  /** La demande a quitté l'appareil : avant, arrêter ne coûte rien. */
  parti: boolean
  /** Heure de départ de l'analyse en cours. */
  debut: number | null
  resultat: Comptage | null
  quantites: Record<string, number>
  /** Vrai juste après un versement dans la caisse : « Mes rails » montre alors l'annulation. */
  verse: boolean
  /** Le dernier comptage versé, tant que son versement peut s'annuler. */
  versee: Verse | null
  ouvrir: () => void
  fermer: () => void
  choisir: (fichiers: File[]) => void
  retirer: (id: number) => void
  marquerIllisible: (id: number) => void
  lancer: (cle: string, pieces: TypePiece[]) => Promise<void>
  arreter: () => void
  allerA: (etape: 'choix' | 'relecture') => void
  regler: (id: string, quantite: number) => void
  /** Le comptage est abandonné : plus rien n'est gardé. */
  oublier: () => void
  /** Le comptage vient d'être versé dans la caisse, qui valait `avant` : il reste de côté tant que cela peut s'annuler. */
  verser: (avant: Inventaire, caisse?: number) => void
  /** Le versement est annulé : le comptage attend de nouveau d'être relu. */
  rendre: () => void
  /** Le versement ne peut plus s'annuler : le comptage versé n'est plus gardé. */
  lacherVerse: () => void
  accuserVersement: () => void
  /** « Compris » : l'analyse perdue par un rechargement ne se dit plus. */
  accuserPerte: () => void
  /** On sait déjà qu'il n'y a pas de réseau : on le dit avant de parler de payer. */
  signalerHorsLigne: () => void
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

function garderVerse(v: Verse | null) {
  try {
    if (v) session()?.setItem(NOM_VERSE, JSON.stringify(v))
    else session()?.removeItem(NOM_VERSE)
  } catch {
    // Sans stockage, l'annulation rend la caisse mais pas le comptage après un rechargement.
  }
}

let seTaire = () => undefined as void
function marquerEnvoi(parti: boolean) {
  seTaire()
  // Chaque envoi a sa marque : une autre fenêtre qui en attend un autre ne passe pas pour celle-ci.
  const envoi = `${Date.now()}-${Math.random()}`
  seTaire = parti ? direQuOnAttend(NOM_ENVOI, envoi) : () => undefined
  try {
    if (parti) session()?.setItem(NOM_ENVOI, envoi)
    else session()?.removeItem(NOM_ENVOI)
  } catch {
    // Idem.
  }
}

function relire(nom: string): Verse | null {
  try {
    const texte = session()?.getItem(nom)
    if (!texte) return null
    const brut: unknown = JSON.parse(texte)
    const ids = catalogue(COTES_DEFAUT).map((p) => p.id)
    const o = typeof brut === 'object' && brut !== null ? (brut as Record<string, unknown>) : {}
    const resultat = assainirComptage(o.resultat, ids)
    const nombres = (v: unknown) => assainirComptage({ quantites: v, confiances: {}, remarques: [] }, ids)?.quantites
    const quantites = nombres(o.quantites)
    return resultat && quantites ? { resultat, quantites, avant: nombres(o.avant) ?? {}, ...(typeof o.caisse === 'number' ? { caisse: o.caisse } : {}) } : null
  } catch {
    return null
  }
}

/** La marque reste jusqu'à « Compris », ou au comptage suivant : rechargée deux fois, la page le dit encore. */
function envoiPerdu(): string | null {
  try {
    return session()?.getItem(NOM_ENVOI) ?? null
  } catch {
    return null
  }
}

/** L'écran de comptage refermé, sans photo ni résultat. */
const VIDE = { ouvert: false, photos: [], etape: 'choix' as const, souci: null, trop: false, ecartes: 0, interrompue: null, parti: false, resultat: null, quantites: {}, verse: false }

let prochain = 1
let enCours: AbortController | null = null
const perdu = envoiPerdu()
const gardee = relire(NOM_RELECTURE)
const verseeGardee = relire(NOM_VERSE)

export const useComptage = create<EtatComptage>()((set, get) => ({
  parti: false,
  ouvert: false,
  photos: [],
  etape: 'choix',
  souci: null,
  trop: false,
  ecartes: 0,
  interrompue: perdu ? 'rechargement' : null,
  debut: null,
  resultat: gardee?.resultat ?? null,
  quantites: gardee?.quantites ?? {},
  verse: false,
  versee: verseeGardee,
  ouvrir: () => set((s) => ({ ouvert: true, etape: s.etape === 'attente' ? 'attente' : s.resultat && s.photos.length === 0 ? 'relecture' : s.etape })),
  fermer: () => set({ ouvert: false }),
  choisir: (fichiers) => {
    // Une nouvelle photo efface l'avis de l'analyse perdue : sa marque part avec lui.
    if (get().interrompue === 'rechargement') marquerEnvoi(false)
    set((s) => {
      const images = fichiers.filter((f) => f.type.startsWith('image/'))
      const place = PHOTOS_MAX - s.photos.length
      const nouvelles = images.slice(0, Math.max(0, place)).map((fichier) => ({ id: prochain++, fichier, apercu: URL.createObjectURL(fichier), illisible: false }))
      return { photos: [...s.photos, ...nouvelles], trop: images.length > place, ecartes: fichiers.length - images.length, souci: null, interrompue: null }
    })
  },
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
    marquerEnvoi(false)
    set({ souci: null, interrompue: null, parti: false, etape: 'attente', debut: Date.now() })
    const images: ImageEnvoyee[] = []
    let enMain = photos[0]!
    try {
      // L'une après l'autre : six grandes photos décodées ensemble peuvent manquer de mémoire sur un téléphone.
      for (const p of photos) {
        enMain = p
        images.push(await reduire(p.fichier))
        if (abandon.signal.aborted) return
      }
    } catch {
      if (abandon.signal.aborted) return
      // Avec six photos, on ne devine pas laquelle : elle est marquée.
      get().marquerIllisible(enMain.id)
      set({ souci: 'photo', etape: 'choix', debut: null })
      return
    }
    // Le client Anthropic est lourd : il n'est chargé que pour une analyse. Sans lui, ou sans réseau, rien ne part.
    const analyse = typeof navigator !== 'undefined' && navigator.onLine === false ? null : await import('../ia/analyse').catch(() => null)
    if (abandon.signal.aborted) return
    if (!analyse) {
      // En ligne mais introuvable : une mise à jour a retiré ce fichier sous cet onglet.
      set({ souci: navigator.onLine === false ? 'horsligne' : 'perime', etape: 'choix', debut: null })
      return
    }
    marquerEnvoi(true)
    set({ parti: true })
    const issue = await analyse.analyser(cle, pieces, images, abandon.signal)
    if (abandon.signal.aborted) return
    // Seule une coupure ressemble à un rechargement : une clé refusée ou un compte sans crédit n'ont rien perdu.
    if (issue.ok || (issue.echec !== 'reseau' && issue.echec !== 'abandon')) marquerEnvoi(false)
    // Une page qui se recharge coupe la demande, et cela ressemble à une panne de réseau : la marque reste un instant,
    // pour que la page suivante dise l'analyse perdue. Si celle-ci est encore là, c'était bien une panne : on l'efface.
    else window.setTimeout(() => enCours === abandon && marquerEnvoi(false), 1000)
    if (issue.ok) {
      garder({ resultat: issue.comptage, quantites: issue.comptage.quantites })
      // Un nouveau comptage prend la place : l'ancien, versé, ne pourra plus être rendu par-dessus.
      garderVerse(null)
      set({ versee: null, resultat: issue.comptage, quantites: issue.comptage.quantites, etape: 'relecture', debut: null })
    } else {
      set({ souci: issue.echec === 'abandon' ? null : issue.echec, etape: 'choix', debut: null })
    }
  },
  arreter: () => {
    enCours?.abort()
    enCours = null
    marquerEnvoi(false)
    set({ etape: 'choix', debut: null, interrompue: get().parti ? 'arret' : null })
  },
  allerA: (etape) => set((s) => (etape === 'relecture' && !s.resultat ? {} : { etape })),
  regler: (id, quantite) =>
    set((s) => {
      if (!s.resultat) return {}
      const quantites = { ...s.quantites, [id]: Math.max(0, Math.min(QUANTITE_MAX, Math.floor(quantite))) }
      garder({ resultat: s.resultat, quantites })
      return { quantites }
    }),
  oublier: () => {
    get().photos.forEach((p) => URL.revokeObjectURL(p.apercu))
    garder(null)
    // L'avis d'une analyse perdue part avec le comptage : sa marque aussi.
    marquerEnvoi(false)
    set({ ...VIDE })
  },
  verser: (avant, caisse) => {
    const { resultat, quantites, photos } = get()
    if (!resultat) return
    photos.forEach((p) => URL.revokeObjectURL(p.apercu))
    const versee = { resultat, quantites, avant, caisse }
    garder(null)
    marquerEnvoi(false)
    garderVerse(versee)
    set({ ...VIDE, verse: true, versee })
  },
  rendre: () => {
    const { versee, resultat } = get()
    if (!versee) return
    garderVerse(null)
    if (resultat) {
      set({ versee: null })
      return
    }
    garder({ resultat: versee.resultat, quantites: versee.quantites })
    set({ versee: null, resultat: versee.resultat, quantites: versee.quantites, etape: 'choix' })
  },
  lacherVerse: () => {
    if (!get().versee) return
    garderVerse(null)
    set({ versee: null })
  },
  accuserVersement: () => set({ verse: false }),
  accuserPerte: () => {
    marquerEnvoi(false)
    set({ interrompue: null })
  },
  signalerHorsLigne: () => set({ souci: 'horsligne' }),
}))

if (perdu)
  siAttendueAilleurs(NOM_ENVOI, perdu, () => {
    if (useComptage.getState().interrompue === 'rechargement') useComptage.getState().accuserPerte()
  })

retenirLaPage(() => useComptage.getState().etape === 'attente' || useComptage.getState().photos.length > 0, useComptage.subscribe)
