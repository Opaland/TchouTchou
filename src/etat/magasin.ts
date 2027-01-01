import { useComptage } from './comptage'
import { defautsDeMontage } from '../domaine/validation'
import { depuisLienCaisse, lienCaisseIllisible, type CaisseProposee } from '../domaine/lien-caisse'
import { caisseNeuve, CLES_CAISSES, memesCaisses, nomLibre, nomPris, ouvrirParmi, toutes, type Caisses } from '../domaine/caisses'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { enlever, inserer, MAX_PIECES_ATELIER, rangApres, versGestes } from '../domaine/atelier'
import { tracer, type Circuit, type Element } from '../domaine/circuit'
import { seRejoignent, TOLERANCE_DEFAUT } from '../domaine/validation'
import { rangerDecors, type DecorPose } from '../domaine/decor-pose'
import { decorsDu, ecrireDecors, suivreRetouche } from '../domaine/decor-suit'
import { ecarter, estEcarte, retablir } from '../domaine/ecartes'
import { avecPieces, effacer, HISTORIQUE_VIDE, noter, rejouer, reprendAnnule, type Historique, type Quoi, type Sens } from '../domaine/historique'
import { avecSonNom, renommer } from '../domaine/nommer'
import type { Voulu } from '../domaine/demande'
import type { Cotes, Inventaire } from '../domaine/pieces'
import { catalogue, COTES_DEFAUT, indexer } from '../domaine/pieces'
import { assainirProfils, attribuer, estA, lacher, type CouleurProfil } from '../domaine/profils'
import { assainirAvancement, type Avancement } from '../domaine/montage'
import { commencerRangement, rangementDe, resteARanger, type Rangement } from '../domaine/rangement'
import { decoder, couperNom, depuisFragment, encoder, lettre, nomPropre, versFragment } from '../domaine/partage'
import { ajouterMateriel, assainirMateriel, MATERIEL_VIDE, type GenreVehicule, type Materiel } from '../domaine/materiel'
import { lePrefere, parForme, garder, marquer, oublier, reprendre, retirer as retirerMarque, trouver, type Oubli } from '../domaine/montes'
import { memeCote, montageEnMiroir, rangementEnMiroir, retourner } from '../domaine/miroir'
import { assainirPiece, memeSol, type Piece } from '../domaine/piece'
import { assainir, avantsSains, CAISSES_MAX, changeDeCotes, CHANGEMENTS_MAX, DEFIS_MAX, DONNEES_DEFAUT, ESSAIS_MAX, FAVORIS_MAX, inventaireSain, materielSain, memoireSaine, NOM_CAISSE_MAX, NOM_MAX, type Brouillon, type CaisseDAvant, type CaisseRangee, type Donnees, type Favori } from '../domaine/sauvegarde'
import { oublierTransformation } from './transformationGardee'
import { commencerPrefere } from './commencerPrefere'
import { useVue } from './vue'
import { atelierARouvrir, ficheARouvrir, pieceARouvrir, retenirAtelier, retenirFiche, retenirPieceOuverte, type FicheOuverte } from './reouverture'
import { useSaisies } from './saisies'
import { completer, type Completion } from '../domaine/recuperation'
import { MEMOIRE_MAX, retenir, signature, type Memoire, type Proposition } from '../domaine/solveur'
import { compacter, relire } from './lot'
import { dernierTexte, ecritAilleurs, noterDepart, quandReuni, sansEcrire, stockage } from './stockage'

export type Onglet = 'rails' | 'idees' | 'favoris' | 'reglages'
/** Les façons de voir un circuit ouvert. */
export type VueCircuit = 'plan' | 'ensemble' | 'locomotive'

