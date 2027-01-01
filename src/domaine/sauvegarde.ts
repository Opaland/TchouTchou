import { assainirTaille } from './taille'
import { MAX_PIECES_ATELIER, PALETTE, PIECES_ATELIER } from './atelier'
import { cotesValides } from './calibrage'
import type { Circuit, Element } from './circuit'
import { assainirDecors, type DecorPose } from './decor-pose'
import { estDefi } from './defis'
import { assainirVoulu, type Voulu } from './demande'
import { assainirMateriel, MATERIEL_VIDE, type Materiel } from './materiel'
import { COTES_BRIO, COTES_DEFAUT, type Cotes, type Inventaire } from './pieces'
import { assainirPiece, type Piece } from './piece'
import { assainirProfils, type CouleurProfil } from './profils'
import { resigner } from './signature'
import type { Espace } from './validation'
import { couperNom, decoder, LETTRES, MAX_PIECES, nomPropre } from './partage'
import { assainirAvancement, type Avancement } from './montage'
import { assainirRangement, type Rangement } from './rangement'

/**
 * Nombre de circuits montrés dont on se souvient : deux cents appuis sur « D'autres idées ».
 * Au-delà, les plus anciens sont oubliés et peuvent revenir sans leur marque « Déjà vu ».
 */
export const MEMOIRE_MAX = 1200
/** Nombre de familles récentes retenues : trois lots. */
export const RECENTES_MAX = 18

/** Un circuit qu'on a monté pour de vrai : quand pour la dernière fois, et combien de fois. */
export interface Monte {
  dernier: number
  fois: number
}

export const FOIS_MAX = 999
/** Au-delà, un circuit gardé ne serait pas relu : on ne promet pas de le garder. */
export const FAVORIS_MAX = 200

export interface Favori {
  circuit: Circuit
  ajoute: number
  /** Absent tant que le circuit n'a pas été monté (et dans les données d'avant cette marque). */
  monte?: Monte
  /** Les profils qui l'ont gardé (issue 17) ; absent : à tout le monde, comme tout ce qui a été gardé avant les profils. */
  pour?: CouleurProfil[]
  /** Les profils qui ne l'ont plus, quand seuls des profils retirés le gardent : sans cela il serait à tout le monde. */
  sauf?: CouleurProfil[]
}

/** Une caisse telle qu'elle était avant un grand changement ; `materiel` null pour une annulation gardée avant « Mes trains ». */
export interface CaisseDAvant {
  inventaire: Inventaire
  materiel: Materiel | null
}

/** Vingt changements de suite se défont un par un : au-delà, on ne se souvient plus d'où l'on partait. */
export const CHANGEMENTS_MAX = 20

/** Une caisse rangée pendant qu'une autre est ouverte : ses rails, ses trains, et de quoi annuler ses derniers changements. */
export interface CaisseRangee {
  /** L'ordre des caisses est celui de leurs numéros. Une famille à caisse unique a la numéro 1. */
  id: number
  /** Vide tant que la famille ne l'a pas nommée. */
  nom: string
  inventaire: Inventaire
  materiel: Materiel
  avant: Inventaire | null
  materielAvant: Materiel | null
  plusAvant: CaisseDAvant[]
}

export const CAISSES_MAX = 20
/** On n'en crée pas plus de `CAISSES_MAX`, mais deux fenêtres peuvent dépasser ce nombre à elles deux : celles-là se relisent toutes. */
const CAISSES_LUES_MAX = 2 * CAISSES_MAX
export const NOM_CAISSE_MAX = 24

