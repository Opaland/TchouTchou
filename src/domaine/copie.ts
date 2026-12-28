import { totalMateriel } from './materiel'
import { catalogue, COTES_DEFAUT, indexer, totalVoie } from './pieces'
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
export function ecrireCopie(d: Donnees, maintenant: number, jeu?: object): string {
  // Pendant un défi, c'est le circuit personnel mis de côté qui part, pas l'essai du défi.
  const brouillon = d.horsDefi ? d.horsDefi.brouillon : d.brouillon
  const donnees = { inventaire: d.inventaire, materiel: d.materiel, cotes: d.cotes, favoris: d.favoris, piece: d.piece, brouillon, defisReussis: d.defisReussis, ecartes: d.ecartes, montesRetires: d.montesRetires, decors: d.decors, jeu }
  return JSON.stringify({ application: APPLICATION, format: FORMAT, date: new Date(maintenant).toISOString(), donnees }, null, 1)
}

export type RaisonRefus = 'vide' | 'trop-gros' | 'illisible' | 'etranger' | 'trop-recent'
export type Lecture = { ok: true; donnees: Donnees; date: number | null; jeu: unknown } | { ok: false; raison: RaisonRefus }

/** Relit un fichier choisi par l'utilisateur. Tout y est tenu pour douteux : rien n'en sort sans être remis d'aplomb. */
export function lireCopie(texte: string, maintenant: number): Lecture {
  if (texte.length > COPIE_MAX) return { ok: false, raison: 'trop-gros' }
  if (texte.trim() === '') return { ok: false, raison: 'vide' }
  let brut: unknown
  try {
    brut = JSON.parse(texte)
  } catch {
    return { ok: false, raison: 'illisible' }
  }
  if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) return { ok: false, raison: 'etranger' }
  const o = brut as Record<string, unknown>
  if (o.application !== APPLICATION || typeof o.format !== 'number' || !Number.isInteger(o.format) || o.format < 1 || typeof o.donnees !== 'object' || o.donnees === null) return { ok: false, raison: 'etranger' }
  if (o.format > FORMAT) return { ok: false, raison: 'trop-recent' }
  const d = o.donnees as Record<string, unknown>
  // Seules les choses qu'une copie contient sont relues ; le reste repart de zéro.
  // Une copie est toujours plus récente que le changement de cotes du 27/12/2026 : les siennes sont les vraies.
  const sain = assainir({ inventaire: d.inventaire, materiel: d.materiel, cotes: d.cotes, favoris: d.favoris, piece: d.piece, brouillon: d.brouillon, defisReussis: d.defisReussis, ecartes: d.ecartes, montesRetires: d.montesRetires, decors: d.decors, cotesRevues: true }, maintenant)
  const inventaire = Object.fromEntries(Object.entries(sain.inventaire).filter(([id, q]) => CATALOGUE.has(id) && q > 0))
  // Un circuit fait de pièces que l'application ne connaît pas ne se dessine ni ne se monte : il n'entre pas.
  const connu = (elements: ReadonlyArray<{ piece: string }>) => elements.every((e) => CATALOGUE.has(e.piece))
  const favoris = sain.favoris.filter((f) => connu(f.circuit.elements))
  const ecartes = sain.ecartes.filter((c) => connu(c.elements))
  const date = typeof o.date === 'string' ? Date.parse(o.date) : NaN
  return { ok: true, donnees: { ...DONNEES_DEFAUT, ...sain, inventaire, favoris, ecartes, brouillon: sain.brouillon?.defi ? null : sain.brouillon, atelier: false, montage: null }, jeu: d.jeu, date: Number.isFinite(date) && date <= maintenant + 86_400_000 ? date : null }
}

export interface Contenu {
  rails: number
  /** Piliers, décors : ce qui est dans la caisse sans être un rail. */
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
  piece: boolean
  /** Un circuit est en cours de construction dans l'atelier. */
  enCours: boolean
}

/** Ce qu'une copie (ou l'appareil) contient, pour qu'un parent compare d'un coup d'œil ce qu'il remplace. */
export function contenu(d: Pick<Donnees, 'inventaire' | 'materiel' | 'favoris' | 'piece' | 'brouillon' | 'defisReussis' | 'montesRetires' | 'ecartes'>): Contenu {
  const rails = totalVoie(d.inventaire, CATALOGUE)
  const tout = Object.values(d.inventaire).reduce((s, q) => s + q, 0)
  return { rails, autres: tout - rails, vehicules: totalMateriel(d.materiel), circuits: d.favoris.length, defis: d.defisReussis.length, etoiles: d.montesRetires.length, ecartes: d.ecartes.length, piece: d.piece !== null, enCours: (d.brouillon?.elements.length ?? 0) > 0 }
}

export function nomDeFichier(maintenant: number): string {
  const j = new Date(maintenant)
  const deux = (n: number) => String(n).padStart(2, '0')
  return `tchoutchou-${j.getFullYear()}-${deux(j.getMonth() + 1)}-${deux(j.getDate())}.json`
}
