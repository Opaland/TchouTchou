/**
 * Les sons du train : la liste des enregistrements libres servis par le site,
 * les règles qui lient le bruit à la vitesse, et le carillon de gare. Données
 * et calculs purs : la lecture elle-même est dans `src/trois/son.ts`.
 */

export type IdSon = 'vapeurEchappement' | 'vapeurSifflet' | 'dieselMoteur' | 'dieselCorne' | 'grandeVitesseSouffle'

export interface SonLibre {
  id: IdSon
  /** Nom du fichier dans `public/sons`. */
  fichier: string
  /** Ce qu'on entend, dit à un parent. */
  role: string
  /** Titre donné par son auteur sur Freesound. */
  titre: string
  auteur: string
  adresse: string
  licence: 'Creative Commons 0'
  /** Jour où la licence a été relue sur la page, année-mois-jour. */
  consulteLe: string
}

export const ADRESSE_CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/deed.fr'

/** Tenir cette liste, `public/sons` et `docs/SONS.md` ensemble : un test les compare. */
export const SONS: SonLibre[] = [
  {
    id: 'vapeurEchappement',
    fichier: 'vapeur-echappement.mp3',
    role: 'Le « tchou » de la locomotive à vapeur',
    titre: 'single steam train chuff',
    auteur: 'birdOfTheNorth',
    adresse: 'https://freesound.org/people/birdOfTheNorth/sounds/623817/',
    licence: 'Creative Commons 0',
    consulteLe: '2026-12-26',
  },
  {
    id: 'vapeurSifflet',
    fichier: 'vapeur-sifflet.mp3',
    role: 'Le sifflet de la locomotive à vapeur',
    titre: 'G48-08-Close Train Whistle.wav',
    auteur: 'craigsmith',
    adresse: 'https://freesound.org/people/craigsmith/sounds/438776/',
    licence: 'Creative Commons 0',
    consulteLe: '2026-12-26',
  },
  {
    id: 'dieselMoteur',
    fichier: 'diesel-moteur.mp3',
    role: 'Le moteur de la locomotive diesel',
    titre: 'three_diesel_locomotives_idling_loop1.wav',
    auteur: 'themanitou',
    adresse: 'https://freesound.org/people/themanitou/sounds/146326/',
    licence: 'Creative Commons 0',
    consulteLe: '2026-12-26',
  },
  {
    id: 'dieselCorne',
    fichier: 'diesel-corne.mp3',
    role: 'La corne de la locomotive diesel',
    titre: 'Locomotive Horn (whistle)',
    auteur: 'kangaroovindaloo',
    adresse: 'https://freesound.org/people/kangaroovindaloo/sounds/278176/',
    licence: 'Creative Commons 0',
    consulteLe: '2026-12-26',
  },
  {
    id: 'grandeVitesseSouffle',
    fichier: 'grande-vitesse-souffle.mp3',
    role: 'Le souffle du train à grande vitesse',
    titre: 'High Speed Train Breathing Noise Loop',
    auteur: 'qubodup',
    adresse: 'https://freesound.org/people/qubodup/sounds/750222/',
    licence: 'Creative Commons 0',
    consulteLe: '2026-12-26',
  },
]

/** Vitesse du train ramenée entre l'arrêt (0) et un peu plus que « vite » (1,2). */
function borner(ratio: number): number {
  return Number.isFinite(ratio) ? Math.max(0, Math.min(1.2, ratio)) : 0
}

/**
 * Vitesse de lecture d'une boucle de moteur : l'enregistrement est joué plus
 * vite, donc plus aigu, quand le train accélère. 1 = comme enregistré.
 */
export function vitesseDeLecture(ratio: number): number {
  return 0.8 + borner(ratio) * 0.55
}

/** Secondes entre deux coups d'échappement de la vapeur ; `null` à l'arrêt. */
export function intervalleEchappement(ratio: number): number | null {
  const v = borner(ratio)
  if (v <= 0.01) return null
  return 0.34 / (0.3 + v)
}

/** En dessous, c'est le silence que l'encodage ajoute autour du son. */
const SEUIL_SILENCE = 1e-3

/**
 * Prépare un enregistrement à tourner en boucle : retire le silence du début
 * et de la fin, puis fond la fin dans le début, à puissance constante, pour
 * qu'on n'entende pas le raccord. Le résultat est plus court de la durée du
 * fondu (en secondes).
 */
export function boucler(echantillons: Float32Array, frequence: number, fondu = 0.15): Float32Array {
  let debut = 0
  let fin = echantillons.length
  while (debut < fin && Math.abs(echantillons[debut]!) < SEUIL_SILENCE) debut++
  while (fin > debut && Math.abs(echantillons[fin - 1]!) < SEUIL_SILENCE) fin--
  const utile = echantillons.subarray(debut, fin)
  const n = Math.round(fondu * frequence)
  // Trop court : un fondu mangerait tout le son.
  if (n < 1 || utile.length < n * 3) return utile.slice()
  const longueur = utile.length - n
  const boucle = utile.slice(0, longueur)
  for (let i = 0; i < n; i++) {
    const avance = ((i + 0.5) / n) * (Math.PI / 2)
    boucle[i] = utile[i]! * Math.sin(avance) + utile[longueur + i]! * Math.cos(avance)
  }
  return boucle
}

export interface NoteCarillon {
  nom: string
  /** Numéro de la note sur un clavier (la du diapason = 69). */
  midi: number
  /** Départ et durée de résonance, en secondes. */
  debut: number
  duree: number
}

/**
 * Le carillon de gare de TchouTchou, composé pour l'application. Il ne reprend
 * ni les notes (do, sol, la bémol, mi bémol), ni les sauts, ni le rythme de
 * l'indicatif de la SNCF, qui est une œuvre protégée : un test le vérifie.
 */
export const CARILLON: NoteCarillon[] = [
  { nom: 'la', midi: 69, debut: 0, duree: 0.9 },
  { nom: 'do dièse', midi: 73, debut: 0.6, duree: 0.6 },
  { nom: 'si', midi: 71, debut: 0.9, duree: 0.6 },
  { nom: 'mi', midi: 76, debut: 1.2, duree: 1.8 },
]

export function hertz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}
