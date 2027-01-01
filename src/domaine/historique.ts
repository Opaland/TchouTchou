import { nomPose } from './atelier'
import type { Element } from './circuit'
import type { Brouillon } from './sauvegarde'

/**
 * Annuler et refaire dans l'atelier. Chaque pas ne retient que ce qu'il a changé, pas le circuit entier :
 * une longue suite de gestes sur un circuit de 600 pièces reste légère.
 */

export type Quoi = 'pose' | 'retrait' | 'fin' | 'raccord' | 'remplace' | 'effacer'
export type Sens = 'annuler' | 'refaire'

export interface Pas {
  quoi: Quoi
  /** Le rang où le circuit a changé ; `avant` y a laissé la place à `apres`. */
  rang: number
  avant: Element[]
  apres: Element[]
  /** Pour « Tout effacer » : le circuit avec son nom et son origine, et celui qui attendait déjà à côté. */
  efface?: { brouillon: Brouillon; cote: Brouillon | null }
  /** Ce geste a vidé la table d'un circuit neuf : l'annuler rend un circuit neuf, pas une retouche de l'ancien. */
  neuf?: true
}

export interface Historique {
  faits: Pas[]
  annules: Pas[]
  /**
   * Le circuit, à cet objet près, dont ces pas sont l'histoire. Un autre brouillon, un défi, un circuit relu ou
   * venu d'un autre onglet est un autre objet : on ne lui applique jamais les gestes de celui-ci.
   */
  sur: Element[] | null
}

/** Ce que l'atelier a sur sa table : le circuit en cours, et celui qui attend à côté. */
export interface Table {
  brouillon: Brouillon | null
  brouillonAvant: Brouillon | null
}

export const HISTORIQUE_VIDE: Historique = { faits: [], annules: [], sur: null }

/** Bien plus de gestes qu'un après-midi d'atelier n'en compte. */
export const PAS_MAX = 5000

const valable = (h: Historique, b: Brouillon | null) => h.sur !== null && h.sur === b?.elements

const pareils = (a: Element | undefined, b: Element | undefined) => a !== undefined && b !== undefined && a.piece === b.piece && (a.sens ?? 1) === (b.sens ?? 1)

/**
 * Ce qui a changé d'un circuit à l'autre, d'un seul tenant ; `null` si rien n'a changé. Le changement commence au plus
 * tard à `ici`, le rang du geste : entre des rails identiques, comparer les circuits ne dirait pas lequel a bougé.
 */
function difference(avant: Element[], apres: Element[], ici: number): Pick<Pas, 'rang' | 'avant' | 'apres'> | null {
  const court = Math.min(avant.length, apres.length)
  let rang = 0
  while (rang < Math.min(court, ici) && pareils(avant[rang], apres[rang])) rang++
  let fin = 0
  while (fin < court - rang && pareils(avant.at(-1 - fin), apres.at(-1 - fin))) fin++
  if (rang + fin === avant.length && rang + fin === apres.length) return null
  return { rang, avant: avant.slice(rang, avant.length - fin), apres: apres.slice(rang, apres.length - fin) }
}

/**
 * Le même brouillon avec d'autres pièces. `pose` : le geste en ajoute ; sur une table vide, il commence alors un circuit
 * neuf, qui n'est plus une retouche de l'ancien. Annuler les retraits ramène l'ancien, et la retouche avec.
 */
export function avecPieces(b: Brouillon, elements: Element[], pose: boolean): Brouillon {
  const suite: Brouillon = { ...b, elements }
  if (elements.length === 0) delete suite.neuf
  else if (b.elements.length === 0 && pose && (b.origine ?? b.decorsDe) !== undefined) suite.neuf = true
  return suite
}

/** « Tout effacer » : le circuit passe à côté, d'où il se reprend ; le défi reste le même. */
export function effacer(b: Brouillon): Table {
  return { brouillon: { elements: [], nom: '', ...(b.defi ? { defi: b.defi } : {}) }, brouillonAvant: { ...b, efface: true } }
}

/**
 * Retient un geste, fait au rang `ici` (au bout, sauf avis contraire). Ce qui avait été annulé ne se refait plus ;
 * l'histoire d'un autre circuit est oubliée.
 */
