import type { StateStorage } from 'zustand/middleware'
import { estAbime } from '../domaine/abime'
import { CLES_CAISSES, departApres, nomVisible, reunirCaisses } from '../domaine/caisses'
import { copiesAbimees, mettreDeCote } from './decote'
import { useRefus, useRetrouvees } from './refus'

export { copiesAbimees }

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

/**
 * Chaque écriture signe le texte, à la suite des signatures de celui qu'elle recouvre. Un texte qui porte notre
 * dernière signature vient d'un onglet qui a vu ce que nous avions écrit : ce qu'il change est voulu, même dans le
 * court délai. Sans cela, notre valeur revenait par-dessus la sienne, et les deux se réécrivaient sans fin.
 */
const SIGNATURES = 16
const onglet = Math.random().toString(36).slice(2, 8)
let ecritures = 0
let signature = ''

const signatures = (texte: string | null): unknown[] => {
  try {
    const vus = (JSON.parse(texte ?? 'null') as { vus?: unknown } | null)?.vus
    return Array.isArray(vus) ? vus : []
  } catch {
    return []
  }
}

/** Le même texte sans ses signatures, pour savoir si une écriture change quelque chose ; illisible, il reste tel quel. */
const sansSignatures = (texte: string): string => {
  try {
    return JSON.stringify({ ...(JSON.parse(texte) as object), vus: undefined })
  } catch {
    return texte
  }
}

type Etats = Record<string, unknown>