interface Etat extends Donnees {
  onglet: Onglet
  ouvert: Circuit | null
  /** La vue sur laquelle s'ouvre la fiche : le plan, ou le relief quand on a demandé à voir rouler le train. */
  vueOuverture: VueCircuit
  propositions: Proposition[] | null
  // `graine`, `dejaVus` et `recentes` viennent de `Donnees` : ils sont gardés sur
  // l'appareil. `dejaVus` et `recentes` ne repartent de zéro que si les mesures ou la
  // pièce dessinée changent vraiment. Quand la caisse change ils restent : un rail de plus
  // ne doit pas faire revenir ce qui a été montré, et le solveur écarte de lui-même ce
  // qui ne se monte plus. Les circuits montés, eux, sont dans `favoris`.
  /**
   * La mémoire et le lot du sol qu'on vient de quitter, tant qu'aucun lot n'a été montré pour un autre :
   * dans « Ma pièce », chaque touche et chaque glissé changent la pièce. Y revenir (le chiffre effacé est
   * retapé, le meuble est remis à sa place) rend tout, comme si rien n'avait bougé.
   */
  memoireAvant: MemoireAvant | null
  /** « Je veux… » vient de changer : le lot attendu est la réponse à un cran du réglage. */
  enReglage: boolean
  /**
   * La mémoire d'avant ce lot, tant qu'il n'est que la réponse à un cran. Régler encore la rend : les idées passées en
   * route, que personne n'a regardées, ne comptent pas comme déjà vues (issue 385).
   */
  avantReglage: (Memoire & { lot: Proposition[] }) | null
  /** On regarde ce lot-ci pour de bon. */
  finirReglage: () => void
  /** Le circuit gardé qu'on vient de rouvrir parce que le circuit inventé avait sa forme : sa fiche le dit. */
  dejaGarde: string | null
  /** Le circuit reçu par lien qu'on vient de ranger d'office dans « Mes circuits » : sa fiche le dit. */
  recu: string | null
  /** La caisse telle qu'elle était avant le dernier ajout de coffret ou le dernier vidage. */
  avant: Inventaire | null
  /** Les trains tels qu'ils étaient à ce moment-là ; null pour une annulation gardée avant « Mes trains ». */
  materielAvant: Materiel | null
  /**
   * Le dernier « On l'a monté ! » (ou son retrait), tant qu'on peut encore l'annuler.
   * Une fois annulé il reste affiché : rien ne doit bouger sous un doigt qui tape deux fois.
   * « plein » : la boîte est pleine, le circuit n'a pas pu y entrer. Dans l'atelier, `id` vaut `ATELIER`.
   */
  marquage: { id: string; sens: 'monte' | 'retire' | 'plein'; avant: Favori[]; avantOublies: Oubli[]; annule: boolean; avantMontage?: Avancement | null; avantRangement?: Rangement | null; avantEcartes?: Circuit[]; avantRetires?: string[] } | null
  /** Les circuits qu'on vient de ne plus garder : « Garder » les reprend avec leur histoire, tant qu'on ne change pas d'onglet. */
  oublies: Oubli[]
  /** De même, ceux qu'un profil vient de retirer de sa boîte, et que les autres gardent. Jamais gardé sur l'appareil. */
  laches: string[]
  /** Ajoute ou retire un profil (issue 17) ; aucun circuit ne part avec lui. */
  definirProfil: (couleur: CouleurProfil, oui: boolean) => void
  /** Qui joue ; `null` : « Tout le monde ». */
  choisirProfil: (profil: CouleurProfil | null) => void
  /** `sorti` : au bout du guide, les rails vraiment posés et les pièces introuvables, pour le rangement. */
  marquerMonte: (c: Circuit, sorti?: { elements: Element[]; manque: Inventaire; trous?: number[] }) => void
  retirerMonte: (c: Circuit) => void
  annulerMarquage: () => void
  annuler: () => void
  /** Les ajouts faits hors de « Mes rails », chacun avec la caisse qu'il a donnée : on dit celui de la caisse du moment. `fiche` : le circuit d'où l'on a ajouté. */
  ajoutsDits: Array<{ pieces: string; caisse: Inventaire; fiche: string | null }>
  direAjout: (pieces: string, fiche?: string) => void
  /** Les caisses d'avant `avant`, de la plus ancienne à la plus récente : un coffret martelé se défait appui par appui. */
  plusAvant: CaisseDAvant[]
  /** La pièce telle qu'elle était juste avant d'être effacée. */
  pieceAvant: Piece | null
  /** Combien de fois un autre onglet a changé la pièce : « Ma pièce », si elle est ouverte, repart de ce qui est arrivé. */
  pieceVenue: number
  /** Ce que l'appareil contenait avant qu'une copie le remplace : tant qu'on n'a pas rechargé, cela se remet. */
  avantCopie: { avant: Gardees; apres: Copie; ajout?: true; neuf?: true } | null
  /** Ajoute ce qui a été relu d'une sauvegarde abîmée, sans rien retirer ; rend ce qui n'a pas pu entrer. */
  completerCopie: (lu: Donnees) => Completion
  /** Remplace la caisse, les mesures, les circuits gardés, la pièce et le circuit en cours par ceux d'une copie. */
  reprendreCopie: (d: Donnees) => void
  annulerCopie: () => void
  /** « Tout remettre à neuf » : comme une copie vide reprise, qui s'annule de même. Les mesures des rails restent. */
  remettreANeuf: () => void
  remettrePiece: () => void
  /** La pièce effacée part pour de bon de l'appareil. */
  oublierPiece: () => void
  aller: (o: Onglet) => void
  ouvrir: (c: Circuit | null, vue?: VueCircuit) => void
  /** « Miroir » : le circuit ouvert, retourné ; s'il est gardé, c'est retourné qu'on le retrouvera. */
  retournerOuvert: () => void
  /** Le circuit d'où l'on a ouvert « le deuxième », tant que la fiche de l'un des deux est ouverte. Jamais gardé sur l'appareil. */
  paire: Paire | null
  ouvrirDeuxieme: (paire: Omit<Paire, 'revenu'>) => void
  /** Referme la fiche : celle du deuxième circuit rend le premier, les autres rendent la liste. */
  refermer: () => void
  /** `frappe` : un chiffre tapé dans le champ. Si le nombre redevient celui d'avant la saisie, « Annuler » revient aussi. */
  regler: (id: string, quantite: number, frappe?: boolean) => void
  /** Les annulations écartées par la saisie en cours, et la caisse qui les rend. Jamais gardé sur l'appareil. */
  avantFrappe: (Pick<Etat, 'avant' | 'materielAvant' | 'plusAvant'> & { inventaire: Inventaire; id: string; caisse: number }) | null
  /** Compte ses locomotives, ses wagons ou ses voitures. */
  reglerMateriel: (genre: GenreVehicule, quantite: number) => void
  /** `vehicules` : le train du coffret, s'il en contient un. */
  ajouter: (contenu: Inventaire, vehicules?: Partial<Materiel>) => void
  /** Remplace toute la caisse (comptage par photo) ; s'annule comme un ajout. */
  remplacerInventaire: (contenu: Inventaire) => void
  /** La caisse que propose le lien d'ouverture, tant qu'on n'a pas répondu. */
  caisseProposee: CaisseProposee | null
  /** Un lien de caisse ouvert dont rien ne se lit : on le dit, jusqu'à la réponse. */
  lienIllisible: boolean
  /** « ajouter » : le lien devient une caisse de plus, celle qui est ouverte ne change pas. */
  repondreCaisse: (oui: boolean | 'ajouter') => void
  /** Range la caisse ouverte et en ouvre une neuve, vide. Faux : le nom est déjà pris, ou il y a déjà vingt caisses. */
  creerCaisse: (nom: string) => boolean
  /** Range la caisse ouverte et ouvre celle-ci, avec ses rails, ses trains et son « Annuler ». */
  ouvrirCaisse: (id: number) => void
  /** Renomme la caisse ouverte. Faux : une autre porte déjà ce nom. */
  renommerCaisse: (nom: string) => boolean
  /** Donne ce nom à une caisse rangée. Faux : elle n'est plus là, ou une autre porte déjà ce nom. */
  nommerRangee: (id: number, nom: string) => boolean
  /** Supprime la caisse ouverte et ouvre sa voisine ; la dernière ne se supprime pas. */
  supprimerCaisse: () => void
  /** La caisse qu'on vient de supprimer : elle se remet tant qu'on n'a pas changé d'onglet. Jamais gardée sur l'appareil. */
  caisseSupprimee: CaisseRangee | null
  remettreCaisse: () => void
  viderInventaire: () => void
  /** Le dernier changement devient le plus ancien qui s'annule : après un comptage versé, le rendre ne laisse aucun doute. */
  arreterAnnulation: () => void
  definirCotes: (c: Cotes) => void
  /** « Je veux… » ; un objet vide autorise tout de nouveau. */
  definirVoulu: (v: Voulu) => void
  /** Un « + » ou un « − » du panneau : l'avis d'ajustement reste, sinon les boutons remonteraient sous le doigt. */
  reglerVoulu: (v: Voulu) => void
  /** Ce que la caisse a obligé à baisser dans la demande, tant que l'écran le dit. Jamais gardé sur l'appareil. */
  ajustement: { avant: Voulu; apres: Voulu } | null
  oublierAjustement: () => void
  /** La caisse permet de nouveau toute la demande baissée, et l'avis est encore là : elle revient telle quelle. */
  rendreVoulu: () => void
  /** Les demandes baissées, chacune avec la caisse qui la permettait : annuler le changement de caisse rend aussi la demande. */
  demandesDAvant: Array<{ avant: Voulu; apres: Voulu; caisse: Inventaire }>
  /** La caisse ne permet plus toute la demande : on ne garde que ce qu'elle permet, et ce qui est parti ne revient pas seul. */
  ajusterVoulu: (borne: Voulu) => void
  definirNeufs: (oui: boolean) => void
  definirGrand: (v: boolean) => void
  /** « Environ 30 rails » ; `null` : la taille importe peu. */
  definirTaille: (taille: number | null) => void
  definirGarage: (garage: boolean) => void
  /** `rattrapable` faux : la pièce disparaît sans proposer de la remettre (saisie en cours d'une pièce neuve). */
  definirPiece: (p: Piece | null, rattrapable?: boolean) => void
  basculerFavori: (c: Circuit) => void
  /** Donne un nom à un circuit gardé ; sa fiche, si elle est ouverte, le prend aussi. Rien d'écrit : il garde le sien. */
  renommerCircuit: (c: Circuit, nom: string) => void
  /** « Ne plus le proposer », et son contraire. */
  basculerEcart: (c: Circuit) => void
  /** `essai` : le lot est fait pour le coffret d'essai, la caisse étant vide. Il n'entre pas dans la mémoire de ce qui a été montré. */
  definirPropositions: (p: Proposition[] | null, graine: number, essai?: boolean) => void
  /** Un circuit ouvert sans passer par la liste (« Surprends-moi », « Le circuit du jour ») : il compte comme montré. */
  noterMontre: (p: Proposition, essai: boolean) => void
  /** Ce qui a été montré pour le coffret d'essai, caisse vide : à part de `dejaVus`, qui vaut pour la vraie caisse. */
  memoireEssai: Memoire
  /** Ouvre l'atelier : sur le brouillon en cours, ou sur les pièces d'un circuit à retoucher. */
  ouvrirAtelier: (depuis?: Circuit, origine?: Circuit) => void
  fermerAtelier: () => void
  /** L'écran des défis, par-dessus les onglets. */
  defis: boolean
  montrerDefis: (oui: boolean) => void
  /** La planche à cocher, par-dessus les onglets. */
  collection: boolean
  montrerCollection: (oui: boolean) => void
  /** Les circuits de rêve, ouverts depuis « Mes rails ». */
  reves: boolean
  montrerReves: (oui: boolean) => void
  /** « Croiser deux trains », ouvert depuis « Mes rails ». */
  croiser: boolean
  montrerCroiser: (oui: boolean) => void
  /** « Ma pièce », ouverte depuis les idées ou depuis la fiche d'un circuit : on revient d'où l'on venait. Retenue pour l'onglet seulement. */
  pieceOuverte: boolean
  montrerPiece: (oui: boolean) => void
  /** La liste des écartés laissée ouverte : au retour d'une fiche, elle l'est encore. Jamais gardé sur l'appareil. */
  ecartesDeplies: boolean
  /** La vignette qu'on vient d'ouvrir : au retour, la planche s'y replace. */
  vignette: { cle: string; numero: number; monte: boolean } | null
  /** Ouvre l'atelier sur ce défi ; le circuit personnel attend à l'écart (`horsDefi`). */
  releverDefi: (cle: string) => void
  noterDefi: (cle: string) => void
  /**
   * `apres` : le rail après lequel les poser (-1 : avant le premier) ; au bout, sauf avis contraire.
   * `quoi` : le nom du geste pour l'annuler, quand c'est « Finir tout seul » qui pose.
   */
  poser: (pieces: Element[], apres?: number, quoi?: Quoi) => void
  /** Met ces pièces à la place de `combien` rails à partir de `debut` (« Remplacer par… »). */
  remplacer: (debut: number, combien: number, pieces: Element[]) => void
  /** Enlève un rail au milieu, avec son jumeau s'il est d'une paire. */
  enleverRail: (rang: number) => void
  /** Retire la dernière pièce, ou les `combien` dernières. */
  retirer: (combien?: number) => void
  effacerBrouillon: () => void
  /** Les gestes faits sur le circuit de l'atelier. Jamais gardés sur l'appareil : un rechargement les oublie, pas le circuit. */
  historique: Historique
  /** Annule le dernier geste de l'atelier, ou refait le dernier annulé. */
  rejouerGeste: (sens: Sens) => void
  reprendreBrouillon: () => void
  nommerBrouillon: (nom: string) => void
  /** Range la boucle finie dans « Mes circuits » et l'ouvre. */
  garderBrouillon: () => void
  /** Retient où en est le guide de montage de ce circuit ; à zéro, il n'y a plus rien à reprendre. */
  noterMontage: (c: Circuit, etape: number, absentes: number[], adapte?: Element[], appuis?: Pick<Avancement, 'appui' | 'sansAppui'>) => void
  oublierMontage: () => void
  /** Le guide est fini sans que rien ne se marque (« Jeu tranquille ») : le rangement repart de zéro, avec les rails vraiment posés et les pièces introuvables. */
  preparerRangement: (c: Circuit, elements: Element[], manque: Inventaire, trous?: number[]) => void
  /** Retient ce qui est déjà remis dans la caisse ; `null` : tout est rangé. La caisse, elle, ne change jamais. */
  noterRangement: (r: Rangement | null) => void
  /** Les décors posés à la main sur ce circuit. */
  definirDecors: (circuit: Circuit, liste: DecorPose[]) => void
}

export interface Paire {
  premier: Circuit
  /** Ses rails échangés, s'il en a : le montage du deuxième prend la place où ils étaient retenus. */
  adapte: Element[] | null
  /** Le deuxième circuit tel qu'il a été trouvé, et le reste de la caisse pour lequel il vaut. */
  trouve: Proposition
  reste: string
  /** On est de retour sur le premier. */
  revenu: boolean
}

interface MemoireAvant {
  piece: Piece | null
  inventaire: Inventaire
  dejaVus: string[]
  recentes: string[]
  propositions: Proposition[] | null
}

/** L'ajout hors de « Mes rails » qui a donné la caisse du moment, tant qu'il peut s'annuler. */
export const dernierAjout = (s: Pick<Etat, 'avant' | 'ajoutsDits' | 'inventaire'>) => (s.avant ? s.ajoutsDits.find((a) => a.caisse === s.inventaire) : undefined)

/** Un circuit redevient possible : un lot vide, à l'écran ou mis de côté, ne l'est peut-être plus. */
function relancerSiVide(s: Etat): Pick<Etat, 'propositions' | 'memoireAvant'> {
  const vide = (lot: Proposition[] | null) => (lot?.length === 0 ? null : lot)
  return { propositions: vide(s.propositions), memoireAvant: s.memoireAvant && { ...s.memoireAvant, propositions: vide(s.memoireAvant.propositions) } }
}

/** Le lot à l'écran garde sa mémoire tant qu'il lui reste une idée à montrer ; sinon on en cherche un autre. */
function relancerSiEpuise(s: Etat, ecartes: Circuit[], favoris: Favori[]): Partial<Etat> {
  const montre = (p: Proposition) => !estEcarte(ecartes, p.circuit) && !(s.neufs && trouver(favoris, p.circuit)?.monte)
  return s.propositions && s.propositions.length > 0 && !s.propositions.some(montre) ? { propositions: null, graine: s.graine + 1 } : {}
}

/**
 * Ce circuit n'est plus écarté : on l'a rétabli, gardé ou monté. Il redevient une idée comme une neuve,
 * et un écran que les écartés avaient vidé cherche de nouveau.
 */
