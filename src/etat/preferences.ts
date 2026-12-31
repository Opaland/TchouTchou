import { estMeteo, type Meteo } from '../jeu/ambiance'
import { useRefus } from './refus'
import { lireMelodie, type Melodie } from '../domaine/melodie'
import { locomotive, MODELE_DEFAUT, type ModeleLoco } from '../domaine/locomotives'
import { objet, preserverAvant } from './decote'

/** Ce qu'on dose à part dans « Au calme ». */
export type Famille = 'train' | 'voix' | 'ambiance'
export type Volume = 'normal' | 'doux' | 'coupe'
/** Le gain de chaque choix : « doux » perd environ 9 dB. */
export const GAINS: Record<Volume, number> = { normal: 1, doux: 0.35, coupe: 0 }

/**
 * Réglages du train gardés sur l'appareil, à part de la caisse et des favoris :
 * le son, la locomotive choisie, le jour ou la nuit, et ce qu'on a mis au calme.
 */
export interface PreferencesTrain {
  son: boolean
  modele: ModeleLoco
  nuit: boolean
  /** Le volume de chaque famille de sons. */
  volumes: Record<Famille, Volume>
  /** Les mouvements du train, un par un. « Moins d'animations », sur l'appareil, les arrête tous. */
  penche: boolean
  secousses: boolean
  fumee: boolean
  /** La « vue douce » depuis la locomotive ; absent tant que personne n'a choisi : l'appareil décide. */
  vueDouce?: boolean
  /** Dans la locomotive : le poste de conduite à la place des trois boutons. */
  pupitre: boolean
  /** Les clochettes le long de la voie ; `null` tant que personne ne les a ouvertes. */
  melodie: Melodie | null
  /** Les derniers airs dessinés à la main, le plus récent d'abord : on y revient après en avoir écouté un autre. */
  mesAirs: Melodie[]
  /** Le temps qu'il fait dans la nouvelle vue « En relief » ; sans choix, il fait beau. */
  meteo?: Meteo
}

export const CLE_TRAIN = 'tchoutchou-train-v1'
/** Combien d'airs dessinés on garde. */
export const MES_AIRS = 3

const DEFAUT: PreferencesTrain = { son: true, modele: MODELE_DEFAUT, nuit: false, volumes: { train: 'normal', voix: 'normal', ambiance: 'normal' }, penche: true, secousses: true, fumee: true, pupitre: false, melodie: null, mesAirs: [] }

/** Avant « Au calme », seule l'ambiance se réglait, par une case : décochée, elle reste coupée. */
function lireVolumes(brut: unknown, ambiance: unknown): Record<Famille, Volume> {
  const d = (typeof brut === 'object' && brut !== null ? brut : {}) as Record<string, unknown>
  const lire = (v: unknown, sinon: Volume): Volume => (typeof v === 'string' && Object.hasOwn(GAINS, v) ? (v as Volume) : sinon)
  return { train: lire(d.train, 'normal'), voix: lire(d.voix, 'normal'), ambiance: lire(d.ambiance, ambiance === false ? 'coupe' : 'normal') }
}

export function lirePreferences(): PreferencesTrain {
  try {
    const brut: unknown = JSON.parse(localStorage.getItem(CLE_TRAIN) ?? 'null')
    if (typeof brut !== 'object' || brut === null) return { ...DEFAUT }
    const d = brut as Record<string, unknown>
    // `locomotive` reconnaît aussi les noms d'avant (« rapide »).
    return {
      son: typeof d.son === 'boolean' ? d.son : DEFAUT.son,
      modele: locomotive(typeof d.modele === 'string' ? d.modele : null).id,
      nuit: typeof d.nuit === 'boolean' ? d.nuit : DEFAUT.nuit,
      volumes: lireVolumes(d.volumes, d.ambiance),
      penche: typeof d.penche === 'boolean' ? d.penche : DEFAUT.penche,
      secousses: typeof d.secousses === 'boolean' ? d.secousses : DEFAUT.secousses,
      fumee: typeof d.fumee === 'boolean' ? d.fumee : DEFAUT.fumee,
      ...(typeof d.vueDouce === 'boolean' && { vueDouce: d.vueDouce }),
      ...(estMeteo(d.meteo) && { meteo: d.meteo }),
      pupitre: typeof d.pupitre === 'boolean' ? d.pupitre : DEFAUT.pupitre,
      melodie: lireMelodie(d.melodie),
      mesAirs: (Array.isArray(d.mesAirs) ? d.mesAirs : []).map(lireMelodie).filter((m) => m !== null).slice(0, MES_AIRS),
    }
  } catch {
    // Stockage refusé ou contenu abîmé : on repart des réglages de départ.
    return { ...DEFAUT }
  }
}

