/**
 * Les sons du train : la liste des enregistrements libres servis par le site,
 * les règles qui lient le bruit à la vitesse, et le carillon de gare. Données
 * et calculs purs : la lecture elle-même est dans `src/trois/son.ts`.
 */

import { passages } from './gare'
import { longueurElement, type Catalogue, type Circuit, type Point } from './circuit'
import { VITESSES } from './conduite'
import type { ModeleLoco } from './locomotives'

export type IdSon =
  | 'pilesMoteur'
  | 'pilesKlaxon'
  | 'vapeurEchappement'
  | 'vapeurSifflet'
  | 'dieselMoteur'
  | 'dieselCorne'
  | 'grandeVitesseMoteur'
  | 'grandeVitesseDeuxTons'
  | 'tramMoteur'
  | 'tramCloche'
  | 'regionalMoteur'
  | 'regionalTrompe'
  | 'marchandisesMoteur'
  | 'marchandisesCorne'
  | 'autorailMoteur'
  | 'autorailTutTut'
  | 'rouesJoint'
  | 'clochette'
  | 'passageANiveau'
  | 'carillonCloche'
  | 'ambianceOiseaux'
  | 'ambianceGrillons'

export interface SonLibre {
  id: IdSon
  /** Nom du fichier dans `public/sons`. */
  fichier: string
  /** Ce qu'on entend, dit à un parent. */
  role: string
  /** Titre donné par son auteur sur Freesound. */
  titre: string
  /** Ce que l’écran montre à la place d’un titre d’origine qui cite une marque. */
  affiche?: string
  auteur: string
  adresse: string
  licence: 'Creative Commons 0'
  /** Jour où la licence a été relue sur la page, année-mois-jour. */
  consulteLe: string
}

export const ADRESSE_CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/deed.fr'