function sansEcart(s: Etat, c: Circuit): Partial<Etat> {
  if (!estEcarte(s.ecartes, c)) return {}
  const cle = signature(c)
  return {
    ecartes: retablir(s.ecartes, c),
    dejaVus: s.dejaVus.filter((x) => x !== cle),
    ...relancerSiVide(s),
  }
}

/**
 * Le sol change : ce qui a été montré ne vaut plus, la recherche repart de zéro. Sauf si l'on revient
 * au sol d'où l'on était parti sans avoir vu d'autre lot entre-temps : sa mémoire reprend sa place,
 * et son lot aussi si la caisse n'a pas bougé.
 */
function changerDeSol(s: Etat, piece: Piece | null): Partial<Etat> {
  const depart = s.memoireAvant
  if (depart && memeSol(piece, depart.piece)) {
    // Ses circuits ont pu être écartés entre-temps : un lot dont plus rien ne se montre laissait l'écran vide (issue 438).
    const lot = depart.inventaire === s.inventaire ? depart.propositions : null
    return { dejaVus: depart.dejaVus, recentes: depart.recentes, propositions: lot, memoireAvant: null, ...relancerSiEpuise({ ...s, propositions: lot }, s.ecartes, s.favoris) }
  }
  return {
    dejaVus: [],
    recentes: [],
    propositions: null,
    memoireAvant: depart ?? { piece: s.piece, inventaire: s.inventaire, dejaVus: s.dejaVus, recentes: s.recentes, propositions: s.propositions },
  }
}

const BROUILLON_VIDE: Brouillon = { elements: [], nom: '' }

/** Le circuit en cours dans l'atelier n'a pas encore d'identifiant : c'est sous ce nom que l'avis de boîte pleine le désigne. */
export const ATELIER = 'atelier'

const lettres = (elements: Element[]) => elements.map(lettre).join('')

/**
 * Le brouillon, s'il y a vraiment un circuit en cours : au moins une pièce, et
 * autre chose que la copie intacte du circuit qu'on a ouvert pour le retoucher.
 */
export function brouillonEnCours(b: Brouillon | null): Brouillon | null {
  if (!b || b.elements.length === 0) return null
  return b.origine !== undefined && b.origine === lettres(b.elements) ? null : b
}

const lienPresent = () => typeof window !== 'undefined' && /[#&](circuit|caisse)=/.test(window.location.hash)

/** Ce qu'un circuit retouché reprend de celui d'avant ; `null` s'il n'en vient pas, ou s'il a déjà ses décors. */
export function decorsEmportes(s: Pick<Etat, 'decors' | 'cotes'>, b: Brouillon): { neuf: Circuit; avant: DecorPose[]; suivis: DecorPose[] } | null {
  if (b.neuf) return null
  const code = b.decorsDe ?? b.origine
  const elements = code ? decoder(code) : null
  if (!elements) return null
  const cat = indexer(catalogue(s.cotes))
  const neuf: Circuit = { id: '', nom: '', elements: b.elements }
  const ancien: Circuit = { id: '', nom: '', elements }
  if (decorsDu(s.decors, neuf, cat).cle !== null) return null
  const { liste } = decorsDu(s.decors, ancien, cat)
  return liste.length > 0 ? { neuf, avant: liste, suivis: suivreRetouche(liste, ancien, neuf, cat, s.cotes.largeur) } : null
}

function emporterDecors(s: Pick<Etat, 'decors' | 'cotes'>, b: Brouillon): Partial<Pick<Etat, 'decors'>> {
  const e = decorsEmportes(s, b)
  return e ? { decors: rangerDecors(s.decors, encoder(e.neuf), e.suivis) } : {}
}

/** Le circuit de l'atelier change au rang `ici`, et le geste se retient pour l'annuler. */
function geste(s: Pick<Etat, 'brouillon' | 'brouillonAvant' | 'historique'>, elements: Element[], quoi: Quoi, ici?: number): Pick<Etat, 'brouillon' | 'historique' | 'marquage'> {
  const brouillon = avecPieces(s.brouillon ?? BROUILLON_VIDE, elements, quoi !== 'retrait')
  return { brouillon, historique: noter(s.historique, s, { brouillon, brouillonAvant: s.brouillonAvant }, quoi, ici), marquage: null }
}

/** Un montage ou un rangement est commencé pour ce circuit, écrit ainsi. */
const enRoute = (s: Pick<Etat, 'montage' | 'rangement'>, c: Circuit) => s.montage?.circuit === encoder(c) || resteARanger(s.rangement, c)

/**
 * Gardé puis retourné, un circuit s'ouvre retourné, même depuis une idée qui le montre à l'endroit ; et commencé sous
 * l'écriture du circuit gardé, il s'ouvre sous elle, là où l'on en était. Sinon il s'ouvre comme il a été trouvé. Sa carte, dans les idées, suit la même règle.
 */
export function duBonCote(s: Pick<Etat, 'favoris' | 'montage' | 'rangement'>, c: Circuit): Circuit {
  const garde = trouver(s.favoris, c)?.circuit
  if (!garde || garde === c || enRoute(s, c) || (memeCote(garde, c) && !enRoute(s, garde))) return c
  return { ...c, elements: garde.elements }
}

/** L'atelier se ferme, par son bouton ou parce qu'un lien arrive : une copie à laquelle on n'a rien changé rend sa place au circuit d'avant. */
function quitterAtelier(s: Pick<Etat, 'horsDefi' | 'essais' | 'brouillon' | 'brouillonAvant'>): Partial<Pick<Etat, 'horsDefi' | 'essais' | 'brouillon' | 'brouillonAvant'>> {
  if (s.horsDefi) return quitterDefi(s)
  const intact = s.brouillon !== null && s.brouillon.elements.length > 0 && brouillonEnCours(s.brouillon) === null
  if (!intact) return {}
  // Celui qu'on a effacé ne revient pas tout seul : il attend toujours « Reprendre mon circuit ».
  return s.brouillonAvant?.efface ? { brouillon: null } : { brouillon: s.brouillonAvant, brouillonAvant: null }
}

/**
 * « Le pont » qu'on modifie devient « Le pont (2) » : gardé sous le nom de l'ancien, on ne savait plus lequel était
 * lequel (issue 153). Un nom que personne n'a encore pris reste tel quel. Le nom se change dans l'atelier ; refermé sans rien changer, il ne sert pas.
 */
function nomDeCopie(nom: string, favoris: Favori[]): string {
  const propre = nomPropre(nom, NOM_MAX)
  // « Le pont (2) » donne « Le pont (3) » ; un nombre écrit par la famille, « Le pont (2024) », reste dans le nom.
  const pris = (n: string) => favoris.some((f) => f.circuit.nom === n)
  if (!pris(propre)) return propre
  const base = propre.replace(/ \([2-9]\d?\)$/, '')
  if (!base) return ''
  for (let n = 2; ; n++) {
    const suite = ` (${n})`
    const essai = `${couperNom(base, NOM_MAX - suite.length).trimEnd()}${suite}`
    if (!pris(essai)) return essai
  }
}

/** On sort d'un défi : l'essai est retenu, et le circuit personnel retrouve sa place. */
function quitterDefi(s: Pick<Etat, 'horsDefi' | 'essais' | 'brouillon'>): Partial<Pick<Etat, 'horsDefi' | 'essais' | 'brouillon' | 'brouillonAvant'>> {
  if (!s.horsDefi) return {}
  const essai = s.brouillon
  const autres = s.essais.filter((b) => b.defi !== essai?.defi)
  return { ...s.horsDefi, horsDefi: null, essais: essai?.defi && essai.elements.length > 0 ? [...autres, essai].slice(-ESSAIS_MAX) : autres }
}

/** « Je veux… » change : le lot suivant est à chercher, et celui d'un cran qu'on n'a fait que traverser s'oublie. */
function autreDemande(s: Etat) {
  const a = s.avantReglage
  return { ...(a && a.lot === s.propositions ? { dejaVus: a.dejaVus, recentes: a.recentes } : {}), avantReglage: null, enReglage: true, propositions: null, memoireAvant: null, marquage: null }
}

/** Ce qu'une copie contient. */
type Copie = Pick<Donnees, 'idCaisse' | 'nomCaisse' | 'autresCaisses' | 'inventaire' | 'materiel' | 'cotes' | 'favoris' | 'piece' | 'brouillon' | 'defisReussis' | 'ecartes' | 'montesRetires' | 'voulu' | 'decors' | 'profils'>
const copie = (d: Donnees): Copie => ({
  idCaisse: d.idCaisse, nomCaisse: d.nomCaisse, autresCaisses: d.autresCaisses,
  inventaire: d.inventaire, materiel: d.materiel, cotes: d.cotes, favoris: d.favoris, piece: d.piece, brouillon: d.brouillon, defisReussis: d.defisReussis,
  ecartes: d.ecartes, montesRetires: d.montesRetires, decors: d.decors, profils: d.profils,
  // « Je veux 5 tunnels » valait pour la caisse d'avant : la demande repart de zéro.
  voulu: {},
})

/** Tout ce que l'appareil garde : c'est ce qu'une annulation doit rendre, montage en cours et idées déjà vues compris. */
type Gardees = Donnees & { avant: Inventaire | null; materielAvant: Materiel | null; plusAvant: CaisseDAvant[]; pieceAvant: Piece | null }
const gardees = (s: Gardees): Gardees => ({
  idCaisse: s.idCaisse, nomCaisse: s.nomCaisse, autresCaisses: s.autresCaisses, plusAvant: s.plusAvant,
  inventaire: s.inventaire, materiel: s.materiel, cotes: s.cotes, cotesRevues: true, favoris: s.favoris, piece: s.piece, voulu: s.voulu,
  avant: s.avant, materielAvant: s.materielAvant, pieceAvant: s.pieceAvant,
  brouillon: s.brouillon, brouillonAvant: s.brouillonAvant, atelier: false, graine: s.graine, dejaVus: s.dejaVus, recentes: s.recentes, montage: s.montage, rangement: s.rangement,
  defisReussis: s.defisReussis, horsDefi: s.horsDefi, essais: s.essais, ecartes: s.ecartes, montesRetires: s.montesRetires, neufs: s.neufs, grand: s.grand, garage: s.garage, taille: s.taille, decors: s.decors, profils: s.profils, profil: s.profil,
})

/**
 * Le remplacement se rattrape tant que rien n'a changé depuis : dès qu'on a touché à la caisse, aux mesures,
 * aux circuits ou à la pièce, annuler effacerait ce travail sans prévenir. Passer d'une caisse à l'autre pour vérifier ne change rien.
 */
export function copieAnnulable(s: Copie & { avantCopie: { avant: Gardees; apres: Copie } | null }): boolean {
  const a = s.avantCopie?.apres
  if (!a) return false
  const rangees = (c: Copie) => toutes({ ...c, avant: null, materielAvant: null, plusAvant: [] })
  return (Object.keys(a) as Array<keyof Copie>).every((cle) => (CLES_CAISSES as readonly string[]).includes(cle) || a[cle] === s[cle]) && memesCaisses(rangees(a), rangees(s))
}


/** Ce circuit entre dans la boîte du profil qui joue : neuf, il n'est qu'à lui. Rien ne change sans profil. */
function pourLeProfil(s: Pick<Etat, 'favoris' | 'profil' | 'profils'>, favoris: Favori[], c: Circuit): Favori[] {
  const deja = trouver(favoris, c)
  return deja ? attribuer(favoris, deja, s.profil, s.profils, !trouver(s.favoris, c)) : favoris
}

function oublierFragment() {
  if (typeof window !== 'undefined' && window.location.hash) {
    // L'état de l'entrée reste : il dit au bouton « retour » combien d'écrans sont ouverts (voir `retour.ts`).
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
  }
}

/** À garder avant un grand changement de la caisse : elle-même, au-dessus de celles déjà retenues. */
function empilerCaisse(s: Etat): Pick<Etat, 'avant' | 'materielAvant' | 'plusAvant' | 'ajustement'> {
  const dessous = s.avant ? [...s.plusAvant, { inventaire: s.avant, materiel: s.materielAvant }] : []
  return { avant: s.inventaire, materielAvant: s.materiel, plusAvant: dessous.slice(-(CHANGEMENTS_MAX - 1)), ajustement: null }
}

const memesPieces = (a: Inventaire, b: Inventaire) => Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([id, q]) => b[id] === q)

