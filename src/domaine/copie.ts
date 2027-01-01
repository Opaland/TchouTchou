import { nomVisible } from './caisses'
import { totalMateriel } from './materiel'
import { decorsDu } from './decor-suit'
import { TRIS, type Tri } from './notes'
import { catalogue, COTES_DEFAUT, indexer, totalVoie, type Inventaire } from './pieces'
import { reparer, sansCle } from './recuperation'
import { assainir, DONNEES_DEFAUT, type Donnees } from './sauvegarde'

/**
 * La copie des données dans un fichier : pour changer d'appareil, ou pour ne pas tout perdre
 * le jour où le navigateur fait le ménage. Elle ne contient que ce que la famille a saisi.
 */

const APPLICATION = 'tchoutchou'
/**
 * 2 : la copie contient plusieurs caisses. Une version d'avant les caisses nommées n'en lirait qu'une sans le dire :
 * elle répond que la copie vient d'une version plus récente. Avec une seule caisse, la copie reste au format 1, qu'elle lit.
 */
const FORMAT = 2
/** Au-delà, ce n'est pas une copie de l'application : deux cents circuits gardés tiennent en bien moins. */
export const COPIE_MAX = 2_000_000

const CATALOGUE = indexer(catalogue(COTES_DEFAUT))

/** Les réglages oui ou non de l'appareil qui voyagent avec la copie : présents seulement s'ils sont allumés. */
export const CONFORTS = ['jeuTranquille', 'lectureConfortable', 'sansRelief', 'sansJeu', 'sansPlateau', 'commencerPrefere'] as const
/** `triIdees` : l'ordre choisi pour lire les idées, s'il y en a un. */
export type Conforts = Partial<Record<(typeof CONFORTS)[number], boolean>> & { triIdees?: Tri }
/** Seul un vrai « oui » compte : absent, d'une version d'avant ou abîmé, le réglage est éteint. */
const lireConforts = (d: Record<string, unknown>): Conforts => {
  const tri = TRIS.find((t) => t !== 'ordre' && t === d.triIdees)
  return { ...Object.fromEntries(CONFORTS.filter((c) => d[c] === true).map((c) => [c, true])), ...(tri ? { triIdees: tri } : {}) }
}

/** Le texte du fichier. Ce qui tient à l'appareil (idées déjà montrées, demandes « Je veux… », montage en cours, atelier ouvert, défis commencés) n'y va pas. */
export function ecrireCopie(d: Donnees, maintenant: number, jeu?: object, appuisLents = false, conforts: Conforts = {}): string {
  // Pendant un défi, c'est le circuit personnel mis de côté qui part, pas l'essai du défi.
  const brouillon = d.horsDefi ? d.horsDefi.brouillon : d.brouillon
  const autresCaisses = d.autresCaisses.map(({ id, nom, inventaire, materiel }) => ({ id, nom, inventaire, materiel }))
  const donnees = { idCaisse: d.idCaisse, nomCaisse: d.nomCaisse, autresCaisses, inventaire: d.inventaire, materiel: d.materiel, cotes: d.cotes, favoris: d.favoris, profils: d.profils.length > 0 ? d.profils : undefined, piece: d.piece, brouillon, defisReussis: d.defisReussis, ecartes: d.ecartes, montesRetires: d.montesRetires, decors: d.decors, jeu, appuisLents: appuisLents || undefined, ...lireConforts(conforts) }
  return sansCle(JSON.stringify({ application: APPLICATION, format: autresCaisses.length > 0 ? FORMAT : 1, date: new Date(maintenant).toISOString(), donnees }, null, 1))
}

export type RaisonRefus = 'vide' | 'trop-gros' | 'illisible' | 'etranger' | 'trop-recent' | 'rien-a-relire'
/** `abimee` : ce n'est pas une copie mais une sauvegarde mise de côté, dont voici ce qui a pu être relu. */
export type Lecture = { ok: true; donnees: Donnees; date: number | null; jeu: unknown; appuisLents?: boolean; conforts?: Conforts; abimee?: true } | { ok: false; raison: RaisonRefus }

type Objet = Record<string, unknown>
const objet = (v: unknown): Objet | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Objet) : null)

/** Le début de ce que l'application écrit sur l'appareil, et donc de ce qu'elle met de côté. */
const SAUVEGARDE = '{"state":{'