/** Tenir cette liste, `public/sons` et `docs/SONS.md` ensemble : un test les compare. */
export const SONS: SonLibre[] = [
  { id: 'pilesMoteur', fichier: 'piles-moteur.mp3', role: 'Le moteur de la locomotive à piles', titre: 'electrische auto kort.wav', auteur: 'JeroenWals', adresse: 'https://freesound.org/people/JeroenWals/sounds/592498/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'pilesKlaxon', fichier: 'piles-klaxon.mp3', role: 'Le « tut tut » de la locomotive à piles', titre: 'Horn Toy (Claun like sound) 1', auteur: 'Matislav', adresse: 'https://freesound.org/people/Matislav/sounds/564696/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'vapeurEchappement', fichier: 'vapeur-tchou.mp3', role: 'Le « tchou » de la locomotive à vapeur', titre: 'single steam train chuff', auteur: 'birdOfTheNorth', adresse: 'https://freesound.org/people/birdOfTheNorth/sounds/623817/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'vapeurSifflet', fichier: 'vapeur-sifflet-proche.mp3', role: 'Le sifflet de la locomotive à vapeur', titre: 'steam_locomotive_close.aif', auteur: 'Heigh-hoo', adresse: 'https://freesound.org/people/Heigh-hoo/sounds/9922/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'dieselMoteur', fichier: 'diesel-moteur.mp3', role: 'Le moteur de la locomotive diesel', titre: 'three_diesel_locomotives_idling_loop1.wav', auteur: 'themanitou', adresse: 'https://freesound.org/people/themanitou/sounds/146326/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'dieselCorne', fichier: 'diesel-corne-nette.mp3', role: 'La corne de la locomotive diesel', titre: 'Locomotive Horn (whistle)', auteur: 'kangaroovindaloo', adresse: 'https://freesound.org/people/kangaroovindaloo/sounds/278176/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'grandeVitesseMoteur', fichier: 'grande-vitesse-passage.mp3', role: 'Le roulement du train à grande vitesse', affiche: 'Passage d’un train à grande vitesse', titre: 'Passing ICE-Train.wav', auteur: 'klaard', adresse: 'https://freesound.org/people/klaard/sounds/436106/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'grandeVitesseDeuxTons', fichier: 'grande-vitesse-deux-tons.mp3', role: 'Les deux tons du train à grande vitesse', affiche: 'Avertisseur d’un train de voyageurs', titre: 'Train Horn passenger - long blast (InterCity Express).wav', auteur: 'JotrainG', adresse: 'https://freesound.org/people/JotrainG/sounds/647668/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'tramMoteur', fichier: 'tram-roulement.mp3', role: 'Le roulement du tram-train', titre: 'blue_tram_1.wav', auteur: 'martats', adresse: 'https://freesound.org/people/martats/sounds/216730/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'tramCloche', fichier: 'tram-cloche.mp3', role: 'La cloche du tram-train', titre: 'FXSaSc Berlin Tram Train Ring Bell Alexanderplatz.wav', auteur: 'Profispiesser', adresse: 'https://freesound.org/people/Profispiesser/sounds/543825/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'regionalMoteur', fichier: 'regional-moteur.mp3', role: 'Le moteur du train à étage', affiche: 'Passage d’un train de voyageurs et d’un train de marchandises', titre: 'Passenger train type 27WE ELF and ET22 electric locomotive with freight train', auteur: 'alexdarek', adresse: 'https://freesound.org/people/alexdarek/sounds/698328/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'regionalTrompe', fichier: 'regional-trompe.mp3', role: 'La trompe du train à étage', affiche: 'Avertisseur d’une locomotive', titre: 'renfe 333 horn', auteur: 'Fercraft64', adresse: 'https://freesound.org/people/Fercraft64/sounds/747798/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'marchandisesMoteur', fichier: 'marchandises-roulement.mp3', role: 'Le roulement de la locomotive de marchandises', affiche: 'Passage d’un train de marchandises', titre: 'Freight train (VL10)  (Zoom H6 recorder)', auteur: 'Walking.With.Microphones', adresse: 'https://freesound.org/people/Walking.With.Microphones/sounds/259277/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'marchandisesCorne', fichier: 'marchandises-corne.mp3', role: 'La corne de la locomotive de marchandises', titre: 'Train horn', auteur: 'L83', adresse: 'https://freesound.org/people/L83/sounds/455157/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'autorailMoteur', fichier: 'autorail-moteur.mp3', role: 'Le moteur du petit autorail', affiche: 'Train diesel à l’arrêt en gare, à Taïwan', titre: '260623_102319_Taiwan Alishan forset railway  Zhaoping Station - Diesel Train Idling - June Station Ambience_台灣阿里山沼平車站6月_火車待機', auteur: 'BayTsai', adresse: 'https://freesound.org/people/BayTsai/sounds/860233/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'autorailTutTut', fichier: 'autorail-tut-tut.mp3', role: 'Le « tut-tut » du petit autorail', affiche: 'Avertisseur d’une locomotive, coup bref', titre: 'renfe 333.3 horn', auteur: 'Fercraft64', adresse: 'https://freesound.org/people/Fercraft64/sounds/684655/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'rouesJoint', fichier: 'roues-joint.mp3', role: 'Les roues sur un joint de rail', titre: 'old passenger train', auteur: 'Julian_Eftei', adresse: 'https://freesound.org/people/Julian_Eftei/sounds/825616/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'clochette', fichier: 'clochette.mp3', role: 'La clochette du rail à clochette', titre: 'bell8.wav', auteur: 'creeeeak', adresse: 'https://freesound.org/people/creeeeak/sounds/531031/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'passageANiveau', fichier: 'passage-a-niveau.mp3', role: 'La sonnette du passage à niveau', titre: 'passage à niveaux - cloche.wav', auteur: 'nicotep', adresse: 'https://freesound.org/people/nicotep/sounds/574678/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'carillonCloche', fichier: 'carillon-cloche.mp3', role: 'La cloche du carillon de gare', titre: 'Tubular Bells - C4 (TB_hit_C4_v4_rr1.wav)', auteur: 'sgossner', adresse: 'https://freesound.org/people/sgossner/sounds/374273/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'ambianceOiseaux', fichier: 'ambiance-oiseaux.mp3', role: 'Les oiseaux, le jour', titre: 'Blackbird.wav', auteur: 'Kimskell', adresse: 'https://freesound.org/people/Kimskell/sounds/628029/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
  { id: 'ambianceGrillons', fichier: 'ambiance-grillons.mp3', role: 'Les grillons, la nuit', titre: 'Night Crickets 02', auteur: 'Vrymaa', adresse: 'https://freesound.org/people/Vrymaa/sounds/805466/', licence: 'Creative Commons 0', consulteLe: '2026-12-27' },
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
  // À quel point la fin ressemble au début : un moteur régulier est en phase, les deux s'ajoutent
  // alors au lieu de se mêler, et le raccord gonflerait de 3 dB sans ce calcul.
  let croise = 0
  let debuts = 0
  let fins = 0
  for (let i = 0; i < n; i++) {
    croise += utile[i]! * utile[longueur + i]!
    debuts += utile[i]! * utile[i]!
    fins += utile[longueur + i]! * utile[longueur + i]!
  }
  const ressemblance = debuts > 0 && fins > 0 ? Math.max(0, croise / Math.sqrt(debuts * fins)) : 0
  for (let i = 0; i < n; i++) {
    const avance = ((i + 0.5) / n) * (Math.PI / 2)
    const [entrant, sortant] = [Math.sin(avance), Math.cos(avance)]
    const poids = Math.sqrt(1 + 2 * ressemblance * entrant * sortant)
    boucle[i] = (utile[i]! * entrant + utile[longueur + i]! * sortant) / poids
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
 * Le carillon de gare de TchouTchou. Ses quatre hauteurs, à l'octave près, sont celles d'une phrase du carillon de
 * Westminster (air du XVIIIe siècle, libre de droits) ; le rythme, lui, est à nous. Il ne reprend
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

/** La note d'un carillon, jouée sur la cloche enregistrée : elle donne le do grave (60), jouée telle quelle. */
export function lectureCarillon(midi: number): number {
  return 2 ** ((midi - 60) / 12)
}

/**
 * Niveaux visés, en LUFS, sur la bande qu'un téléphone rend (500 Hz à 10 kHz). Les réglages de
 * `MIX` et de `VOLUMES` sont trouvés à la mesure pour les atteindre : voir docs/SONS.md.
 */
export const NIVEAUX = { moteur: -22, avertisseur: -15, ambiance: -34, carillon: -22 }

/** Ce que « doucement » perd sur « vite », en décibels. */
const ECART_DOUX = 3

/** Volume de tout le train selon sa vitesse : 1 à « vite », un peu moins quand il va doucement. */
export function gainAllure(ratio: number): number {
  const doux = VITESSES.doucement / VITESSES.vite
  return 10 ** (((borner(ratio) - 1) / (1 - doux)) * (ECART_DOUX / 20))
}

export interface Reglage {
  /** Gain de tout ce qui roule : boucle du moteur, ou coups de vapeur, et roues sur les joints. */
  moteur: number
  avertisseur: number
  /** Les mêmes pour les bruits calculés, qui servent quand un fichier manque. */
  repliMoteur: number
  repliAvertisseur: number
}

/** Trouvés à la mesure, train par train. */
export const MIX: Record<ModeleLoco, Reglage> = {
  electrique: { moteur: 1.14, avertisseur: 1.21, repliMoteur: 0.888, repliAvertisseur: 0.87 },
  vapeur: { moteur: 0.398, avertisseur: 1.64, repliMoteur: 0.327, repliAvertisseur: 0.855 },
  diesel: { moteur: 0.612, avertisseur: 0.977, repliMoteur: 1.46, repliAvertisseur: 3.45 },
  grandeVitesse: { moteur: 0.289, avertisseur: 0.462, repliMoteur: 0.287, repliAvertisseur: 0.872 },
  tramtrain: { moteur: 0.682, avertisseur: 1.03, repliMoteur: 0.338, repliAvertisseur: 2.46 },
  regional: { moteur: 0.582, avertisseur: 0.491, repliMoteur: 0.724, repliAvertisseur: 2.38 },
  marchandises: { moteur: 0.52, avertisseur: 1.12, repliMoteur: 1.03, repliAvertisseur: 5.64 },
  autorail: { moteur: 0.562, avertisseur: 0.6, repliMoteur: 1.25, repliAvertisseur: 3.49 },
}

/**
 * Gain des bruits calculés de la gare et du paysage, et du carillon calculé. Réglés à la mesure à −22 LUFS
 * sur la bande d'un téléphone, comme le train : en dessous, il les couvre. Le moulin, un souffle grave,
 * reste discret sur un petit haut-parleur.
 */
export const CALCULES = { gare: 1.97, hop: 0.71, ferme: 0.9, etang: 1.25, moulin: 1, carillon: 1.14, air: 1.14 }

/** Volume des sons qui ne dépendent pas du train. */
export const VOLUMES = { roues: 0.152, clochette: 0.484, passage: 1.1, carillon: 0.365, oiseaux: 0.152, grillons: 0.842 }

/** Pendant l'avertisseur, le train baisse vite, puis remonte en douceur (constantes de temps, en secondes). */
export const BAISSE = { niveau: 0.35, descente: 0.03, remontee: 0.3 }

/** Un avertisseur ne se relance pas tant qu'il sonne : des appuis répétés ne s'empilent pas. */
export function avertisseurLibre(maintenant: number, finDuPrecedent: number): boolean {
  return maintenant >= finDuPrecedent
}

/** Le « toc » d'un appui pendant que l'avertisseur sonne : bref, et jamais plus d'un par `ecart` secondes. */
export const RAPPEL = { hauteur: 1400, duree: 0.05, volume: 1.4, ecart: 0.15 }

/** Secondes d'attente avant de redemander un son resté introuvable ; la dernière vaut pour toutes les suivantes. */
const REPRISES = [2, 10, 30, 60]

/** Arrivé autant de fois illisible, ou absent du site, le fichier est tenu pour perdu : le redemander n'y changerait rien. */
const ABIMES = 3

/**
 * Le son a échoué `echecs` fois, dont `abimes` en arrivant illisible ou en n'étant pas sur le site, la dernière il y a `depuis` secondes :
 * faut-il le redemander ?
 */
export function aRedemander(echecs: number, depuis: number, abimes = 0): boolean {
  return abimes < ABIMES && depuis >= REPRISES[Math.min(echecs, REPRISES.length) - 1]!
}

/** Le moteur enregistré de chaque train, joué en boucle ; la vapeur, elle, bat à coups séparés. */
export const MOTEURS: Record<ModeleLoco, IdSon | null> = {
  electrique: 'pilesMoteur',
  vapeur: null,
  diesel: 'dieselMoteur',
  grandeVitesse: 'grandeVitesseMoteur',
  tramtrain: 'tramMoteur',
  regional: 'regionalMoteur',
  marchandises: 'marchandisesMoteur',
  autorail: 'autorailMoteur',
}

export const AVERTISSEURS: Record<ModeleLoco, IdSon> = {
  electrique: 'pilesKlaxon',
  vapeur: 'vapeurSifflet',
  diesel: 'dieselCorne',
  grandeVitesse: 'grandeVitesseDeuxTons',
  tramtrain: 'tramCloche',
  regional: 'regionalTrompe',
  marchandises: 'marchandisesCorne',
  autorail: 'autorailTutTut',
}

export interface Besoins {
  modele: ModeleLoco
  /** `false` : on n'entend que le paysage, dont les bruits sont calculés ; rien à demander pour le train. */
  train?: boolean
  ambiance: boolean
  nuit: boolean
  /** La voie a un rail à clochette, un passage à niveau. */
  clochette: boolean
  passage: boolean
}

/** Les seuls fichiers à demander au réseau pour ce qu'on est en train de regarder. */
export function sonsUtiles(b: Besoins): IdSon[] {
  const ids: IdSon[] = b.train === false ? [] : ['rouesJoint', 'carillonCloche', AVERTISSEURS[b.modele], MOTEURS[b.modele] ?? 'vapeurEchappement']
  if (b.ambiance) ids.push(b.nuit ? 'ambianceGrillons' : 'ambianceOiseaux')
  if (b.clochette) ids.push('clochette')
  if (b.passage) ids.push('passageANiveau')
  return ids
}

export interface PieceSonore {
  quoi: 'clochette' | 'passage'
  /** Distance du milieu de la pièce, le long du chemin du train. */
  a: number
}

/** Les rails à clochette et les passages à niveau, situés sur le chemin que le train suit (`points`). */
export function piecesSonores(circuit: Circuit, points: Point[], cat: Catalogue, passagesPoses: readonly number[] = []): PieceSonore[] {
  const debuts: number[] = []
  let distance = 0
  points.forEach((p, i) => {
    const avant = points[i - 1]
    if (avant) distance += Math.hypot(p.x - avant.x, p.y - avant.y, p.z - avant.z)
    debuts[p.element] ??= distance
  })
  return circuit.elements.flatMap((e, i) => {
    // Un passage à niveau posé à la main sur une droite sonne comme la pièce de la caisse.
    const habit = passagesPoses.includes(i) ? 'passage' : cat.get(e.piece)?.habit
    if ((habit !== 'clochette' && habit !== 'passage') || debuts[i] === undefined) return []
    return [{ quoi: habit, a: debuts[i] + longueurElement(e, cat) / 2 }]
  })
}

/** La locomotive, allant de `avant` à `apres`, a-t-elle franchi le point `a` ? Le décompte est celui de la gare. */
export function franchit(avant: number, apres: number, a: number, tour: number): boolean {
  return passages(apres, a, tour) > passages(avant, a, tour)
}

/** La sonnette commence quand le train approche, à cette distance du passage, en millimètres. */
export const APPROCHE_SONNETTE = 150

/** Secondes de sonnette : le temps d'arriver puis de dégager le passage, entre un coup bref et l'enregistrement entier. */
export function dureeSonnette(vitesse: number, longueurTrain: number): number {
  const temps = (APPROCHE_SONNETTE * 2 + longueurTrain) / Math.max(1, vitesse)
  return Math.max(1.5, Math.min(6, temps))
}