/** Ce qui est gardé en plus des données : les caisses et la pièce d'avant, pour annuler. */
function relireAnnulations(brut: unknown, sain: Donnees): Pick<Etat, 'avant' | 'materielAvant' | 'plusAvant' | 'pieceAvant'> {
  const o = brut as { avant?: unknown; plusAvant?: unknown; materielAvant?: unknown; pieceAvant?: unknown } | null
  const avant = inventaireSain(o?.avant)
  return {
    avant,
    materielAvant: avant ? materielSain(o?.materielAvant) : null,
    plusAvant: avant ? avantsSains(o?.plusAvant) : [],
    // La pièce effacée n'est proposée que s'il n'y a pas de pièce, et relue comme elle : bornée, meubles entre les murs.
    pieceAvant: sain.piece ? null : assainirPiece(o?.pieceAvant),
  }
}

/**
 * Une autre caisse s'ouvre : les idées se cherchent de nouveau, et « Je veux 5 tunnels » ou « environ 30 rails » valaient pour la caisse d'avant.
 * Le reste ne bouge pas : circuits gardés, montage en cours, atelier, pièce, et la mémoire des idées déjà vues.
 */
function changerDeCaisse(s: Etat, caisses: Caisses): Partial<Etat> {
  return { ...caisses, propositions: null, memoireAvant: null, voulu: Object.keys(s.voulu).length > 0 ? {} : s.voulu, taille: null, ajustement: null, marquage: null, paire: null }
}

const NOM = 'tchoutchou-v1'

/** Un lot d'idées ne vaut que pour ce qui a servi à le chercher. */
const DEMANDE = ['inventaire', 'cotes', 'piece', 'voulu', 'neufs', 'grand', 'garage', 'taille', 'ecartes'] as const

/**
 * Un autre onglet a changé ce que l'appareil garde. Celui-ci prend les données (caisse, circuits, étoiles…)
 * et garde sa place : l'écran ouvert, le lot d'idées tant qu'il vaut encore, et le défi en cours.
 * Le circuit personnel, lui, est le même partout : deux ateliers ouverts montrent le même.
 */
export function suivre(brut: unknown, s: Etat): Partial<Etat> {
  const sain = assainir(brut)
  // Le circuit personnel de l'autre onglet, même s'il est en plein défi.
  const perso = { ...sain, ...quitterDefi(sain) }
  const lu: Partial<Etat> = { ...sain, ...relireAnnulations(brut, sain), brouillon: perso.brouillon, brouillonAvant: perso.brouillonAvant, horsDefi: null, essais: perso.essais }
  delete lu.atelier
  // Chaque onglet a son profil (issue 1107) ; seul un profil retiré ailleurs s'en va d'ici.
  lu.profil = s.profil && sain.profils.includes(s.profil) ? s.profil : null
  // Le numéro du lot va avec le lot affiché ici.
  delete lu.graine
  if (s.atelier && s.horsDefi) {
    // Un défi est ouvert ici : son circuit reste sous les doigts, et c'est le personnel, mis à l'écart, qui suit.
    lu.horsDefi = { brouillon: perso.brouillon, brouillonAvant: perso.brouillonAvant }
    delete lu.brouillon
    delete lu.brouillonAvant
  } else if (s.atelier && s.brouillon && s.brouillon.elements.length > 0 && !brouillonEnCours(s.brouillon) && lettres(perso.brouillon?.elements ?? []) !== lettres(s.brouillon.elements)) {
    // Une copie encore intacte est ouverte ici : elle reste sous les doigts, et le circuit en cours de l'autre onglet attend à côté.
    delete lu.brouillon
    lu.brouillonAvant = brouillonEnCours(perso.brouillon) ?? perso.brouillonAvant
  }
  // Ce qui n'a pas changé reste le même objet : rien ne se recalcule, et une copie reprise peut encore s'annuler.
  for (const cle of Object.keys(lu) as Array<keyof Etat>) if (JSON.stringify(lu[cle]) === JSON.stringify(s[cle])) delete lu[cle]
  const perime = DEMANDE.some((cle) => cle in lu)
  return {
    ...lu,
    ...(perime || s.propositions === null ? { propositions: changeDeCotes(brut) ? null : relire((brut as { lot?: unknown }).lot), graine: sain.graine, memoireAvant: null } : {}),
    // Renommé dans l'autre onglet : la fiche ouverte ici le suit.
    ...(lu.favoris?.some((f) => f.circuit.id === s.ouvert?.id) ? { ouvert: avecSonNom(lu.favoris, s.ouvert!) } : {}),
    ...('piece' in lu ? { pieceVenue: s.pieceVenue + 1 } : {}),
    // « Annuler » remettrait les circuits d'avant, sans ce que l'autre onglet vient d'y ranger.
    ...('favoris' in lu || 'ecartes' in lu || 'montesRetires' in lu ? { marquage: null } : {}),
  }
}