/** Remet d'aplomb ce qu'un fichier contient ; seules les choses qu'une copie contient sont relues, le reste repart de zéro. */
function relire(d: Objet, maintenant: number): Donnees {
  const sain = assainir({ idCaisse: d.idCaisse, nomCaisse: d.nomCaisse, autresCaisses: d.autresCaisses, inventaire: d.inventaire, materiel: d.materiel, cotes: d.cotes, favoris: d.favoris, profils: d.profils, piece: d.piece, espace: d.espace, brouillon: d.brouillon, defisReussis: d.defisReussis, ecartes: d.ecartes, montesRetires: d.montesRetires, decors: d.decors, cotesRevues: d.cotesRevues }, maintenant)
  const connues = (inv: Inventaire): Inventaire => Object.fromEntries(Object.entries(inv).filter(([id, q]) => CATALOGUE.has(id) && q > 0))
  const inventaire = connues(sain.inventaire)
  // « Annuler » ne passe pas par un fichier : ce qu'il rendrait n'y est pas.
  const autresCaisses = sain.autresCaisses.map((c) => ({ ...c, inventaire: connues(c.inventaire), avant: null, materielAvant: null, plusAvant: [] }))
  // Un circuit fait de pièces que l'application ne connaît pas ne se dessine ni ne se monte : il n'entre pas.
  const connu = (elements: ReadonlyArray<{ piece: string }>) => elements.every((e) => CATALOGUE.has(e.piece))
  const favoris = sain.favoris.filter((f) => connu(f.circuit.elements))
  const ecartes = sain.ecartes.filter((c) => connu(c.elements))
  return { ...DONNEES_DEFAUT, ...sain, inventaire, autresCaisses, favoris, ecartes, brouillon: sain.brouillon?.defi ? null : sain.brouillon, atelier: false, montage: null }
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
  return { ok: true, donnees, jeu: (o.donnees as Objet).jeu, appuisLents: (o.donnees as Objet).appuisLents === true, conforts: lireConforts(o.donnees as Objet), date: Number.isFinite(date) && date <= maintenant + 86_400_000 ? date : null }
}

export interface Contenu {
  /** Le nombre de caisses, dès qu'il y en a deux ; les rails, les pièces et les véhicules sont alors ceux de toutes. */
  caisses?: number
  rails: number
  /** Piliers, tunnels, arbres : ce qui est dans la caisse sans être un rail. */
  autres: number
  /** Locomotives, wagons et voitures de « Mes trains ». */
  vehicules: number
  circuits: number
  /** Les profils par enfant (issue 17), quand il y en a. */
  profils?: number
  /** Les défis réussis, donc les étoiles gagnées. */
  defis: number
  /** Les étoiles de « Ma collection » gagnées avec des circuits qu'on ne garde plus. */
  etoiles: number
  /** Les circuits à ne plus proposer. */
  ecartes: number
  /** Les gares, arbres, vaches, tunnels et passages posés avec « Décorer » sur les circuits gardés. */
  decors: number
  /** Ceux d'un circuit ouvert par un lien ou qu'on ne garde plus : absents de « Mes circuits », on les dit à part. */
  decorsAilleurs?: number
  piece: boolean
  /** Un circuit est en cours de construction dans l'atelier. */
  enCours: boolean
}

/** Ce qu'une copie (ou l'appareil) contient, pour qu'un parent compare d'un coup d'œil ce qu'il remplace. */
export function contenu(d: Pick<Donnees, 'inventaire' | 'materiel' | 'favoris' | 'piece' | 'brouillon' | 'defisReussis' | 'montesRetires' | 'ecartes' | 'decors'> & Partial<Pick<Donnees, 'autresCaisses' | 'profils'>>): Contenu {
  const caisses = [{ inventaire: d.inventaire, materiel: d.materiel }, ...(d.autresCaisses ?? [])]
  const somme = (compter: (c: (typeof caisses)[number]) => number) => caisses.reduce((s, c) => s + compter(c), 0)
  const rails = somme((c) => totalVoie(c.inventaire, CATALOGUE))
  const tout = somme((c) => Object.values(c.inventaire).reduce((s, q) => s + q, 0))
  const poses = Object.values(d.decors).reduce((s, l) => s + l.length, 0)
  const siens = poses === 0 ? new Set() : new Set(d.favoris.map((f) => decorsDu(d.decors, f.circuit, CATALOGUE).cle))
  const decors = Object.entries(d.decors).reduce((s, [cle, l]) => s + (siens.has(cle) ? l.length : 0), 0)
  return { ...(caisses.length > 1 ? { caisses: caisses.length } : {}), rails, autres: tout - rails, vehicules: somme((c) => totalMateriel(c.materiel)), circuits: d.favoris.length, ...(d.profils?.length ? { profils: d.profils.length } : {}), defis: d.defisReussis.length, etoiles: d.montesRetires.length, ecartes: d.ecartes.length, decors, ...(poses > decors ? { decorsAilleurs: poses - decors } : {}), piece: d.piece !== null, enCours: (d.brouillon?.elements.length ?? 0) > 0 }
}

/** « Caisse n° 2 (été) » devient « caisse-n-2-ete » : un nom que tous les appareils acceptent. */
const pourFichier = (nom: string) => nom.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')

/** `caisses` : le nom de la caisse ouverte et le nombre des autres, qui sont dans le fichier aussi. */
export function nomDeFichier(maintenant: number, caisses: { nom: string; autres: number } = { nom: '', autres: 0 }): string {
  const nom = pourFichier(caisses.autres > 0 ? nomVisible(caisses.nom) : caisses.nom)
  const suite = caisses.autres > 0 ? `et-${caisses.autres}-autre${caisses.autres > 1 ? 's' : ''}-` : ''
  const j = new Date(maintenant)
  const deux = (n: number) => String(n).padStart(2, '0')
  return `tchoutchou-${nom && `${nom}-`}${suite}${j.getFullYear()}-${deux(j.getMonth() + 1)}-${deux(j.getDate())}.json`
}
