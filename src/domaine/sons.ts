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
    fichier: 'vapeur-sifflet-au-loin.mp3',
    role: 'Le sifflet de la locomotive à vapeur',
    titre: 'steam-train-whistle.wav',
    auteur: 'gadzooks',
    adresse: 'https://freesound.org/people/gadzooks/sounds/188240/',
    licence: 'Creative Commons 0',
    consulteLe: '2026-12-26',
  },
  {
    id: 'dieselMoteur',
    fichier: 'diesel-ralenti.mp3',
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

const AVANCE_MIN = 0.2
const AVANCE_MAX = 1.5
/** Au-delà de ce retard, le son a été mis en pause : on ne rattrape rien, on repart. */
const RETARD_MAX = 2

/**
 * Le rythme (clacs des rails, coups de vapeur) est préparé un peu à l'avance, à
 * chaque passe. Rend cette avance, en secondes, d'après le temps écoulé entre
 * deux passes : un cinquième de seconde quand l'appareil suit, davantage quand
 * il peine et que les passes s'espacent. Sans cela, un appareil lent laisserait
 * passer l'heure des coups, et le train ne battrait qu'au rythme de ses images.
 * Bornée : ce qui est déjà préparé ne suit plus la vitesse.
 */
export function avanceDuRythme(ecartEntrePasses: number): number {
  const ecart = Number.isFinite(ecartEntrePasses) ? Math.max(0, ecartEntrePasses) : 0
  return Math.max(AVANCE_MIN, Math.min(AVANCE_MAX, ecart * 2))
}

/**
 * Instant du prochain coup, sur l'horloge du son. Si l'heure prévue est passée,
 * on saute les coups perdus en gardant la mesure : le rythme ne se décale pas
 * à chaque à-coup de l'appareil. Au départ (`prevu` à 0) ou après une pause, on
 * repart presque tout de suite.
 */
export function prochainCoup(prevu: number, maintenant: number, intervalle: number): number {
  if (prevu >= maintenant) return prevu
  const retard = maintenant - prevu
  if (!(intervalle > 0) || retard > RETARD_MAX) return maintenant + 0.05
  return prevu + Math.ceil(retard / intervalle) * intervalle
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

/**
 * Période, en secondes, du battement régulier d'un bruit de moteur (le volume qui gonfle et
 * retombe), ou `null` s'il n'y en a pas de net. Sert à vérifier qu'une boucle fait un nombre
 * entier de battements : sinon le rythme du moteur fait un faux pas à chaque tour.
 */
export function periodeDuBattement(echantillons: Float32Array, frequence: number): number | null {
  // Le volume, relevé tous les 2,5 millièmes de seconde.
  const pas = Math.max(1, Math.round(frequence * 0.0025))
  const n = Math.floor(echantillons.length / pas)
  const parSeconde = frequence / pas
  const mini = Math.round(0.08 * parSeconde)
  const maxi = Math.min(Math.round(0.6 * parSeconde), Math.floor(n / 3))
  if (maxi <= mini + 2) return null
  const volume = new Float64Array(n)
  let moyenne = 0
  for (let i = 0; i < n; i++) {
    let somme = 0
    for (let j = i * pas; j < (i + 1) * pas; j++) somme += echantillons[j]! * echantillons[j]!
    volume[i] = Math.sqrt(somme / pas)
    moyenne += volume[i]! / n
  }
  for (let i = 0; i < n; i++) volume[i]! -= moyenne
  /** À quel point le volume se ressemble à lui-même, décalé de `d` relevés : 1 = identique. */
  const ressemblance = (d: number) => {
    let somme = 0
    for (let i = 0; i + d < n; i++) somme += volume[i]! * volume[i + d]!
    return somme / (n - d)
  }
  const energie = ressemblance(0)
  if (energie <= 0) return null
  const meilleur = (de: number, a: number) => {
    let ou = de
    let combien = -Infinity
    for (let d = de; d <= a; d++) {
      const r = ressemblance(d)
      if (r > combien) [ou, combien] = [d, r]
    }
    return { ou, combien }
  }
  const plusFort = meilleur(mini, maxi)
  if (plusFort.combien / energie < 0.3) return null
  // Le battement se retrouve aussi deux périodes plus loin : on garde le premier sommet presque aussi haut.
  const premier = { ...plusFort }
  for (let d = mini + 1; d < plusFort.ou; d++) {
    const r = ressemblance(d)
    if (r >= 0.85 * plusFort.combien && r >= ressemblance(d - 1) && r >= ressemblance(d + 1)) {
      premier.ou = d
      break
    }
  }
  // On affine en cherchant le même battement deux, trois… jusqu'à dix périodes plus loin.
  const marge = Math.max(2, Math.round(premier.ou * 0.2))
  let decalage = premier.ou
  let tours = 1
  while (tours < 10) {
    const vise = Math.round((decalage * (tours + 1)) / tours)
    if (vise + marge >= n / 2) break
    decalage = meilleur(vise - marge, vise + marge).ou
    tours++
  }
  // Le sommet tombe entre deux relevés : on l'estime par la parabole qui passe par ses voisins.
  const [avant, ici, apres] = [ressemblance(decalage - 1), ressemblance(decalage), ressemblance(decalage + 1)]
  const courbure = avant - 2 * ici + apres
  const fin = courbure < 0 ? (0.5 * (avant - apres)) / courbure : 0
  return (decalage + fin) / tours / parSeconde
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
