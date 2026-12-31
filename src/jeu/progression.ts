import { objet, preserverAvant } from '../etat/decote'
import { useRefus } from '../etat/refus'

/**
 * Les étoiles gagnées, gardées sur l'appareil à part du reste, joueur par joueur.
 * Le premier joueur garde sa place d'avant les profils (`CLE_JEU`, même forme) : rien à déplacer, rien à perdre.
 */
export const CLE_JEU = 'tchoutchou-jeu-v1'
/** Qui joue, les étoiles des autres joueurs, et les niveaux reçus au relais. */
export const CLE_JOUEURS = 'tchoutchou-jeu-joueurs-v1'

export type Etoiles = Record<string, number>

/** Un joueur se reconnaît à son animal : ni prénom à taper, ni photo. */
export const JOUEURS = [
  { id: 'renard', nom: 'Renard', dessin: '🦊' },
  { id: 'grenouille', nom: 'Grenouille', dessin: '🐸' },
  { id: 'panda', nom: 'Panda', dessin: '🐼' },
  { id: 'poussin', nom: 'Poussin', dessin: '🐥' },
] as const

export type Joueur = (typeof JOUEURS)[number]['id']

const PREMIER: Joueur = JOUEURS[0].id

const estJoueur = (x: unknown): x is Joueur => JOUEURS.some((j) => j.id === x)

/** Ne garde d'un contenu douteux que des nombres d'étoiles de 1 à 3. */
function saines(brut: unknown): Etoiles {
  if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) return {}
  return Object.fromEntries(Object.entries(brut).filter((e): e is [string, number] => Number.isInteger(e[1]) && (e[1] as number) >= 1 && (e[1] as number) <= 3))
}

function lire(cle: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(cle) ?? 'null')
  } catch {
    return null
  }
}

/** Une table d'étoiles dont la relecture laisserait quelque chose en route. */
const etoilesPerdues = (brut: unknown) => !objet(brut) || Object.keys(brut as object).length > Object.keys(saines(brut)).length

function joueursPerdus(brut: unknown): boolean {
  const o = objet(brut)
  if (!o || (o.courant !== undefined && !estJoueur(o.courant))) return true
  return o.etoiles !== undefined && (!objet(o.etoiles) || Object.values(o.etoiles as object).some(etoilesPerdues))
}

function ecrire(cle: string, valeur: unknown) {
  // Ce qui est là et ne se lit pas en entier est mis de côté avant d'être remplacé.
  if (!preserverAvant(cle, cle === CLE_JEU ? etoilesPerdues : joueursPerdus)) return
  try {
    localStorage.setItem(cle, JSON.stringify(valeur))
  } catch {
    // Navigation privée ou mémoire pleine : cela vaut pour cette visite, et l'écran le dit.
    useRefus.setState({ refuse: true })
  }
}

interface Autres {
  courant: Joueur
  etoiles: Partial<Record<Joueur, unknown>>
  recus?: Partial<Record<Joueur, unknown>>
}

function lireAutres(): Autres {
  const brut = lire(CLE_JOUEURS) as { courant?: unknown; etoiles?: unknown; recus?: unknown } | null
  return {
    courant: estJoueur(brut?.courant) ? brut.courant : PREMIER,
    etoiles: typeof brut?.etoiles === 'object' && brut.etoiles !== null ? brut.etoiles : {},
    ...(objet(brut?.recus) ? { recus: brut!.recus as Autres['recus'] } : {}),
  }
}

export const lireJoueur = (): Joueur => lireAutres().courant

export function choisirJoueur(joueur: Joueur) {
  ecrire(CLE_JOUEURS, { ...lireAutres(), courant: joueur })
}

export function lireEtoiles(joueur: Joueur = lireJoueur()): Etoiles {
  return saines(joueur === PREMIER ? lire(CLE_JEU) : lireAutres().etoiles[joueur])
}

function ecrireEtoiles(joueur: Joueur, etoiles: Etoiles) {
  if (joueur === PREMIER) return ecrire(CLE_JEU, etoiles)
  const autres = lireAutres()
  ecrire(CLE_JOUEURS, { ...autres, etoiles: { ...autres.etoiles, [joueur]: etoiles } })
}

/** Garde le meilleur résultat. */
export function garderEtoiles(niveau: string, n: number, joueur: Joueur = lireJoueur()): Etoiles {
  const toutes = lireEtoiles(joueur)
  if (n > (toutes[niveau] ?? 0)) toutes[niveau] = n
  ecrireEtoiles(joueur, toutes)
  return toutes
}

/** Les niveaux qu'on a passés à ce joueur : ils restent ouverts pour lui, même sans victoire. */
export function lireRecus(joueur: Joueur): string[] {
  const liste = lireAutres().recus?.[joueur]
  return Array.isArray(liste) ? liste.filter((n): n is string => typeof n === 'string') : []
}

function ecrireRecus(joueur: Joueur, niveaux: string[]) {
  const autres = lireAutres()
  ecrire(CLE_JOUEURS, { ...autres, recus: { ...autres.recus, [joueur]: niveaux } })
}