export function noter(h: Historique, avant: Table, apres: Table, quoi: Quoi, ici = Infinity): Historique {
  const suite = valable(h, avant.brouillon) ? h : HISTORIQUE_VIDE
  const sur = apres.brouillon?.elements ?? null
  const change = difference(avant.brouillon?.elements ?? [], sur ?? [], ici)
  if (!change) return { ...suite, sur }
  const pas: Pas = { quoi, ...change, ...(quoi === 'effacer' && avant.brouillon ? { efface: { brouillon: avant.brouillon, cote: avant.brouillonAvant } } : {}), ...(sur?.length === 0 && avant.brouillon?.neuf ? { neuf: true } : {}) }
  return { faits: [...suite.faits, pas].slice(-PAS_MAX), annules: [], sur }
}

/** Le geste que ce bouton déferait ou referait sur ce circuit. */
export function prochain(h: Historique, b: Brouillon | null, sens: Sens): Pas | undefined {
  return valable(h, b) ? (sens === 'annuler' ? h.faits : h.annules).at(-1) : undefined
}

/** Annule ou refait un geste ; `null` s'il n'y en a pas pour ce circuit. Le nom tapé entre-temps reste. */
export function rejouer(h: Historique, table: Table, sens: Sens): (Table & { historique: Historique }) | null {
  const pas = prochain(h, table.brouillon, sens)
  if (!pas || !table.brouillon) return null
  const annule = sens === 'annuler'
  const neuve = pas.efface ? (annule ? rendre(pas.efface, table) : effacer(table.brouillon)) : { ...table, brouillon: avecPieces(table.brouillon, changer(table.brouillon.elements, pas, annule), !annule) }
  if (annule && pas.neuf) neuve.brouillon!.neuf = true
  return {
    brouillon: neuve.brouillon,
    brouillonAvant: neuve.brouillonAvant,
    historique: {
      faits: annule ? h.faits.slice(0, -1) : [...h.faits, pas],
      annules: annule ? [...h.annules, pas] : h.annules.slice(0, -1),
      sur: neuve.brouillon!.elements,
    },
  }
}

/** « Reprendre mon circuit » juste après « Tout effacer », sans rien sur la table : c'est l'effacement qu'on annule. */
export function reprendAnnule(h: Historique, { brouillon, brouillonAvant }: Table): boolean {
  const efface = prochain(h, brouillon, 'annuler')?.efface
  return efface !== undefined && efface.brouillon.elements === brouillonAvant?.elements
}

function changer(elements: Element[], pas: Pas, annule: boolean): Element[] {
  const [ote, mis] = annule ? [pas.apres, pas.avant] : [pas.avant, pas.apres]
  return [...elements.slice(0, pas.rang), ...mis, ...elements.slice(pas.rang + ote.length)]
}

/**
 * Le circuit effacé revient, et ce qui attendait à côté avant lui aussi, sauf si autre chose y a été mis depuis.
 * S'il est encore à côté, c'est cette copie-là qui revient : elle porte le nom tapé entre-temps.
 */
function rendre({ brouillon, cote }: NonNullable<Pas['efface']>, { brouillonAvant }: Table): Table {
  if (brouillonAvant?.elements !== brouillon.elements) return { brouillon, brouillonAvant }
  const rendu = { ...brouillonAvant }
  delete rendu.efface
  return { brouillon: rendu, brouillonAvant: cote }
}

/** Le rail à montrer après ce pas, quand on retouche au milieu : le dernier revenu, sinon celui d'avant (-1 : le départ). */
export const railDuPas = (pas: Pas, sens: Sens) => pas.rang + (sens === 'annuler' ? pas.avant : pas.apres).length - 1

/** Ce qui vient d'être annulé ou refait, en une ligne de téléphone. */
export function direPas(pas: Pas, sens: Sens): string {
  const verbe = sens === 'annuler' ? 'Annulé' : 'Refait'
  if (pas.quoi === 'effacer') return `${verbe} : « Tout effacer ».`
  if (pas.quoi === 'fin') return `${verbe} : « Finir tout seul ».`
  if (pas.quoi === 'remplace') return `${verbe} : « Remplacer par ».`
  if (pas.quoi === 'raccord') return `${verbe} : « Boucher le trou ».`
  const pieces = pas.quoi === 'retrait' ? pas.avant : pas.apres
  return `${verbe} : ${pas.quoi} (${nomPose(pieces) ?? `${pieces.length} ${pieces.length > 1 ? 'pièces' : 'pièce'}`}).`
}
