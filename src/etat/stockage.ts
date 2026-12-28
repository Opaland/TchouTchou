import type { StateStorage } from 'zustand/middleware'
import { estAbime } from '../domaine/abime'
import { useRefus } from './refus'

/**
 * La mémoire de l'appareil, partagée par tous les onglets de l'application. Chacun retient le dernier
 * texte qu'il a lu ou écrit : un texte différent vient donc d'un autre onglet. Avant d'écrire, on le relit,
 * et ce que l'autre a changé est gardé.
 */
let connu: string | null = null
/** Ce que ce texte veut dire pour l'application : une ancienne sauvegarde y est complétée. */
let base: Record<string, unknown> | null = null
let muet = false
/**
 * Les onglets se préviennent avec un léger retard : l'autre a pu écrire sans avoir vu notre dernier appui.
 * Pendant ce court délai, on sait encore d'où l'on était parti, et ce qui a changé ici n'est pas repris.
 */
const RETARD = 500
let depart: Etats | null = null
let ecritA = -Infinity
let apresReunion: (() => void) | null = null

type Etats = Record<string, unknown>

/** Ces données se tiennent : elles viennent toutes du même onglet, jamais moitié-moitié. */
const ENSEMBLES = [
  ['brouillon', 'brouillonAvant', 'horsDefi', 'essais'],
  ['inventaire', 'materiel', 'avant', 'materielAvant', 'plusAvant'],
  ['piece', 'pieceAvant'],
  ['lot', 'graine'],
]

const lire = (nom: string): string | null => {
  try {
    return window.localStorage.getItem(nom)
  } catch {
    // Navigateur qui refuse toute mémoire : l'application marche, sans rien retenir.
    return null
  }
}

const etats = (texte: string | null): Etats | null => {
  if (texte === null) return null
  try {
    const o = (JSON.parse(texte) as { state?: unknown } | null)?.state
    return typeof o === 'object' && o !== null ? (o as Etats) : null
  } catch {
    return null
  }
}

const emballer = (texte: string, state: Etats) => JSON.stringify({ ...(JSON.parse(texte) as object), state })

const pareil = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Le dernier texte dont on sait qu'on peut écrire par-dessus sans rien perdre. */
let sur: string | null = null

const nomDeCopie = (nom: string, n: number) => `${nom}-abime${n > 1 ? `-${n}` : ''}`

/** Les sauvegardes abîmées mises de côté, de la plus ancienne à la plus récente. */
export function copiesAbimees(nom: string): string[] {
  const copies: string[] = []
  for (let c = lire(nomDeCopie(nom, 1)); c !== null; c = lire(nomDeCopie(nom, copies.length + 1))) copies.push(c)
  return copies
}

/**
 * Avant d'écrire par-dessus un texte : s'il est abîmé, il est d'abord copié à côté, sans clé d'analyse.
 * Faux : la copie n'a pas pu se faire, il ne faut rien écrire.
 */
function preserver(nom: string, texte: string | null): boolean {
  if (texte === null || texte === sur) return true
  if (estAbime(texte)) {
    const copie = texte.replace(/sk-ant-[A-Za-z0-9_-]+/g, '(clé retirée)')
    const copies = copiesAbimees(nom)
    if (!copies.includes(copie)) {
      try {
        window.localStorage.setItem(nomDeCopie(nom, copies.length + 1), copie)
      } catch {
        useRefus.setState({ refuse: true })
        return false
      }
    }
  }
  sur = texte
  return true
}

/** Écrit, et le retient ; faux si l'appareil refuse. */
function ecrire(nom: string, texte: string): boolean {
  try {
    window.localStorage.setItem(nom, texte)
    connu = texte
    sur = texte
    base = etats(texte)
    // La place est revenue : l'état entier vient d'être écrit, il n'y a plus rien à craindre.
    useRefus.setState({ refuse: false })
    return true
  } catch {
    // Mémoire pleine ou refusée : l'écran continue, et le dit. S'arrêter ici laissait une page blanche.
    useRefus.setState({ refuse: true })
    return false
  }
}

/** Deux onglets partis du même texte : ce qui n'a pas bougé ici prend la valeur de l'autre. */
export function reunir(depart: Etats, ici: Etats, ailleurs: Etats): Etats {
  const uni = { ...ici }
  const cles = new Set([...Object.keys(ici), ...Object.keys(ailleurs)])
  for (const cle of cles) {
    const ensemble = ENSEMBLES.find((e) => e.includes(cle)) ?? [cle]
    if (ensemble.every((c) => pareil(ici[c], depart[c]))) uni[cle] = ailleurs[cle]
  }
  return uni
}

/** Appelé quand une écriture a repris ce qu'un autre onglet avait changé : l'écran doit le montrer. */
export function quandReuni(suite: () => void) {
  apresReunion = suite
}

/** Au démarrage : ce que l'application a compris de la mémoire. Sans cela, une rubrique absente passerait pour changée ici. */
export function noterDepart(etat: object) {
  base = etats(JSON.stringify({ state: etat }))
}

export const stockage: StateStorage = {
  getItem: (nom) => {
    connu = lire(nom)
    preserver(nom, connu)
    base = etats(connu)
    return connu
  },
  setItem: (nom, texte) => {
    if (muet) return
    const present = lire(nom)
    if (!preserver(nom, present)) return
    const avant = base
    const [ici, ailleurs] = present === connu ? [null, null] : [etats(texte), etats(present)]
    const reuni = avant && ici && ailleurs ? emballer(texte, reunir(avant, ici, ailleurs)) : texte
    const maintenant = Date.now()
    if (maintenant - ecritA > RETARD) depart = avant
    ecritA = maintenant
    if (ecrire(nom, reuni) && reuni !== texte) apresReunion?.()
  },
  removeItem: (nom) => {
    try {
      window.localStorage.removeItem(nom)
    } catch {
      // Rien à retirer d'une mémoire refusée.
    }
  },
}

/** Ce qu'un autre onglet a écrit depuis notre dernier passage ; `null` si rien n'a bougé ou si cela ne se lit pas. */
export function ecritAilleurs(nom: string): unknown {
  const texte = lire(nom)
  if (texte === null || texte === connu || !preserver(nom, texte)) return null
  const lu = etats(texte)
  if (!lu) return null
  const ici = base
  connu = texte
  base = lu
  if (!depart || !ici || Date.now() - ecritA > RETARD) return lu
  const reuni = reunir(depart, ici, lu)
  // Ce qu'on vient de prendre à l'autre n'est pas un changement d'ici.
  depart = Object.fromEntries(Object.keys(reuni).map((cle) => [cle, pareil(reuni[cle], lu[cle]) ? lu[cle] : depart![cle]]))
  // L'autre n'avait pas vu notre dernier appui : on le remet sur l'appareil.
  if (!pareil(reuni, { ...reuni, ...lu })) ecrire(nom, emballer(texte, reuni))
  return reuni
}

/** Ce que cet onglet vient d'écrire. */
export const dernierTexte = (): unknown => base

/** Change l'état sans l'écrire : ce qui vient de la mémoire n'a pas à y retourner, deux onglets se répondraient sans fin. */
export function sansEcrire(changer: () => void) {
  muet = true
  try {
    changer()
  } finally {
    muet = false
  }
}