export function recevoir(niveau: string, joueur: Joueur) {
  const recus = lireRecus(joueur)
  if (!recus.includes(niveau)) ecrireRecus(joueur, [...recus, niveau])
}

/** Remet un joueur à zéro ; les autres ne changent pas. */
export function effacerEtoiles(joueur: Joueur) {
  ecrireEtoiles(joueur, {})
  if (lireRecus(joueur).length > 0) ecrireRecus(joueur, [])
}

/** Les étoiles de ceux qui en ont : pour la copie de secours et le tableau. */
export function lireJeu(): Partial<Record<Joueur, Etoiles>> {
  return Object.fromEntries(JOUEURS.map((j) => [j.id, lireEtoiles(j.id)] as const).filter(([, e]) => Object.keys(e).length > 0))
}

/** Un nom de niveau plausible : une copie retouchée ne remplit pas la mémoire. */
const nomDeNiveau = (n: unknown): n is string => typeof n === 'string' && n.length > 0 && n.length <= 40

/** Ce que la copie de secours emporte : les étoiles, et les niveaux qu'on s'est passés au relais, s'il y en a. */
export function jeuACopier(): object {
  const recus = Object.fromEntries(JOUEURS.map((j) => [j.id, lireRecus(j.id)] as const).filter(([, liste]) => liste.length > 0))
  return { ...lireJeu(), ...(Object.keys(recus).length > 0 ? { recus } : {}) }
}

/** À qui passer la main : les joueurs qui ont déjà des étoiles, et les animaux que personne n'a encore pris. */
export function autresJoueurs(joueur: Joueur) {
  const jeu = lireJeu()
  const autres = JOUEURS.filter((j) => j.id !== joueur)
  return { connus: autres.filter((j) => jeu[j.id]), libres: autres.filter((j) => !jeu[j.id]) }
}

/** Le record à rappeler après une partie de `n` étoiles ; `null` si elle l'égale ou le bat. */
export function recordGarde(etoiles: Etoiles, niveau: string, n: number): number | null {
  const record = etoiles[niveau] ?? 0
  return record > n ? record : null
}

/** Ce que la dernière reprise a changé, pour pouvoir l'annuler tant que la page reste ouverte. */
let repris: { joueur: Joueur; niveau: string; avant?: number; apres: number }[] = []
let recusRepris: { joueur: Joueur; niveau: string }[] = []

/** Ajoute les étoiles d'une copie à celles de l'appareil : le meilleur de chaque niveau reste, rien n'est retiré. */
export function reprendreJeu(brut: unknown) {
  repris = []
  recusRepris = []
  if (typeof brut !== 'object' || brut === null) return
  const recus = objet((brut as Record<string, unknown>).recus)
  for (const { id } of JOUEURS) {
    const liste = recus && Object.hasOwn(recus, id) ? recus[id] : null
    if (!Array.isArray(liste)) continue
    for (const niveau of liste.filter(nomDeNiveau).slice(0, 50)) {
      if (lireRecus(id).includes(niveau)) continue
      recevoir(niveau, id)
      recusRepris.push({ joueur: id, niveau })
    }
  }
  for (const { id } of JOUEURS) {
    if (!Object.hasOwn(brut, id)) continue
    for (const [niveau, n] of Object.entries(saines((brut as Record<string, unknown>)[id]))) {
      const avant = lireEtoiles(id)[niveau]
      if (n <= (avant ?? 0)) continue
      garderEtoiles(niveau, n, id)
      repris.push({ joueur: id, niveau, avant, apres: n })
    }
  }
}

/** Retire ce que la reprise avait ajouté ; ce qui a été gagné ou remis à zéro depuis ne bouge pas. */
export function annulerReprise() {
  for (const { joueur, niveau, avant, apres } of repris) {
    const etoiles = lireEtoiles(joueur)
    if (etoiles[niveau] !== apres) continue
    if (avant === undefined) delete etoiles[niveau]
    else etoiles[niveau] = avant
    ecrireEtoiles(joueur, etoiles)
  }
  repris = []
  for (const { joueur, niveau } of recusRepris) ecrireRecus(joueur, lireRecus(joueur).filter((n) => n !== niveau))
  recusRepris = []
}

/**
 * Le premier niveau est ouvert ; chacun des autres s'ouvre quand le précédent est réussi. Un niveau déjà réussi
 * ou reçu l'est aussi : au relais, on joue celui de l'autre sans avoir fait les précédents.
 */
export const ouvert = (ids: string[], etoiles: Etoiles, i: number, recus: readonly string[] = []) =>
  i === 0 || (etoiles[ids[i - 1]!] ?? 0) > 0 || (etoiles[ids[i]!] ?? 0) > 0 || recus.includes(ids[i]!)

/** Le niveau où l'on en est : le premier pas encore réussi ; tout réussi, le dernier. */
export function niveauCourant(ids: string[], etoiles: Etoiles): number {
  const i = ids.findIndex((id) => !etoiles[id])
  return i < 0 ? ids.length - 1 : i
}