/** Ces données se tiennent : elles viennent toutes du même onglet, jamais moitié-moitié. */
const ENSEMBLES = [
  ['brouillon', 'brouillonAvant', 'horsDefi', 'essais'],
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

/**
 * Le double des caisses rangées. Une version de l'application d'avant les caisses nommées (un onglet resté ouvert,
 * un retour en arrière) lit la caisse ouverte, mais réécrit la sauvegarde sans les autres : on les retrouve ici.
 */
const doubleDe = (nom: string) => `${nom}-caisses`
let nomConnu = ''

/** Un texte écrit par une ancienne version ne parle pas des autres caisses : elles viennent du double. */
function completer(etat: Etats): Etats {
  return 'autresCaisses' in etat ? etat : { ...etat, ...lireDouble() }
}

function lireDouble(): { idCaisse: unknown; nomCaisse: unknown; autresCaisses: unknown[] } | null {
  try {
    const double = JSON.parse(lire(doubleDe(nomConnu)) ?? 'null') as Etats | null
    return double && Array.isArray(double.autresCaisses) ? { idCaisse: double.idCaisse, nomCaisse: double.nomCaisse, autresCaisses: double.autresCaisses } : null
  } catch {
    return null
  }
}

/** Tient le double à jour ; une famille à caisse unique et sans nom n'en a pas. Faux : il n'a pas pu s'écrire. */
function doubler(nom: string, etat: Etats | null): boolean {
  if (!etat) return true
  const { idCaisse, nomCaisse, autresCaisses } = etat
  const utile = Boolean(nomCaisse) || (Array.isArray(autresCaisses) && autresCaisses.length > 0)
  const texte = utile ? JSON.stringify({ idCaisse, nomCaisse, autresCaisses }) : null
  if (texte === lire(doubleDe(nom))) return true
  try {
    if (texte === null) window.localStorage.removeItem(doubleDe(nom))
    else window.localStorage.setItem(doubleDe(nom), texte)
    return true
  } catch {
    // La sauvegarde, elle, vient d'être écrite avec toutes les caisses : il ne manque que la précaution.
    return false
  }
}

const etats = (texte: string | null): Etats | null => {
  if (texte === null) return null
  try {
    const o = (JSON.parse(texte) as { state?: unknown } | null)?.state
    return typeof o === 'object' && o !== null ? completer(o as Etats) : null
  } catch {
    return null
  }
}

const emballer = (texte: string, state: Etats) => JSON.stringify({ ...(JSON.parse(texte) as object), state })

const pareil = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Le dernier texte dont on sait qu'on peut écrire par-dessus sans rien perdre. */
let sur: string | null = null

/** Les copies viennent d'être effacées : le prochain texte est examiné de nouveau, même déjà vu. */
export const reexaminer = () => {
  sur = null
}

/**
 * Avant d'écrire par-dessus un texte : s'il est abîmé, il est d'abord copié à côté (voir `decote.ts`).
 * Faux : la copie n'a pas pu se faire, il ne faut rien écrire.
 */
function preserver(nom: string, texte: string | null): boolean {
  if (texte === null || texte === sur) return true
  if (estAbime(texte) && !mettreDeCote(nom, texte)) return false
  sur = texte
  return true
}

/** Écrit, et le retient ; faux si l'appareil refuse. */
function ecrire(nom: string, texte: string): boolean {
  try {
    const present = lire(nom)
    // Rien ne change : le texte reste tel quel, signature comprise. Le récrire réveillait les autres onglets pour rien.
    let signe = present
    if (signe === null || sansSignatures(signe) !== sansSignatures(texte)) {
      const marque = `${onglet}.${++ecritures}`
      signe = JSON.stringify({ ...(JSON.parse(texte) as object), vus: [...signatures(present), marque].slice(-SIGNATURES) })
      window.localStorage.setItem(nom, signe)
      signature = marque
    }
    connu = signe
    sur = signe
    base = etats(signe)
    // La place est revenue : l'état entier vient d'être écrit, il n'y a plus rien à craindre. Sauf si le double, lui,
    // n'a pas trouvé la sienne : l'appareil est au bord, et cela se dit pareil.
    useRefus.setState({ refuse: !doubler(nom, base) })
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
  // Les caisses se réunissent une par une : changer l'une ici ne perd pas celle créée ailleurs.
  const caisses = [ici, ailleurs].some((e) => CLES_CAISSES.some((c) => c in e)) ? reunirCaisses(depart, ici, ailleurs) : {}
  const cles = new Set([...Object.keys(ici), ...Object.keys(ailleurs)])
  for (const cle of cles) {
    if (cle in caisses) continue
    const ensemble = ENSEMBLES.find((e) => e.includes(cle)) ?? [cle]
    if (ensemble.every((c) => pareil(ici[c], depart[c]))) uni[cle] = ailleurs[cle]
  }
  return { ...uni, ...caisses }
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
    nomConnu = nom
    connu = lire(nom)
    preserver(nom, connu)
    base = etats(connu)
    if (!base) {
      // Sauvegarde absente ou illisible, mais double sain : on repart de lui, sinon la prochaine écriture l'effacerait.
      // L'application, elle, les écrit et les efface toujours ensemble : un appareil vidé exprès n'a pas de double.
      const double = lireDouble()
      if (double) {
        base = { ...double }
        useRetrouvees.setState({ caisse: nomVisible(typeof double.nomCaisse === 'string' ? double.nomCaisse : ''), autres: double.autresCaisses.length })
        return JSON.stringify({ state: base, version: 0 })
      }
    }
    return connu !== null && base ? emballer(connu, base) : connu
  },
  setItem: (nom, texte) => {
    if (muet) return
    const present = lire(nom)
    if (!preserver(nom, present)) return
    const avant = base
    const [ici, ailleurs] = present === connu ? [null, null] : [etats(texte), etats(present)]
    const reuni = avant && ici && ailleurs ? emballer(texte, reunir(avant, ici, ailleurs)) : texte
    const maintenant = Date.now()
    if (!depart || maintenant - ecritA > RETARD) depart = avant
    ecritA = maintenant
    if (ecrire(nom, reuni) && reuni !== texte) apresReunion?.()
  },
  removeItem: (nom) => {
    try {
      window.localStorage.removeItem(nom)
      window.localStorage.removeItem(doubleDe(nom))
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
  // L'autre a vu notre dernière écriture : il n'y a plus rien d'ici à défendre.
  if (signatures(texte).includes(signature)) depart = null
  if (!depart || !ici || Date.now() - ecritA > RETARD) return lu
  const reuni = reunir(depart, ici, lu)
  // Ce qu'on vient de prendre à l'autre n'est pas un changement d'ici.
  depart = { ...Object.fromEntries(Object.keys(reuni).map((cle) => [cle, pareil(reuni[cle], lu[cle]) ? lu[cle] : depart![cle]])), ...departApres(depart, reuni, lu) }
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