/** Des réglages ou des airs que la relecture laisserait en route. Un champ absent, ou d'avant, n'est pas perdu. */
function preferencesPerdues(brut: unknown): boolean {
  const d = objet(brut)
  if (!d) return true
  if (['son', 'nuit', 'penche', 'secousses', 'fumee', 'vueDouce', 'pupitre'].some((c) => d[c] !== undefined && typeof d[c] !== 'boolean')) return true
  if (d.volumes !== undefined && !objet(d.volumes)) return true
  if (d.melodie !== undefined && d.melodie !== null && !lireMelodie(d.melodie)) return true
  if (d.meteo !== undefined && !estMeteo(d.meteo)) return true
  return d.mesAirs !== undefined && (!Array.isArray(d.mesAirs) || d.mesAirs.length > MES_AIRS || d.mesAirs.some((m) => !lireMelodie(m)))
}

export function ecrirePreferences(p: PreferencesTrain): void {
  // Ce qui est là et ne se lit pas en entier est mis de côté avant d'être remplacé.
  if (!preserverAvant(CLE_TRAIN, preferencesPerdues)) return
  try {
    localStorage.setItem(CLE_TRAIN, JSON.stringify(p))
  } catch {
    // Mémoire pleine ou refusée : le réglage vaut pour cette visite seulement, et l'écran le dit.
    useRefus.setState({ refuse: true })
  }
}

/** Le petit train du plan : arrêté par l'utilisateur, il le reste d'un écran et d'une visite à l'autre. */
export const CLE_TRAIN_PLAN = 'tchoutchou-train-plan-v1'

export function trainDuPlanArrete(): boolean {
  try {
    return localStorage.getItem(CLE_TRAIN_PLAN) === 'arret'
  } catch {
    return false
  }
}

export function garderTrainDuPlan(roule: boolean): void {
  try {
    if (roule) localStorage.removeItem(CLE_TRAIN_PLAN)
    else localStorage.setItem(CLE_TRAIN_PLAN, 'arret')
  } catch {
    // Navigation privée : le choix vaut pour cet écran seulement.
  }
}

/** Le temps du chantier (issue 646) : montrer, à côté de la vue en relief, celle que dessine le nouveau moteur. */
const CLE_NOUVELLE_VUE = 'tchoutchou-nouvelle-vue'

export function nouvelleVueVoulue(): boolean {
  try {
    return localStorage.getItem(CLE_NOUVELLE_VUE) === 'oui'
  } catch {
    return false
  }
}

export function garderNouvelleVue(voulue: boolean): void {
  try {
    if (voulue) localStorage.setItem(CLE_NOUVELLE_VUE, 'oui')
    else localStorage.removeItem(CLE_NOUVELLE_VUE)
  } catch {
    // Navigation privée : la vue d'aujourd'hui reste seule.
  }
}

/** « Imprimer aussi ce tableau » : coché sur une fiche, il le reste sur les suivantes. */
const CLE_COMPTE_IMPRIME = 'tchoutchou-compte-imprime-v1'

export function compteImprime(): boolean {
  try {
    return localStorage.getItem(CLE_COMPTE_IMPRIME) === 'oui'
  } catch {
    return false
  }
}

export function garderCompteImprime(oui: boolean): void {
  try {
    if (oui) localStorage.setItem(CLE_COMPTE_IMPRIME, 'oui')
    else localStorage.removeItem(CLE_COMPTE_IMPRIME)
  } catch {
    // Navigation privée : le choix vaut pour cette fiche seulement.
  }
}