export interface Donnees {
  /**
   * La caisse ouverte : `inventaire` et `materiel` sont les siens. Ils restent à leur place d'avant les caisses
   * nommées, pour qu'une ancienne version de l'application lise encore la caisse ouverte.
   */
  idCaisse: number
  nomCaisse: string
  autresCaisses: CaisseRangee[]
  inventaire: Inventaire
  /** Les trains de la famille : locomotives, wagons, voitures. Absent des anciennes sauvegardes. */
  materiel: Materiel
  cotes: Cotes
  favoris: Favori[]
  /** Un profil par enfant, chacun sous la couleur de sa locomotive (issue 17) ; vide tant que la famille n'en a pas voulu. */
  profils: CouleurProfil[]
  /** Le profil qui joue ; `null` : « Tout le monde ». */
  profil: CouleurProfil | null
  /** Le plan de la pièce ; `null` tant qu'elle n'est pas dessinée. */
  piece: Piece | null
  /** Le circuit en cours de construction dans l'atelier. */
  brouillon: Brouillon | null
  /** Le brouillon d'avant « Tout effacer » ou d'avant une retouche : il se reprend tant qu'un circuit n'est pas gardé. */
  brouillonAvant: Brouillon | null
  /** Vrai si l'atelier était ouvert : on y revient après un rechargement. */
  atelier: boolean
  /** « Je veux… » : les pièces que chaque idée doit contenir. Absent des anciennes sauvegardes. */
  voulu: Voulu
  /** « Je veux… » un circuit jamais monté. */
  neufs: boolean
  /** « Le plus grand circuit possible » est demandé. */
  grand: boolean
  /** « Avec une voie de garage » est demandé. */
  garage: boolean
  /** « Environ 30 rails » : la taille demandée, ou `null`. Absente des anciennes sauvegardes. */
  taille: number | null
  /** Les cotes ne sont plus celles de départ d'avant le 27/12/2026, jamais mesurées. */
  cotesRevues: true
  /** Numéro du lot d'idées en cours : gardé, pour qu'une nouvelle visite ne rejoue pas la précédente. */
  graine: number
  /** Signatures des circuits déjà montrés, du plus ancien au plus récent. */
  dejaVus: string[]
  /** Familles de formes des derniers lots. */
  recentes: string[]
  /** Le guide de montage laissé en route ; `null` quand aucun circuit n'est en cours de montage. */
  montage: Avancement | null
  /** Les pièces du dernier circuit monté, à remettre dans la caisse ; `null` quand il n'y a rien à ranger. */
  rangement: Rangement | null
  /** Les circuits à ne plus proposer, le dernier écarté en tête. */
  ecartes: Circuit[]
  /** La forme des circuits montés qu'on ne garde plus : une étoile gagnée reste gagnée. */
  montesRetires: string[]
  /** Les défis réussis dans l'atelier, du plus ancien au plus récent. */
  defisReussis: string[]
  /**
   * Pendant un défi, le circuit personnel et celui mis de côté attendent ici : un défi ne les touche jamais.
   * `null` hors d'un défi.
   */
  horsDefi: { brouillon: Brouillon | null; brouillonAvant: Brouillon | null } | null
  /** Les défis commencés et quittés, un essai par défi. */
  essais: Brouillon[]
  /** Les décors posés à la main, rangés sous les lettres de leur circuit. */
  decors: Record<string, DecorPose[]>
}

export interface Brouillon {
  elements: Element[]
  nom: string
  /** Les lettres du circuit qu'on retouche : sert à savoir si on y a déjà changé quelque chose. */
  origine?: string
  /** Les lettres du circuit d'avant la retouche, quand elles diffèrent d'`origine` : ses décors sont gardés là. */
  decorsDe?: string
  /** Vidé pièce à pièce puis recommencé : ce n'est plus une retouche, il ne prend pas les décors du circuit d'`origine`. */
  neuf?: true
  /** Mis de côté par « Tout effacer » : il attend qu'on le reprenne, et ne revient pas tout seul. */
  efface?: true
  /** Le défi qu'on relève avec ce circuit. */
  defi?: string
}

export const NOM_MAX = 40
/** Les nombres des défis changent avec la caisse : on n'en retient pas sans fin. */
export const DEFIS_MAX = 100
export const ESSAIS_MAX = 20

export const DONNEES_DEFAUT: Donnees = {
  idCaisse: 1,
  nomCaisse: '',
  autresCaisses: [],
  inventaire: {},
  materiel: MATERIEL_VIDE,
  cotes: COTES_DEFAUT,
  favoris: [],
  profils: [],
  profil: null,
  piece: null,
  brouillon: null,
  brouillonAvant: null,
  atelier: false,
  voulu: {},
  neufs: false,
  grand: false,
  garage: false,
  taille: null,
  cotesRevues: true,
  graine: 1,
  dejaVus: [],
  recentes: [],
  montage: null,
  rangement: null,
  ecartes: [],
  montesRetires: [],
  defisReussis: [],
  horsDefi: null,
  essais: [],
  decors: {},
}

