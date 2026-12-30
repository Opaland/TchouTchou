import { totalMateriel } from './materiel'
import { catalogue, COTES_DEFAUT, indexer, totalVoie } from './pieces'
import { reparer, sansCle } from './recuperation'
import { assainir, DONNEES_DEFAUT, type Donnees } from './sauvegarde'

/**
 * La copie des données dans un fichier : pour changer d'appareil, ou pour ne pas tout perdre
 * le jour où le navigateur fait le ménage. Elle ne contient que ce que la famille a saisi.
 */

const APPLICATION = 'tchoutchou'
const FORMAT = 1
/** Au-delà, ce n'est pas une copie de l'application : deux cents circuits gardés tiennent en bien moins. */
export const COPIE_MAX = 2_000_000

const CATALOGUE = indexer(catalogue(COTES_DEFAUT))

/** Le texte du fichier. Ce qui tient à l'appareil (idées déjà montrées, demandes « Je veux… », montage en cours, atelier ouvert, défis commencés) n'y va pas. */
export function ecrireCopie(d: Donnees, maintenant: number, jeu?: object, appuisLents = false): string {
  // Pendant un défi, c'est le circuit personnel mis de côté qui part, pas l'essai du défi.
  const brouillon = d.horsDefi ? d.horsDefi.brouillon : d.brouillon
  const donnees = { inventaire: d.inventaire, materiel: d.materiel, cotes: d.cotes, favoris: d.favoris, piece: d.piece, brouillon, defisReussis: d.defisReussis, ecartes: d.ecartes, montesRetires: d.montesRetires, decors: d.decors, jeu, appuisLents: appuisLents || undefined }
  return sansCle(JSON.stringify({ application: APPLICATION, format: FORMAT, date: new Date(maintenant).toISOString(), donnees }, null, 1))
}

export type RaisonRefus = 'vide' | 'trop-gros' | 'illisible' | 'etranger' | 'trop-recent' | 'rien-a-relire'
/** `abimee` : ce n'est pas une copie mais une sauvegarde mise de côté, dont voici ce qui a pu être relu. */
export type Lecture = { ok: true; donnees: Donnees; date: number | null; jeu: unknown; appuisLents?: boolean; abimee?: true } | { ok: false; raison: RaisonRefus }

type Objet = Record<string, unknown>
const objet = (v: unknown): Objet | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Objet) : null)

/** Le début de ce que l'application écrit sur l'appareil, et donc de ce qu'elle met de côté. */
const SAUVEGARDE = '{"state":{'

/** Remet d'aplomb ce qu'un fichier contient ; seules les choses qu'une copie contient sont relues, le reste repart de zéro. */
function relire(d: Objet, maintenant: number): Donnees {
  const sain = assainir({ inventaire: d.inventaire, materiel: d.materiel, cotes: d.cotes, favoris: d.favoris, piece: d.piece, espace: d.espace, brouillon: d.brouillon, defisReussis: d.defisReussis, ecartes: d.ecartes, montesRetires: d.montesRetires, decors: d.decors, cotesRevues: d.cotesRevues }, maintenant)
  const inventaire = Object.fromEntries(Object.entries(sain.inventaire).filter(([id, q]) => CATALOGUE.has(id) && q > 0))
  // Un circuit fait de pièces que l'application ne connaît pas ne se dessine ni ne se monte : il n'entre pas.
  const connu = (elements: ReadonlyArray<{ piece: string }>) => elements.every((e) => CATALOGUE.has(e.piece))
  const favoris = sain.favoris.filter((f) => connu(f.circuit.elements))
  const ecartes = sain.ecartes.filter((c) => connu(c.elements))
  return { ...DONNEES_DEFAUT, ...sain, inventaire, favoris, ecartes, brouillon: sain.brouillon?.defi ? null : sain.brouillon, atelier: false, montage: null }
}

/** Ce qui se lit d'une sauvegarde mise de côté : la forme de l'appareil, pas celle d'une copie. */
function lireSauvegarde(brut: Objet, maintenant: number): Lecture {
  if (typeof brut.version === 'number' && brut.version > 0) return { ok: false, raison: 'trop-recent' }
  const etat = objet(brut.state)!
  // Pendant un défi, c'est le circuit personnel mis de côté qui compte, pas l'essai.
  const hors = objet(etat.horsDefi)
  const donnees = relire(hors ? { ...etat, brouillon: hors.brouillon } : etat, maintenant)
  const vide = JSON.stringify(donnees) === JSON.stringify(relire({ cotesRevues: true }, maintenant))
  return vide ? { ok: false, raison: 'rien-a-relire' } : { ok: true, donnees, date: null, jeu: undefined, abimee: true }
}