/** Le lien de caisse auquel on n'a pas répondu : un détour vide l'adresse, et un rechargement ne doit pas perdre la question. */
const NOM_LIEN = 'tchoutchou-lien-caisse'
function retenirLienCaisse(lien: string | null) {
  try {
    if (lien && depuisLienCaisse(lien)) window.sessionStorage.setItem(NOM_LIEN, lien)
    else window.sessionStorage.removeItem(NOM_LIEN)
  } catch {
    // Sans mémoire d'onglet, un rechargement oublie la question : le lien se rouvre.
  }
}
function lienEnAttente(): string {
  if (/[#&](circuit|caisse)=/.test(window.location.hash)) return window.location.hash
  try {
    return window.sessionStorage.getItem(NOM_LIEN) ?? ''
  } catch {
    return ''
  }
}

const lienCaisse = typeof window === 'undefined' ? null : depuisLienCaisse(lienEnAttente())
if (lienCaisse) retenirLienCaisse(lienEnAttente())
const lienIllisible = typeof window !== 'undefined' && lienCaisseIllisible(window.location.hash)

export const useMagasin = create<Etat>()(
  persist(
    (set, get) => ({
      ...DONNEES_DEFAUT,
      // On arrive devant des circuits et un train, pas devant un formulaire : la caisse se remplit depuis son wagon.
      onglet: lienCaisse || lienIllisible ? 'rails' : 'idees',
      caisseProposee: lienCaisse,
      lienIllisible,
      repondreCaisse: (oui) => {
        oublierFragment()
        retenirLienCaisse(null)
        set((s) => {
          const lu = s.caisseProposee
          if (!lu) return { lienIllisible: false }
          if (!oui) return { caisseProposee: null }
          const caisses = toutes(s)
          if (oui === 'ajouter') {
            if (caisses.length >= CAISSES_MAX) return {}
            const neuve = { ...caisseNeuve(caisses, nomLibre(caisses, 'Caisse reçue'), Date.now()), inventaire: lu.inventaire, materiel: assainirMateriel(lu.materiel) }
            return { caisseProposee: null, caisseSupprimee: null, ...changerDeCaisse(s, ouvrirParmi([...caisses, neuve], neuve.id)) }
          }
          return {
            caisseProposee: null,
            inventaire: lu.inventaire,
            materiel: assainirMateriel({ ...s.materiel, ...lu.materiel }),
            propositions: null,
            ...empilerCaisse(s),
          }
        })
      },
      creerCaisse: (saisi) => {
        const caisses = toutes(get())
        const nom = nomPropre(saisi, NOM_CAISSE_MAX) || nomLibre(caisses, 'Caisse', caisses.length + 1)
        if (caisses.length >= CAISSES_MAX || nomPris(caisses, nom)) return false
        const neuve = caisseNeuve(caisses, nom, Date.now())
        set((s) => ({ caisseSupprimee: null, ...changerDeCaisse(s, ouvrirParmi([...caisses, neuve], neuve.id)) }))
        return true
      },
      ouvrirCaisse: (id) => set((s) => (id === s.idCaisse || !s.autresCaisses.some((c) => c.id === id) ? {} : changerDeCaisse(s, ouvrirParmi(toutes(s), id)))),
      renommerCaisse: (saisi) => {
        const s = get()
        const nom = nomPropre(saisi, NOM_CAISSE_MAX)
        if (nomPris(s.autresCaisses, nom)) return false
        set({ nomCaisse: nom })
        return true
      },
      nommerRangee: (id, saisi) => {
        const s = get()
        const nom = nomPropre(saisi, NOM_CAISSE_MAX)
        if (nom === '' || !s.autresCaisses.some((c) => c.id === id) || nomPris(toutes(s).filter((c) => c.id !== id), nom)) return false
        set({ autresCaisses: s.autresCaisses.map((c) => (c.id === id ? { ...c, nom } : c)) })
        return true
      },
      caisseSupprimee: null,
      supprimerCaisse: () =>
        set((s) => {
          const caisses = toutes(s)
          const rang = caisses.findIndex((c) => c.id === s.idCaisse)
          const voisine = caisses[rang - 1] ?? caisses[rang + 1]
          if (!voisine) return {}
          return { caisseSupprimee: caisses[rang]!, ...changerDeCaisse(s, ouvrirParmi(caisses.filter((c) => c.id !== s.idCaisse), voisine.id)) }
        }),
      remettreCaisse: () =>
        set((s) => {
          const remise = s.caisseSupprimee
          const caisses = toutes(s)
          // Remettre n'est pas créer : deux fenêtres ont pu dépasser le nombre permis, la caisse revient quand même.
          if (!remise || caisses.some((c) => c.id === remise.id)) return { caisseSupprimee: null }
          const nom = nomPris(caisses, remise.nom) ? nomLibre(caisses, remise.nom || 'Caisse', 2) : remise.nom
          return { caisseSupprimee: null, ...changerDeCaisse(s, ouvrirParmi([...caisses, { ...remise, nom }], remise.id)) }
        }),
      vueOuverture: 'plan',
      memoireEssai: { dejaVus: [], recentes: [] },
      // Un lien partagé ouvre directement son circuit.
      ouvert: typeof window === 'undefined' ? null : depuisFragment(window.location.hash),
      propositions: null,
      avant: null,
      plusAvant: [],
      ajoutsDits: [],
      direAjout: (pieces, fiche) => set((s) => ({ ajoutsDits: [...s.ajoutsDits, { pieces, caisse: s.inventaire, fiche: fiche ?? null }].slice(-CHANGEMENTS_MAX) })),
      materielAvant: null,
      marquage: null,
      oublies: [],
      laches: [],
      definirProfil: (couleur, oui) =>
        set((s) => {
          const profils = assainirProfils(oui ? [...s.profils, couleur] : s.profils.filter((c) => c !== couleur))
          return { profils, profil: profils.find((c) => c === s.profil) ?? null, laches: [], marquage: null }
        }),
      choisirProfil: (profil) => set((s) => ({ profil: s.profils.find((c) => c === profil) ?? null, laches: [], oublies: [], marquage: null })),
      memoireAvant: null,
      dejaGarde: null,
      recu: null,
      defis: false,
      montrerDefis: (defis) => set({ defis }),
      collection: false,
      montrerCollection: (collection) => set({ collection, vignette: null }),
      reves: false,
      montrerReves: (reves) => set({ reves }),
      croiser: false,
      montrerCroiser: (croiser) => set({ croiser }),
      pieceOuverte: false,
      montrerPiece: (pieceOuverte) => set({ pieceOuverte }),
      vignette: null,
      ecartesDeplies: false,
      marquerMonte: (c, sorti) =>
        set((s) => {
          // Un circuit qu'on vient de ne plus garder revient d'abord avec son compte.
          const base = reprendre(s.favoris, s.oublies, c) ?? { favoris: s.favoris, oublies: s.oublies }
          const favoris = pourLeProfil(s, marquer(base.favoris, c, Date.now()), c)
          const marquage = { id: c.id, avant: s.favoris, avantOublies: s.oublies, annule: false }
          // Un nouveau montage : le rangement de ce circuit repart de zéro, avec ce que le guide sait des pièces sorties.
          if (sorti) oublierTransformation()
          const rangement = sorti ? commencerRangement(c, sorti.elements, sorti.manque, sorti.trous) : rangementDe(s.rangement, c) ? null : s.rangement
          if (!trouver(favoris, c)) return { rangement, marquage: { ...marquage, sens: 'plein' } }
          // Monté : son guide n'est plus à reprendre.
          const montage = s.montage?.circuit === encoder(c) ? null : s.montage
          return { favoris, ...sansEcart(s, c), ...relancerSiEpuise(s, s.ecartes, favoris), oublies: base.oublies, montage, rangement, marquage: { ...marquage, sens: 'monte', avantMontage: s.montage, avantRangement: s.rangement, avantEcartes: s.ecartes } }
        }),
      retirerMonte: (c) =>
        set((s) => ({
          favoris: retirerMarque(s.favoris, c),
          montesRetires: s.montesRetires.filter((cle) => cle !== signature(c)),
          ...relancerSiVide(s),
          marquage: { id: c.id, sens: 'retire', avant: s.favoris, avantOublies: s.oublies, avantRetires: s.montesRetires, annule: false },
        })),
      annulerMarquage: () =>
        set((s) =>
          s.marquage && !s.marquage.annule && s.marquage.sens !== 'plein'
            ? {
                favoris: s.marquage.avant,
                ...relancerSiVide(s),
                oublies: s.marquage.avantOublies,
                // « Annuler » rend aussi le guide laissé en route.
                montage: s.marquage.avantMontage !== undefined ? s.marquage.avantMontage : s.montage,
                rangement: s.marquage.avantRangement !== undefined ? s.marquage.avantRangement : s.rangement,
                ecartes: s.marquage.avantEcartes ?? s.ecartes,
                montesRetires: s.marquage.avantRetires ?? s.montesRetires,
                marquage: { ...s.marquage, annule: true },
              }
            : {},
        ),
      annuler: () =>
        set((s) => {
          if (!s.avant) return {}
          const dessous = s.plusAvant.at(-1)
          // La demande n'a pas été changée depuis : elle revient avec la caisse qui la permettait.
          const demande = s.demandesDAvant.at(-1)
          const rendue = demande && demande.apres === s.voulu && demande.caisse === s.avant
          return {
            ajustement: null,
            ...(rendue ? { voulu: demande.avant, demandesDAvant: s.demandesDAvant.slice(0, -1) } : {}),
            inventaire: s.avant, materiel: s.materielAvant ?? s.materiel, propositions: null,
            avant: dessous?.inventaire ?? null, materielAvant: dessous?.materiel ?? null, plusAvant: s.plusAvant.slice(0, -1),
          }
        }),
      aller: (onglet) => {
        oublierFragment()
        set({ onglet, ouvert: null, defis: false, collection: false, reves: false, croiser: false, pieceOuverte: false, ecartesDeplies: false, marquage: null, paire: null, oublies: [], laches: [], dejaGarde: null, recu: null, ajustement: null, caisseSupprimee: null })
      },
      ouvrir: (ouvert, vue = 'plan') => {
        if (!ouvert) oublierFragment()
        const { favoris, defis, collection } = get()
        // Gardé sous un nom à lui, il le porte aussi quand on l'ouvre depuis les idées. Un défi et une vignette gardent leur titre.
        if (ouvert && !defis && !collection) ouvert = duBonCote(get(), avecSonNom(favoris, ouvert))
        set({ ouvert, vueOuverture: vue, pieceOuverte: false, marquage: null, dejaGarde: null, recu: null, paire: null, avantReglage: null })
      },
      retournerOuvert: () => {
        const c = get().ouvert
        if (!c) return
        // L'adresse d'un lien rouvrirait l'ancien côté ; pas gardé, c'est elle seule qui le retrouve : elle se retourne aussi.
        if (trouver(get().favoris, c)) oublierFragment()
        else if (typeof window !== 'undefined' && window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search + versFragment(retourner(c)))
        set((s) => {
          const ouvert = retourner(c)
          // Les écritures sous lesquelles ce circuit est retenu, et qui se retournent avec lui.
          const siennes = new Set([encoder(c)])
          const suivreLeMiroir = (f: Favori): Favori => {
            // Le circuit gardé prend les rails affichés. Sauf si son montage est retenu sous une autre écriture que celle-ci : il garde la sienne.
            if (siennes.has(encoder(f.circuit)) || !enRoute(s, f.circuit)) return { ...f, circuit: { ...f.circuit, elements: ouvert.elements } }
            if (memeCote(f.circuit, ouvert)) return f
            siennes.add(encoder(f.circuit))
            return { ...f, circuit: retourner(f.circuit) }
          }
          const garde = trouver(s.favoris, c)
          // Retiré à l'instant : « Garder » le reprendra tel qu'il est affiché.
          const retire = trouver(s.oublies.map((o) => o.favori), c)
          return {
            ouvert,
            marquage: null,
            ...(garde ? { favoris: s.favoris.map((f) => (f === garde ? suivreLeMiroir(f) : f)) } : {}),
            ...(retire ? { oublies: s.oublies.map((o) => (o.favori === retire ? { ...o, favori: suivreLeMiroir(retire) } : o)) } : {}),
            ...(s.montage && siennes.has(s.montage.circuit) ? { montage: montageEnMiroir(s.montage) } : {}),
            ...(s.rangement && siennes.has(s.rangement.circuit) ? { rangement: rangementEnMiroir(s.rangement) } : {}),
          }
        })
      },
      paire: null,
      ouvrirDeuxieme: (paire) => {
        get().ouvrir(paire.trouve.circuit)
        set({ paire: { ...paire, revenu: false } })
      },
      refermer: () => {
        const { paire, ouvrir } = get()
        const retour = paire && !paire.revenu
        ouvrir(retour ? paire.premier : null)
        if (retour) set({ paire: { ...paire, revenu: true } })
      },
      avantFrappe: null,
      regler: (id, quantite, frappe = false) =>
        set((s) => {
          const inventaire = { ...s.inventaire }
          const q = Math.max(0, Math.min(999, Math.floor(quantite)))
          // La même quantité : rien à recalculer.
          if (q === (s.inventaire[id] ?? 0)) return {}
          if (q > 0) inventaire[id] = q
          else delete inventaire[id]
          const suite = { inventaire, propositions: null, ajustement: null }
          const ecartees = s.avantFrappe
          // Le même champ, et rien d'autre n'a bougé : « 12 », effacé puis retapé, n'a rien changé.
          if (frappe && ecartees?.id === id && ecartees.caisse === s.idCaisse && !s.avant && memesPieces(inventaire, ecartees.inventaire)) {
            const { avant, materielAvant, plusAvant } = ecartees
            return { ...suite, inventaire: ecartees.inventaire, avant, materielAvant, plusAvant, avantFrappe: null }
          }
          const avantFrappe = !frappe ? null : s.avant ? { id, caisse: s.idCaisse, inventaire: s.inventaire, avant: s.avant, materielAvant: s.materielAvant, plusAvant: s.plusAvant } : ecartees?.id === id ? ecartees : null
          return { ...suite, avant: null, materielAvant: null, plusAvant: [], avantFrappe }
        }),
      // Les trains ne changent rien aux circuits possibles : les idées déjà cherchées restent.
      reglerMateriel: (genre, quantite) => set((s) => ({ materiel: assainirMateriel({ ...s.materiel, [genre]: quantite }), avantFrappe: null, avant: null, materielAvant: null, plusAvant: [] })),
      ajouter: (contenu, vehicules = {}) =>
        set((s) => {
          const inventaire = { ...s.inventaire }
          for (const [id, q] of Object.entries(contenu)) inventaire[id] = Math.min(999, (inventaire[id] ?? 0) + q)
          return { inventaire, materiel: ajouterMateriel(s.materiel, vehicules), propositions: null, ...empilerCaisse(s) }
        }),
      remplacerInventaire: (contenu) =>
        set((s) => {
          const inventaire: Inventaire = {}
          for (const [id, q] of Object.entries(contenu)) {
            const n = Math.max(0, Math.min(999, Math.floor(q)))
            if (n > 0) inventaire[id] = n
          }
          return { inventaire, propositions: null, ...empilerCaisse(s) }
        }),
      viderInventaire: () => set((s) => ({ inventaire: {}, materiel: MATERIEL_VIDE, propositions: null, ...empilerCaisse(s) })),
      arreterAnnulation: () => set({ plusAvant: [] }),
      definirCotes: (cotes) =>
        set((s) => ((Object.keys(cotes) as Array<keyof Cotes>).every((cle) => cotes[cle] === s.cotes[cle]) ? {} : { cotes, propositions: null, dejaVus: [], recentes: [], memoireAvant: null })),
      // Le lot à l'écran, et celui mis de côté, valaient pour la demande d'avant.
      enReglage: false,
      avantReglage: null,
      finirReglage: () => set({ enReglage: false, avantReglage: null }),
      definirVoulu: (voulu) => set((s) => ({ voulu, ajustement: null, ...autreDemande(s) })),
      reglerVoulu: (voulu) => set((s) => ({ voulu, ...autreDemande(s) })),
      ajustement: null,
      oublierAjustement: () => set({ ajustement: null }),
      demandesDAvant: [],
      // Le lot à l'écran a déjà été cherché avec la demande bornée : il reste.
      ajusterVoulu: (borne) =>
        set((s) => ({
          voulu: borne,
          ajustement: { avant: s.voulu, apres: borne },
          demandesDAvant: s.avant ? [...s.demandesDAvant, { avant: s.voulu, apres: borne, caisse: s.avant }].slice(-CHANGEMENTS_MAX) : [],
          // Ce n'est pas la personne qui a changé sa demande : la copie qu'elle vient de reprendre s'annule encore.
          ...(s.avantCopie?.apres.voulu === s.voulu ? { avantCopie: { ...s.avantCopie, apres: { ...s.avantCopie.apres, voulu: borne } } } : {}),
        })),
      rendreVoulu: () => set((s) => (s.ajustement && s.ajustement.apres === s.voulu ? { voulu: s.ajustement.avant, ajustement: null, ...autreDemande(s) } : {})),
      definirNeufs: (neufs) => set((s) => ({ neufs, ...autreDemande(s) })),
      // « Le plus grand » et une taille se contredisent : le dernier choisi l'emporte.
      definirGrand: (grand) => set((s) => ({ grand, taille: grand ? null : s.taille, ...autreDemande(s) })),
      definirGarage: (garage) => set((s) => ({ garage, ...autreDemande(s) })),
      definirTaille: (taille) => set((s) => ({ taille, grand: taille === null && s.grand, ...autreDemande(s) })),
      avantCopie: null,
      reprendreCopie: (d) => {
        // Des mesures tapées sans être enregistrées cacheraient celles de la copie, et les écraseraient ensuite.
        useSaisies.setState({ mesures: {}, refus: null })
        // Le tapis et la caisse d'avant ne sont plus ceux-là.
        oublierTransformation()
        set((s) => {
          const apres = copie(d)
          return {
            ...apres,
            // Tout juste remis à neuf, l'appareil est vide : ce qui reste à rattraper, c'est ce qu'il y avait avant.
            avantCopie: { avant: s.avantCopie?.neuf && copieAnnulable(s) ? s.avantCopie.avant : gardees(s), apres },
            // Tout ce qui se déduisait des données d'avant repart de zéro.
            atelier: false, defis: false, collection: false, reves: false, croiser: false, pieceOuverte: false, vignette: null, neufs: false, grand: false, garage: false, taille: null, horsDefi: null, essais: [], ouvert: null, montage: null, rangement: null, brouillonAvant: null, pieceAvant: null, avant: null, materielAvant: null, plusAvant: [], caisseSupprimee: null,
            propositions: null, dejaVus: [], recentes: [], memoireAvant: null, marquage: null, oublies: [], laches: [], dejaGarde: null,
            profil: null,
          }
        })
      },
      remettreANeuf: () => {
        get().reprendreCopie({ ...DONNEES_DEFAUT, cotes: get().cotes })
        set((s) => ({ avantCopie: s.avantCopie && { ...s.avantCopie, neuf: true }, memoireEssai: { dejaVus: [], recentes: [] } }))
      },
      completerCopie: (lu) => {
        const s = get()
        const fait = completer(s, lu)
        const d = fait.donnees
        useSaisies.setState({ mesures: {}, refus: null })
        // La demande « Je veux… » reste : la caisse d'ici n'a fait que grandir.
        const apres = { ...copie(d), voulu: s.voulu }
        set({
          ...apres,
          horsDefi: d.horsDefi,
          avantCopie: { avant: gardees(s), apres, ajout: true },
          ...(d.piece !== s.piece ? { pieceAvant: null, pieceVenue: s.pieceVenue + 1 } : {}),
          avant: null, materielAvant: null, plusAvant: [], caisseSupprimee: null, propositions: null, memoireAvant: null, marquage: null, oublies: [], laches: [], dejaGarde: null,
        })
        return fait
      },
      annulerCopie: () => {
        if (copieAnnulable(get())) useSaisies.setState({ mesures: {}, refus: null })
        set((s) => (copieAnnulable(s) ? { ...s.avantCopie!.avant, avantCopie: null, caisseSupprimee: null, propositions: null, memoireAvant: null, marquage: null, oublies: [], laches: [], dejaGarde: null } : {}))
      },
      pieceAvant: null,
      pieceVenue: 0,
      // Effacer la pièce se rattrape : on garde celle d'avant jusqu'à ce qu'une autre soit dessinée.
      definirPiece: (piece, rattrapable = true) =>
        set((s) => {
          const pieceAvant = piece ? null : rattrapable ? (s.piece ?? s.pieceAvant) : s.pieceAvant
          // Les murs et les meubles sont où ils étaient (la même mesure retapée, un canapé devenu « table ») :
          // ce qui a été montré y tient toujours. Rien n'est oublié, et le lot à l'écran reste : le recalculer
          // ferait passer pour « déjà vus » des circuits qu'on regarde encore.
          if (memeSol(piece, s.piece)) return { piece, pieceAvant }
          return { piece, pieceAvant, ...changerDeSol(s, piece) }
        }),
      oublierPiece: () => set({ pieceAvant: null }),
      remettrePiece: () => set((s) => (s.pieceAvant ? { piece: s.pieceAvant, pieceAvant: null, ...changerDeSol(s, s.pieceAvant) } : {})),
      basculerFavori: (c) =>
        set((s) => {
          // Avec des profils : le cœur ajoute à la boîte de celui qui joue, ou ne retire que de la sienne.
          const sien = trouver(s.favoris, c)
          if (sien && !estA(sien, s.profil, s.profils)) return { favoris: attribuer(s.favoris, sien, s.profil, s.profils, false), ...sansEcart(s, c), marquage: null }
          const reste = sien && lacher(s.favoris, sien, s.profil, s.profils)
          if (reste) return { favoris: reste, laches: [...s.laches.filter((id) => id !== sien.circuit.id), sien.circuit.id], marquage: null, recu: null }
          const retrait = oublier(s.favoris, s.oublies, c)
          if (retrait.favoris !== s.favoris) {
            const cle = signature(c)
            const monte = parForme(s.favoris).get(cle)?.monte
            const montesRetires = monte ? [...s.montesRetires.filter((x) => x !== cle), cle].slice(-MEMOIRE_MAX) : s.montesRetires
            return { ...retrait, montesRetires, ...relancerSiVide(s), marquage: null, recu: null }
          }
          const repris = reprendre(s.favoris, s.oublies, c)
          // Garder un circuit écarté : on s'est ravisé, il redevient possible.
          const ecart = sansEcart(s, c)
          if (repris) return { ...repris, ...ecart, marquage: null }
          const favoris = pourLeProfil(s, garder(s.favoris, c, Date.now()), c)
          if (favoris !== s.favoris) return { favoris, ...ecart, marquage: null }
          return { marquage: { id: c.id, sens: 'plein', avant: s.favoris, avantOublies: s.oublies, annule: false } }
        }),
      renommerCircuit: (c, saisi) =>
        set((s) => {
          const favoris = renommer(s.favoris, c, saisi)
          const ouvert = s.ouvert?.id === c.id ? avecSonNom(favoris, s.ouvert) : s.ouvert
          // « Annuler » un drapeau remettrait la liste d'avant, et l'ancien nom avec elle.
          return favoris === s.favoris ? { ouvert } : { favoris, marquage: null, ouvert }
        }),
      basculerEcart: (c) =>
        set((s) => {
          if (estEcarte(s.ecartes, c)) return { ...sansEcart(s, c), marquage: null }
          const ecartes = ecarter(s.ecartes, c)
          return { ecartes, marquage: null, ...relancerSiEpuise(s, ecartes, s.favoris) }
        }),
      definirPropositions: (propositions, graine, essai = false) =>
        // Un nouveau lot est demandé : l'avis de boîte pleine posé sur une carte s'en va avec elle.
        // Un lot est montré : c'est pour ce sol-ci qu'on se souvient désormais, celui d'avant est oublié.
        // Un lot d'essai a sa mémoire à part : montré pour un coffret supposé, il ne doit pas passer pour « déjà vu » quand la vraie caisse arrive.
        set((s) =>
          propositions
            ? essai
              ? { propositions, graine, memoireEssai: retenir(s.memoireEssai, propositions) }
              : { propositions, graine, ...retenir(s, propositions), memoireAvant: null, enReglage: false, avantReglage: s.enReglage ? { lot: propositions, dejaVus: s.dejaVus, recentes: s.recentes } : null }
            : { propositions, graine, marquage: null, enReglage: false, avantReglage: null },
        ),
      noterMontre: (p, essai) => set((s) => (essai ? { memoireEssai: retenir(s.memoireEssai, [p]) } : { ...retenir(s, [p]), avantReglage: null })),
      ouvrirAtelier: (depuis, dOrigine) =>
        set((s) => {
          if (!depuis) return { atelier: true, brouillon: s.brouillon ?? BROUILLON_VIDE }
          const elements = versGestes(depuis.elements)
          const origine = lettres(elements)
          // Les décors sont gardés sous les lettres de la fiche ;
          // après un échange de rails, sous celles du circuit d'avant l'échange (`dOrigine`).
          const fiche = encoder(dOrigine ?? depuis)
          // Retoucher un circuit ne fait pas perdre celui qu'on était en train d'inventer : il est mis de côté.
          const enCours = brouillonEnCours(s.brouillon)
          const perdu = enCours && lettres(enCours.elements) !== origine ? enCours : null
          // S'il n'y a rien de neuf à mettre de côté, celui qui y était (après « Tout effacer ») y reste.
          return { atelier: true, brouillon: { elements, nom: nomDeCopie(depuis.nom, s.favoris), origine, ...(fiche !== origine ? { decorsDe: fiche } : {}) }, brouillonAvant: perdu ?? s.brouillonAvant }
        }),
      releverDefi: (cle) =>
        set((s) => {
          const base = { ...s, ...quitterDefi(s) }
          return {
            atelier: true,
            marquage: null,
            horsDefi: { brouillon: base.brouillon, brouillonAvant: base.brouillonAvant },
            // Ce défi, déjà commencé, reprend où il en était.
            brouillon: base.essais.find((b) => b.defi === cle) ?? { ...BROUILLON_VIDE, defi: cle },
            brouillonAvant: null,
          }
        }),
      noterDefi: (cle) => set((s) => (s.defisReussis.includes(cle) ? {} : { defisReussis: [...s.defisReussis, cle].slice(-DEFIS_MAX) })),
      fermerAtelier: () =>
        set((s) => {
          return { atelier: false, marquage: null, ...quitterAtelier(s) }
        }),
      historique: HISTORIQUE_VIDE,
      poser: (pieces, apres, quoi = 'pose') =>
        set((s) => {
          const b = s.brouillon ?? BROUILLON_VIDE
          // Au-delà, le circuit gardé ne se relirait pas. L'écran éteint déjà ses boutons.
          if (b.elements.length + pieces.length > MAX_PIECES_ATELIER) return {}
          const rail = apres ?? b.elements.length - 1
          return geste(s, inserer(b.elements, rail, pieces), quoi, rangApres(b.elements, rail))
        }),
      remplacer: (debut, combien, pieces) =>
        set((s) => {
          const avant = s.brouillon?.elements
          if (!avant || avant.length - combien + pieces.length > MAX_PIECES_ATELIER) return {}
          return geste(s, [...avant.slice(0, debut), ...pieces, ...avant.slice(debut + combien)], 'remplace', debut)
        }),
      enleverRail: (rang) =>
        set((s) => {
          if (!s.brouillon) return {}
          const { elements, choisi } = enlever(s.brouillon.elements, rang)
          return geste(s, elements, 'retrait', choisi + 1)
        }),
      retirer: (combien = 1) =>
        set((s) => (s.brouillon ? geste(s, s.brouillon.elements.slice(0, Math.max(0, s.brouillon.elements.length - (combien >= 1 ? Math.floor(combien) : 1))), 'retrait') : {})),
      effacerBrouillon: () =>
        set((s) => {
          if (!s.brouillon || s.brouillon.elements.length === 0) return {}
          const apres = effacer(s.brouillon)
          return { ...apres, historique: noter(s.historique, s, apres, 'effacer') }
        }),
      rejouerGeste: (sens) =>
        set((s) => {
          const apres = rejouer(s.historique, s, sens)
          return apres ? { ...apres, marquage: null } : {}
        }),
      // Un échange : ce qu'on quitte prend la place de ce qu'on reprend, rien n'est perdu.
      reprendreBrouillon: () =>
        set((s) => {
          if (!s.brouillonAvant) return {}
          if (reprendAnnule(s.historique, s)) return rejouer(s.historique, s, 'annuler') ?? {}
          const repris: Brouillon = { ...s.brouillonAvant }
          delete repris.efface
          return { brouillon: repris, brouillonAvant: s.brouillon && s.brouillon.elements.length > 0 ? { ...s.brouillon, efface: true } : null }
        }),
      nommerBrouillon: (nom) => set((s) => ({ brouillon: { ...(s.brouillon ?? BROUILLON_VIDE), nom: couperNom(nom, NOM_MAX) }, marquage: null })),
      garderBrouillon: () =>
        set((s) => {
          if (!s.brouillon || s.brouillon.elements.length === 0) return {}
          const maintenant = Date.now()
          const nom = nomPropre(s.brouillon.nom, NOM_MAX) || 'Mon circuit'
          const code = lettres(s.brouillon.elements)
          // Le même circuit sous le même nom est déjà gardé : on le rouvre, sans en faire un second.
          const meme = s.favoris.find((f) => f.circuit.nom === nom && lettres(f.circuit.elements) === code)
          // Une forme ne se garde qu'une fois, comme pour les idées : la même boucle sous un autre nom, tournée
          // ou retournée, rouvre le circuit déjà gardé, avec son drapeau et ses dates. Sa fiche dit pourquoi.
          const deja = meme ?? trouver(s.favoris, { id: '', nom, elements: s.brouillon.elements })
          // Boîte pleine : un circuit de plus ne serait pas relu au prochain démarrage. On le dit, et il reste dans l'atelier.
          if (!deja && s.favoris.length >= FAVORIS_MAX) return { marquage: { id: ATELIER, sens: 'plein', avant: s.favoris, avantOublies: s.oublies, annule: false } }
          const circuit: Circuit = deja?.circuit ?? { id: `atelier-${maintenant.toString(36)}`, nom, elements: s.brouillon.elements }
          oublierFragment()
          return {
            ...emporterDecors(s, s.brouillon),
            favoris: pourLeProfil(s, deja ? s.favoris : [...s.favoris, { circuit, ajoute: maintenant }], circuit),
            ...sansEcart(s, circuit),
            // Un défi rend le circuit personnel comme il l'a trouvé.
            ...(s.horsDefi ? { ...quitterDefi(s), essais: s.essais.filter((b) => b.defi !== s.brouillon?.defi) } : { brouillon: null, brouillonAvant: null }),
            atelier: false,
            ouvert: circuit,
            paire: null,
            vueOuverture: 'plan',
            // Venu des défis, on y retourne, puis à l'onglet d'où l'on était parti (issue 887).
            onglet: s.defis ? s.onglet : 'favoris',
            marquage: null,
            dejaGarde: deja && !meme ? deja.circuit.id : null,
          }
        }),
      noterMontage: (c, etape, absentes, adapte, appuis) =>
        set((s) => ({
          montage: assainirAvancement({ circuit: encoder(c), etape, absentes, adapte: adapte && lettres(adapte), ...appuis }),
          // Ses pièces ressortent de la caisse : « C'est rangé » n'est plus vrai.
          rangement: rangementDe(s.rangement, c)?.fini ? null : s.rangement,
        })),
      oublierMontage: () => set({ montage: null }),
      preparerRangement: (c, elements, manque, trous) => {
        oublierTransformation()
        set({ rangement: commencerRangement(c, elements, manque, trous) })
      },
      noterRangement: (rangement) => {
        // Des rails sont retournés dans la caisse : le tapis n'est plus celui qu'on transformait.
        if (rangement && (rangement.fini || rangement.faits.length > 0)) oublierTransformation()
        set({ rangement })
      },
      definirDecors: (c, liste) => set((s) => ({ decors: ecrireDecors(s.decors, encoder(c), liste, indexer(catalogue(s.cotes))) })),
    }),
    {
      name: NOM,
      storage: createJSONStorage(() => stockage),
      // « avant » et « pieceAvant » sont gardés aussi : l'annulation d'un remplacement et la pièce effacée survivent à un rechargement.
      partialize: (s) => ({
        // En tête : une sauvegarde coupée en route garde le plus précieux.
        idCaisse: s.idCaisse,
        nomCaisse: s.nomCaisse,
        autresCaisses: s.autresCaisses,
        inventaire: s.inventaire,
        materiel: s.materiel,
        materielAvant: s.materielAvant,
        cotes: s.cotes,
        cotesRevues: true,
        favoris: s.favoris,
        profils: s.profils,
        profil: s.profil,
        piece: s.piece,
        pieceAvant: s.pieceAvant,
        avant: s.avant,
        plusAvant: s.plusAvant,
        brouillon: s.brouillon,
        brouillonAvant: s.brouillonAvant,
        atelier: s.atelier,
        voulu: s.voulu,
        neufs: s.neufs,
        grand: s.grand,
        garage: s.garage,
        taille: s.taille,
        graine: s.graine,
        dejaVus: s.dejaVus,
        recentes: s.recentes,
        montage: s.montage,
        rangement: s.rangement,
        ecartes: s.ecartes,
        montesRetires: s.montesRetires,
        defisReussis: s.defisReussis,
        horsDefi: s.horsDefi,
        essais: s.essais,
        decors: s.decors,
        // Le lot affiché : rouvrir l'application le remontre, sans en consommer un autre.
        lot: compacter(s.propositions),
        memoireEssai: s.memoireEssai,
      }),
      merge: (lu, actuel) => {
        const sain = assainir(lu)
        // Un lien partagé, lisible ou abîmé, passe devant l'atelier resté ouvert.
        // Et cet onglet s'y rouvre même si un autre a écrit, entre-temps, qu'il n'y était pas.
        const atelier = (sain.atelier || (typeof window !== 'undefined' && atelierARouvrir(sain.brouillon?.defi ?? ''))) && !lienPresent()
        // L'atelier retrouvé au rechargement se quitte vers « Mes circuits », là où le brouillon attend.
        const brut = lu as { lot?: unknown } | null
        // Un lot gardé avant un changement de longueurs peut ne plus se refermer : il sera recalculé.
        const lot = changeDeCotes(lu) ? null : relire(brut?.lot)
        const cotes = sain.cotes ?? actuel.cotes
        const cat = indexer(catalogue(cotes))
        const propositions = lot?.every((p) => defautsDeMontage(p.circuit, cat, cotes.largeur).length === 0) ? lot : null
        const memoireEssai = memoireSaine((lu as { memoireEssai?: unknown } | null)?.memoireEssai)
        return { ...actuel, ...sain, memoireEssai, ...(atelier ? {} : sain.atelier ? quitterAtelier(sain) : quitterDefi(sain)), defis: atelier && sain.horsDefi !== null, propositions, ...relireAnnulations(lu, sain), atelier, onglet: atelier ? 'favoris' : actuel.onglet }
      },
    },
  ),
)

export { COTES_DEFAUT }

/**
 * Un circuit arrive par un lien : il passe devant l'atelier (le brouillon reste gardé) et se range
 * d'office dans « Mes circuits », où mène « Retour aux circuits ». Sans cela, refermer sa fiche le perdait.
 * Boîte pleine : il s'ouvre quand même, et la fiche dit pourquoi il n'entre pas.
 * `ranger` faux : on revient sur une page déjà vue, on ne range pas une seconde fois ce qui vient peut-être d'être retiré.
 */
export function recevoir(circuit: Circuit, ranger = true) {
  useMagasin.setState((s) => {
    // Un circuit qui ne se ferme pas n'est pas à monter : il se montre, et n'entre que si on le garde soi-même.
    const { ecart } = tracer(circuit, indexer(catalogue(s.cotes)))
    const bon = seRejoignent(ecart.distance) && ecart.angle <= TOLERANCE_DEFAUT.angle
    // Écarté par la famille : un lien le montre, il ne revient pas pour autant.
    const entre = ranger && bon && !estEcarte(s.ecartes, circuit)
    // Retiré tout à l'heure : il revient avec ses dates et son compte.
    const repris = entre ? reprendre(s.favoris, s.oublies, circuit) : null
    const pris = repris?.favoris ?? (entre ? garder(s.favoris, circuit, Date.now()) : s.favoris)
    const favoris = entre ? pourLeProfil(s, pris, circuit) : pris
    const plein = entre && !trouver(favoris, circuit)
    return {
      ...quitterAtelier(s),
      ...(repris ? { oublies: repris.oublies } : {}),
      // Rouvrir le lien d'un circuit retourné ou commencé entre-temps ne cache pas son montage.
      ouvert: duBonCote({ favoris, montage: s.montage, rangement: s.rangement }, circuit),
      paire: null,
      vueOuverture: 'plan',
      atelier: false,
      defis: false,
      collection: false,
      reves: false,
      croiser: false,
      pieceOuverte: false,
      favoris,
      onglet: trouver(favoris, circuit) ? 'favoris' : s.onglet,
      marquage: plein ? { id: circuit.id, sens: 'plein', avant: s.favoris, avantOublies: s.oublies, annule: false } : null,
      dejaGarde: null,
      recu: favoris === s.favoris ? null : circuit.id,
    }
  })
}

/** Ce que cet onglet tient désormais pour su : seul ce qui en diffère ensuite aura été changé ici. */
const retenirDepart = () => noterDepart(useMagasin.persist.getOptions().partialize!(useMagasin.getState()) as object)

function adopter(brut: unknown) {
  sansEcrire(() => useMagasin.setState((s) => suivre(brut, s)))
  retenirDepart()
}

/** Reprend ce qu'un autre onglet a écrit, sans l'écrire de nouveau. */
export function suivreLesAutresOnglets() {
  // Un onglet caché attend d'être regardé : sinon il chercherait des idées et écrirait pendant qu'on se sert de l'autre.
  if (document.visibilityState !== 'visible') return
  const brut = ecritAilleurs(NOM)
  if (brut !== null) adopter(brut)
}

/** Le premier circuit de la paire, tant qu'on est sur le deuxième : de quoi y revenir après un rechargement (issue 961). */
function paireGardee(p: Paire | null) {
  const trouve = p && !p.revenu ? compacter([p.trouve]) : null
  return p && trouve ? { paire: { nom: p.premier.nom, id: p.premier.id, suite: encoder(p.premier), adapte: p.adapte && lettres(p.adapte), trouve, reste: p.reste } } : {}
}
function paireRelue(p: FicheOuverte['paire']): Paire | null {
  const elements = p ? decoder(p.suite) : null
  const trouve = p ? relire(p.trouve)?.[0] : undefined
  if (!p || !elements || !trouve) return null
  return { premier: { id: p.id, nom: nomPropre(p.nom) || 'Circuit', elements }, adapte: p.adapte ? decoder(p.adapte) : null, trouve, reste: p.reste, revenu: false }
}

/** Retient l'écran ouvert, et sa fiche si son circuit est gardé : une idée jamais gardée pourrait ne plus exister au retour. */
function noterFiche(s: Etat) {
  const garde = s.ouvert && !s.atelier ? trouver(s.favoris, s.ouvert) : undefined
  const ecran = !s.atelier && (s.defis || s.collection || s.reves || s.croiser)
  retenirFiche(garde || ecran ? { id: garde?.circuit.id ?? null, onglet: s.onglet, defis: s.defis, collection: s.collection, reves: s.reves, croiser: s.croiser, ...(garde ? paireGardee(s.paire) : {}) } : null)
}

const noterAtelier = (s: Etat) => retenirAtelier(s.atelier ? (s.brouillon?.defi ?? '') : null)

/** La page vient d'être rechargée pendant qu'on dessinait la pièce : on y revient, par-dessus la fiche ou les idées. */
function rouvrirPiece() {
  const { atelier, ouvert, defis, collection, reves, croiser } = useMagasin.getState()
  if (lienPresent() || atelier || !pieceARouvrir()) return
  // Elle s'ouvrait depuis une fiche qui n'est pas revenue : c'est l'écran d'où venait la fiche qu'on retrouve, pas elle dessous.
  if (!ouvert && (defis || collection || reves || croiser)) return
  useMagasin.setState((s) => ({ pieceOuverte: true, ...(s.ouvert ? {} : { onglet: 'idees' }) }))
}

/** La page vient d'être rechargée sur la fiche d'un circuit gardé, ou sur un écran ouvert par-dessus les onglets : on y revient. L'atelier et les liens passent devant. */
function rouvrirFiche() {
  const fiche = lienPresent() || useMagasin.getState().atelier ? null : ficheARouvrir()
  if (!fiche) return
  const ouvert = useMagasin.getState().favoris.find((f) => f.circuit.id === fiche.id)?.circuit ?? null
  if (fiche.id !== null && !ouvert) return
  const onglet = (['rails', 'idees', 'favoris', 'reglages'] as const).find((o) => o === fiche.onglet) ?? 'favoris'
  useMagasin.setState({ ouvert, onglet, defis: fiche.defis, collection: fiche.collection, reves: fiche.reves, croiser: fiche.croiser, paire: ouvert && paireRelue(fiche.paire) })
}

/**
 * Une visite neuve, et les parents l'ont demandé : la fiche du circuit préféré (issue 86). Ni après un rechargement, ni
 * devant un lien, l'atelier ou des nouveautés pas encore lues : ce qui a changé se dit avant.
 */
function ouvrirLePrefere(rechargee: boolean) {
  const s = useMagasin.getState()
  if (rechargee || !commencerPrefere.actif() || useVue.getState().nouveau || lienPresent() || s.atelier || s.caisseProposee || s.lienIllisible) return
  // Avec des profils (issue 17), parmi les circuits de celui qui joue.
  const prefere = lePrefere(s.favoris.filter((f) => estA(f, s.profil, s.profils)))
  if (prefere) useMagasin.setState({ onglet: 'favoris', ouvert: duBonCote(s, prefere) })
}

if (typeof window !== 'undefined') {
  retenirDepart()
  quandReuni(() => adopter(dernierTexte()))
  window.addEventListener('storage', (e) => {
    if (e.key === NOM) suivreLesAutresOnglets()
  })
  // De retour à l'écran, ou sorti d'une page gelée : ce qui s'est passé ailleurs se rattrape.
  window.addEventListener('pageshow', suivreLesAutresOnglets)
  document.addEventListener('visibilitychange', suivreLesAutresOnglets)
  const arrive = useMagasin.getState().ouvert
  const visite = window.performance?.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined
  if (arrive) recevoir(arrive, visite === undefined || visite.type === 'navigate')
  else {
    rouvrirFiche()
    rouvrirPiece()
    ouvrirLePrefere(visite?.type === 'reload')
  }
  noterFiche(useMagasin.getState())
  noterAtelier(useMagasin.getState())
  retenirPieceOuverte(useMagasin.getState().pieceOuverte)
  useMagasin.subscribe((s, avant) => {
    if (s.atelier !== avant.atelier || s.brouillon?.defi !== avant.brouillon?.defi) noterAtelier(s)
    if (s.pieceOuverte !== avant.pieceOuverte) retenirPieceOuverte(s.pieceOuverte)
    if ((['ouvert', 'paire', 'atelier', 'favoris', 'onglet', 'defis', 'collection', 'reves', 'croiser'] as const).some((cle) => s[cle] !== avant[cle])) noterFiche(s)
  })
  // Un second lien ouvert dans l'application déjà chargée montre aussi son circuit.
  window.addEventListener('hashchange', () => {
    // Une entrée de l'historique posée par l'application (voir `retour.ts`) : on y revient, ce n'est pas un lien qu'on ouvre.
    if (typeof (window.history.state as { tchou?: unknown } | null)?.tchou === 'number') return
    const circuit = depuisFragment(window.location.hash)
    if (circuit) recevoir(circuit)
    const caisseProposee = depuisLienCaisse(window.location.hash)
    const lienIllisible = lienCaisseIllisible(window.location.hash)
    if (caisseProposee || lienIllisible) {
      // Le comptage par photos passe devant « Mes rails » : il se range, ce qui est en cours y reste.
      useComptage.getState().fermer()
      retenirLienCaisse(window.location.hash)
      useMagasin.setState((s) => ({ ...quitterAtelier(s), caisseProposee, lienIllisible, onglet: 'rails', ouvert: null, atelier: false, defis: false, collection: false, reves: false, croiser: false, pieceOuverte: false }))
    }
  })
}