const SIGNATURE = new RegExp(`^[${Object.keys(LETTRES).join('')}]+$`)
const estSignature = (v: unknown): v is string => typeof v === 'string' && v.length >= 4 && v.length <= MAX_PIECES && SIGNATURE.test(v)

function signatures(v: unknown): string[] {
  return Array.isArray(v) ? [...new Set(v.filter(estSignature).map(resigner))].slice(-MEMOIRE_MAX) : []
}

function familles(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && /^[a-z]{1,20}$/.test(x)).slice(-RECENTES_MAX) : []
}

/** Ce qui a déjà été montré, relu de l'appareil ; vide si rien n'est lisible. */
export function memoireSaine(v: unknown): { dejaVus: string[]; recentes: string[] } {
  const o = objet(v)
  return { dejaVus: signatures(o?.dejaVus), recentes: familles(o?.recentes) }
}

function objet(v: unknown): Record<string, unknown> | null {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null
}

function inventaire(v: unknown): Inventaire {
  const o = objet(v)
  const inv: Inventaire = {}
  if (!o) return inv
  for (const [id, q] of Object.entries(o)) {
    if (typeof q === 'number' && Number.isFinite(q) && q > 0) inv[id] = Math.min(999, Math.floor(q))
  }
  return inv
}

function element(v: unknown): Element | null {
  const o = objet(v)
  if (!o || typeof o.piece !== 'string') return null
  return o.sens === 1 || o.sens === -1 ? { piece: o.piece, sens: o.sens } : { piece: o.piece }
}

/** Dernier instant qu'une date sait représenter. */
const INSTANT_MAX = 8.64e15

function monte(v: unknown, maintenant: number): Monte | null {
  const o = objet(v)
  if (!o) return null
  const { dernier, fois } = o
  if (typeof dernier !== 'number' || !Number.isFinite(dernier) || dernier < 0 || dernier > INSTANT_MAX) return null
  if (typeof fois !== 'number' || !Number.isFinite(fois) || fois < 1) return null
  // Une date venue du futur (horloge déréglée, fichier retouché) resterait « aujourd'hui » pendant des années.
  return { dernier: Math.floor(Math.min(dernier, maintenant)), fois: Math.min(FOIS_MAX, Math.floor(fois)) }
}

function favori(v: unknown, maintenant: number): Favori | null {
  const o = objet(v)
  const c = objet(o?.circuit)
  if (!o || !c || typeof c.id !== 'string' || typeof c.nom !== 'string' || !Array.isArray(c.elements)) return null
  const elements = c.elements.map(element)
  if (elements.length === 0 || elements.length > MAX_PIECES || elements.some((e) => e === null)) return null
  const lu: Favori = {
    circuit: { id: c.id, nom: nomPropre(c.nom) || 'Circuit', elements: elements as Element[] },
    ajoute: typeof o.ajoute === 'number' ? o.ajoute : 0,
  }
  const m = monte(o.monte, maintenant)
  if (m) lu.monte = m
  const pour = assainirProfils(o.pour)
  if (pour.length > 0) lu.pour = pour
  const sauf = assainirProfils(o.sauf)
  if (sauf.length > 0) lu.sauf = sauf
  return lu
}

/** Ancienne donnée « place libre au sol », d'avant le plan de la pièce. */
function espace(v: unknown): Espace | null {
  const o = objet(v)
  if (!o) return null
  const { largeur, profondeur } = o
  const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 300 && n <= 20000
  return ok(largeur) && ok(profondeur) ? { largeur, profondeur } : null
}

function favoris(v: unknown, maintenant: number): Favori[] {
  if (!Array.isArray(v)) return []
  const vus = new Set<string>()
  return v
    .map((f) => favori(f, maintenant))
    .filter((f): f is Favori => f !== null)
    .filter((f) => !vus.has(f.circuit.id) && vus.add(f.circuit.id))
    .slice(0, FAVORIS_MAX)
}