/** Relit un fichier choisi par l'utilisateur. Tout y est tenu pour douteux : rien n'en sort sans être remis d'aplomb. */
export function lireCopie(texte: string, maintenant: number): Lecture {
  if (texte.length > COPIE_MAX) return { ok: false, raison: 'trop-gros' }
  if (texte.trim() === '') return { ok: false, raison: 'vide' }
  const sauvegarde = texte.startsWith(SAUVEGARDE)
  // La clé d'analyse ne revient pas par un fichier.
  const propre = sauvegarde ? sansCle(texte) : texte
  let brut: unknown
  try {
    brut = JSON.parse(propre)
  } catch {
    // Seule une sauvegarde de l'appareil est refermée : une copie coupée se refait, elle.
    brut = sauvegarde ? reparer(propre) : null
    if (brut === null) return { ok: false, raison: 'illisible' }
  }
  const o = objet(brut)
  if (!o) return { ok: false, raison: 'etranger' }
  if (o.application === undefined && objet(o.state)) return lireSauvegarde(o, maintenant)
  if (o.application !== APPLICATION || typeof o.format !== 'number' || !Number.isInteger(o.format) || o.format < 1 || typeof o.donnees !== 'object' || o.donnees === null) return { ok: false, raison: 'etranger' }
  if (o.format > FORMAT) return { ok: false, raison: 'trop-recent' }
  // Une copie est toujours plus récente que le changement de cotes du 27/12/2026 : les siennes sont les vraies.
  const donnees = relire({ ...(o.donnees as Objet), espace: undefined, cotesRevues: true }, maintenant)
  const date = typeof o.date === 'string' ? Date.parse(o.date) : NaN
  return { ok: true, donnees, jeu: (o.donnees as Objet).jeu, appuisLents: (o.donnees as Objet).appuisLents === true, date: Number.isFinite(date) && date <= maintenant + 86_400_000 ? date : null }
}

export interface Contenu {
  rails: number
  /** Piliers, tunnels, arbres : ce qui est dans la caisse sans être un rail. */
  autres: number
  /** Locomotives, wagons et voitures de « Mes trains ». */
  vehicules: number
  circuits: number
  /** Les défis réussis, donc les étoiles gagnées. */
  defis: number
  /** Les étoiles de « Ma collection » gagnées avec des circuits qu'on ne garde plus. */
  etoiles: number
  /** Les circuits à ne plus proposer. */
  ecartes: number
  /** Les gares, arbres, vaches, tunnels et passages posés avec « Décorer », tous circuits confondus. */
  decors: number
  piece: boolean
  /** Un circuit est en cours de construction dans l'atelier. */
  enCours: boolean
}

/** Ce qu'une copie (ou l'appareil) contient, pour qu'un parent compare d'un coup d'œil ce qu'il remplace. */
export function contenu(d: Pick<Donnees, 'inventaire' | 'materiel' | 'favoris' | 'piece' | 'brouillon' | 'defisReussis' | 'montesRetires' | 'ecartes' | 'decors'>): Contenu {
  const rails = totalVoie(d.inventaire, CATALOGUE)
  const tout = Object.values(d.inventaire).reduce((s, q) => s + q, 0)
  return { rails, autres: tout - rails, vehicules: totalMateriel(d.materiel), circuits: d.favoris.length, defis: d.defisReussis.length, etoiles: d.montesRetires.length, ecartes: d.ecartes.length, decors: Object.values(d.decors).reduce((s, l) => s + l.length, 0), piece: d.piece !== null, enCours: (d.brouillon?.elements.length ?? 0) > 0 }
}

export function nomDeFichier(maintenant: number): string {
  const j = new Date(maintenant)
  const deux = (n: number) => String(n).padStart(2, '0')
  return `tchoutchou-${j.getFullYear()}-${deux(j.getMonth() + 1)}-${deux(j.getDate())}.json`
}