/** La caisse d'avant le dernier grand changement, ou null s'il n'y en a pas de lisible. */
export function inventaireSain(v: unknown): Inventaire | null {
  return objet(v) ? inventaire(v) : null
}

/** Les trains d'avant le dernier grand changement, ou null s'il n'y en a pas de lisibles : les rendre à zéro effacerait ceux d'aujourd'hui (issue 322). */
export function materielSain(v: unknown): Materiel | null {
  const o = objet(v)
  return o && [o.locomotive, o.wagon, o.voiture].every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0) ? assainirMateriel(o) : null
}

/** Les caisses d'avant `avant`, de la plus ancienne à la plus récente ; celles qui sont abîmées sont laissées de côté. */
export function avantsSains(v: unknown): CaisseDAvant[] {
  if (!Array.isArray(v)) return []
  return v.slice(-(CHANGEMENTS_MAX - 1)).flatMap((c) => {
    const o = objet(c)
    const sain = inventaireSain(o?.inventaire)
    return sain ? [{ inventaire: sain, materiel: materielSain(o?.materiel) }] : []
  })
}

/** Au-delà, compter de un en un finit par ne plus rien changer au nombre. Les vrais numéros viennent de l'heure : mille fois plus petits. */
export const NUMERO_MAX = 1e15
const numeroSain = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= NUMERO_MAX ? v : null)

/** Le premier numéro libre à partir de celui-ci ; arrivé au plus grand, on repart de 1. */
export function numeroLibre(pris: Set<number>, depuis: number): number {
  let id = Math.min(depuis, NUMERO_MAX)
  while (pris.has(id)) id = id < NUMERO_MAX ? id + 1 : 1
  return id
}

const nomDeCaisse = (v: unknown) => (typeof v === 'string' ? nomPropre(v, NOM_CAISSE_MAX) : '')

function caissesRangees(v: unknown, ouverte: number): CaisseRangee[] {
  if (!Array.isArray(v)) return []
  const pris = new Set([ouverte])
  return v
    .flatMap((c) => {
      const o = objet(c)
      if (!o) return []
      // Deux caisses sous le même numéro : la seconde en change, elle ne se perd pas.
      const id = numeroLibre(pris, numeroSain(o.id) ?? 1)
      pris.add(id)
      const avant = inventaireSain(o.avant)
      return [{ id, nom: nomDeCaisse(o.nom), inventaire: inventaire(o.inventaire), materiel: assainirMateriel(o.materiel), avant, materielAvant: avant ? materielSain(o.materielAvant) : null, plusAvant: avant ? avantsSains(o.plusAvant) : [] }]
    })
    .slice(0, CAISSES_LUES_MAX - 1)
}

function ancienneEspace(v: unknown): Piece | null {
  const e = espace(v)
  return e ? { largeur: e.largeur, profondeur: e.profondeur, meubles: [] } : null
}

/** Une pièce que l'atelier sait poser, rien d'autre. */
function geste(v: unknown): Element | null {
  const o = objet(v)
  if (!o) return null
  if (typeof o.piece !== 'string' || !PIECES_ATELIER.has(o.piece)) return null
  const connus = PALETTE.filter((g) => g.element.piece === o.piece)
  if (connus.length === 0) return { piece: o.piece }
  // Une droite n'a pas de sens ; une courbe ou une rampe doit en avoir un vrai.
  if (connus[0]!.element.sens === undefined) return { piece: connus[0]!.element.piece }
  const trouve = connus.find((g) => g.element.sens === o.sens)
  return trouve ? { ...trouve.element } : null
}

const ORIGINE_VALIDE = new RegExp(`^[${Object.keys(LETTRES).join('')}]{1,${MAX_PIECES_ATELIER}}$`)

function brouillon(v: unknown): Brouillon | null {
  const o = objet(v)
  if (!o || !Array.isArray(o.elements)) return null
  const elements = o.elements.map(geste).filter((e): e is Element => e !== null).slice(0, MAX_PIECES_ATELIER)
  const sain: Brouillon = { elements, nom: typeof o.nom === 'string' ? couperNom(o.nom, NOM_MAX) : '' }
  if (typeof o.origine === 'string' && ORIGINE_VALIDE.test(o.origine)) sain.origine = o.origine
  if (typeof o.decorsDe === 'string' && decoder(o.decorsDe)) sain.decorsDe = o.decorsDe
  if (o.neuf === true) sain.neuf = true
  if (o.efface === true) sain.efface = true
  if (estDefi(o.defi)) sain.defi = o.defi
  return sain
}

/** Un circuit mis de côté sans une seule pièce lisible n'est rien à reprendre. */
function misDeCote(v: unknown): Brouillon | null {
  const lu = brouillon(v)
  return lu && lu.elements.length > 0 ? lu : null
}

/**
 * Jusqu'au 27/12/2026, l'application partait des cotes Brio. Des cotes gardées
 * qui leur sont égales au millimètre n'ont jamais été mesurées : elles suivent
 * les nouvelles cotes de départ, celles des rails Lillabo. Une seule fois : des rails Brio mesurés depuis
 * ont ces cotes-là pour de vrai (`cotesRevues`).
 */
const jamaisMesurees = (c: Cotes) => (Object.keys(COTES_BRIO) as Array<keyof Cotes>).every((cle) => c[cle] === COTES_BRIO[cle])

/** Ces données gardées vont changer de cotes à la lecture : ce qui a été calculé avec les anciennes ne vaut plus. */
export function changeDeCotes(brut: unknown): boolean {
  const o = objet(brut)
  return o !== null && cotesValides(o.cotes) && o.cotesRevues !== true && jamaisMesurees(o.cotes)
}

/** Remet d'aplomb des données lues sur l'appareil : anciennes, incomplètes ou abîmées. */
export function assainir(brut: unknown, maintenant: number = Date.now()): Donnees {
  const o = objet(brut)
  if (!o) return DONNEES_DEFAUT
  const migre = changeDeCotes(o)
  const hors = objet(o.horsDefi)
  const idCaisse = numeroSain(o.idCaisse) ?? 1
  const profils = assainirProfils(o.profils)
  return {
    idCaisse,
    nomCaisse: nomDeCaisse(o.nomCaisse),
    autresCaisses: caissesRangees(o.autresCaisses, idCaisse),
    inventaire: inventaire(o.inventaire),
    materiel: assainirMateriel(o.materiel),
    cotes: cotesValides(o.cotes) && !migre ? o.cotes : COTES_DEFAUT,
    cotesRevues: true,
    favoris: favoris(o.favoris, maintenant),
    profils,
    profil: profils.find((c) => c === o.profil) ?? null,
    piece: assainirPiece(o.piece) ?? ancienneEspace(o.espace),
    brouillon: brouillon(o.brouillon),
    brouillonAvant: misDeCote(o.brouillonAvant),
    atelier: o.atelier === true,
    voulu: assainirVoulu(o.voulu),
    neufs: o.neufs === true,
    grand: o.grand === true,
    garage: o.garage === true,
    // « Le plus grand » et une taille ne vont pas ensemble.
    taille: o.grand === true ? null : assainirTaille(o.taille),
    graine: typeof o.graine === 'number' && Number.isInteger(o.graine) && o.graine >= 1 && o.graine < 1e9 ? o.graine : 1,
    dejaVus: migre ? [] : signatures(o.dejaVus),
    recentes: migre ? [] : familles(o.recentes),
    montage: assainirAvancement(o.montage),
    rangement: assainirRangement(o.rangement),
    decors: assainirDecors(o.decors),
    // Relus comme des circuits gardés : mêmes règles, même méfiance.
    ecartes: favoris(Array.isArray(o.ecartes) ? o.ecartes.map((circuit: unknown) => ({ circuit })) : [], maintenant).map((f) => f.circuit),
    montesRetires: signatures(o.montesRetires),
    defisReussis: Array.isArray(o.defisReussis) ? [...new Set(o.defisReussis.filter(estDefi))].slice(-DEFIS_MAX) : [],
    horsDefi: hors ? { brouillon: brouillon(hors.brouillon), brouillonAvant: misDeCote(hors.brouillonAvant) } : null,
    essais: Array.isArray(o.essais) ? o.essais.map(brouillon).filter((b): b is Brouillon => b?.defi !== undefined && b.elements.length > 0).slice(-ESSAIS_MAX) : [],
  }
}
