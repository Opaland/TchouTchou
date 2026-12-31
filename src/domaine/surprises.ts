/**
 * Les surprises du paysage : de temps en temps, sans rien annoncer, une chose rare est là, puis n'y est plus. Rien à
 * gagner, rien à compter. Ici le hasard, la place et la durée ; les formes sont dans `babylon/surprises.ts`.
 * Millimètres, secondes. Sans interface.
 */
import { creerAlea, type Alea } from './alea'
import { emprise, type Catalogue, type Circuit } from './circuit'
import { chercherPlace, type Jouet } from './coffret'
import { branches, type Decor } from './decor'

export const SURPRISES = ['arc-en-ciel', 'robot', 'dinosaure', 'ours'] as const
export type GenreSurprise = (typeof SURPRISES)[number]

export interface Surprise {
  genre: GenreSurprise
  x: number
  y: number
  /** Orientation en degrés, comme le cap d'une pose. */
  cap: number
  /** Rayon de la place occupée au sol, qui donne aussi sa taille ; pour l'arc-en-ciel, celui de l'arc lui-même. */
  rayon: number
}

/** La place au sol d'une surprise posée dans l'herbe, comprise dans ce que `babylon/surprises.ts` dessine. */
export const RAYON = 34
/** Le temps qui passe sans rien, entre deux surprises, et ce que dure chacune, en secondes. */
export const ATTENTE = { min: 25, max: 150 }
export const DUREE = 32
/** Elle vient et s'en va en fondu : rien ne surgit. */
export const FONDU = 4
const ESSAIS = 600
/** Trop grand pour l'image, l'arc-en-ciel se dresse plus petit, ou un peu à côté ; plus petit encore, ce ne serait plus un arc dans le ciel. */
const TAILLES_ARC = [1, 0.8, 0.6, 0.45, 0.3]
const COTES_ARC = 8
/** Sur un téléphone, le ciel derrière le pays est sous les boutons : l'arc-en-ciel se pose alors dans l'herbe, comme un jouet, le plus grand possible. */
const TAILLES_ARC_POSE = [100, 80, 60, 45]
/** Un petit circuit sur un petit écran ne laisse qu'un bout d'herbe : plutôt un peu plus petite que pas de surprise. */
const TAILLES_POSEES = [RAYON, 26, 22]
/** Ce qui est assez haut pour cacher une surprise posée juste derrière. */
const HAUTS: ReadonlySet<string> = new Set(['gare', 'moulin', 'ferme', 'maison', 'arbre', 'grue', 'eglise', 'boutique', 'sapin', 'boule'])
/** Ce qu'un tel décor cache derrière lui à l'ouverture, en millimètres ; et ce que coûte d'être derrière : on n'y va que faute de mieux. */
const CACHE = 60
const DERRIERE_UN_DECOR = 2000
/** L'air laissé entre le dernier décor du fond et l'arc-en-ciel. */
const DERRIERE = 40

/**
 * Où poser cette surprise-là, ou `null` s'il n'y a pas la place : jamais sur la voie, ses branches, ses pièces
 * particulières, ni sur un décor ou un jouet. L'arc-en-ciel se dresse derrière tout le pays, vu de l'ouverture ; s'il n'y serait
 * pas vu, il se pose dans l'herbe, plus petit.
 * `seVoit` : ce que l'image du moment en montrerait, la vue le sait ; une place où elle serait cachée ne compte pas.
 */
export function placerSurprise(genre: GenreSurprise, c: Circuit, cat: Catalogue, largeur: number, decor: readonly Decor[], jouets: readonly Jouet[], alea: Alea, seVoit: (s: Surprise) => boolean = () => true): Surprise | null {
  const { voie, milieu, libre, tirer, dehors } = chercherPlace(c, cat, largeur, decor, jouets)
  if (voie.length === 0) return null
  if (genre === 'arc-en-ciel') {
    const e = emprise(c, cat, largeur)
    const fond = Math.max(e.minY + e.profondeur, ...[...decor, ...jouets].map((d) => d.y + d.rayon))
    for (const taille of TAILLES_ARC)
      for (let essai = 0; essai < COTES_ARC; essai++) {
        const s = { genre, x: milieu.x + (alea() - 0.5) * e.largeur * 0.4, y: fond + DERRIERE, cap: 0, rayon: Math.max(e.largeur, 400) * 0.45 * taille }
        if (seVoit(s)) return s
      }
  }
  const ecartees = branches(c, cat)
  const gare = decor.find((d) => d.genre === 'gare')
  const hauts = [...decor, ...jouets].filter((d) => HAUTS.has(d.genre))
  for (const rayon of genre === 'arc-en-ciel' ? TAILLES_ARC_POSE : TAILLES_POSEES) {
    let mieux: { x: number; y: number; loin: number } | null = null
    for (let essai = 0; essai < ESSAIS; essai++) {
      const { x, y } = tirer(alea)
      const proche = libre(x, y, rayon, true)
      if (proche === null || ecartees.some((p) => Math.hypot(p.x - x, p.y - y) < rayon + largeur)) continue
      if (!seVoit({ genre, x, y, cap: 0, rayon })) continue
      const cachee = hauts.some((d) => d.y < y && y - d.y < d.rayon + rayon + CACHE && Math.abs(d.x - x) < d.rayon + rayon / 2)
      // Près de la voie et dans l'image. Le robot, lui, attend le train du côté de la gare.
      const loin = proche + 5 * dehors(x) + (genre === 'robot' && gare ? Math.hypot(gare.x - x, gare.y - y) : 0) + (cachee ? DERRIERE_UN_DECOR : 0)
      if (!mieux || loin < mieux.loin) mieux = { x, y, loin }
    }
    // Tournée vers qui ouvre la vue, un peu de biais ; l'arc-en-ciel, bien en face.
    if (mieux) return { genre, x: mieux.x, y: mieux.y, cap: genre === 'arc-en-ciel' ? 0 : (Math.floor(alea() * 3) - 1) * 25, rayon }
  }
  return null
}

export interface TirageSurprises {
  /**
   * Avance le temps. `poser` : essaie de montrer cette surprise, et dit si elle a pu l'être. Rend ce qu'on voit d'elle,
   * de 0 (invisible) à 1 ; `null` quand il n'y en a pas.
   */
  avancer: (dt: number, poser: (genre: GenreSurprise) => boolean) => { genre: GenreSurprise; part: number } | null
}

/** Le hasard des surprises. `alea` : de quoi le fixer dans un test. */
export function tirerSurprises(alea: Alea): TirageSurprises {
  const attendre = () => ATTENTE.min + alea() * (ATTENTE.max - ATTENTE.min)
  let attente = attendre()
  let ici: { genre: GenreSurprise; age: number } | null = null
  let derniere: GenreSurprise | null = null
  /** Celle qui n'a pas trouvé sa place : elle passe la première au tour suivant. */
  let enRetard: GenreSurprise | null = null
  return {
    avancer(dt, poser) {
      if (ici) {
        ici.age += dt
        if (ici.age >= DUREE) ici = null
      } else if ((attente -= dt) <= 0) {
        attente = attendre()
        // Jamais deux fois de suite la même.
        const choix = SURPRISES.filter((g) => g !== derniere)
        const tiree = choix[Math.floor(alea() * choix.length)]!
        // Pas la place, ou pas le moment : elle attend le tour suivant. Si elle ne peut toujours pas, une autre passe devant.
        const venue = [...new Set([enRetard ?? tiree, tiree])].find(poser)
        if (venue) ici = { genre: (derniere = venue), age: 0 }
        if (!venue) enRetard ??= tiree
        else if (venue === enRetard) enRetard = null
      }
      if (!ici) return null
      const t = Math.min(1, ici.age / FONDU, (DUREE - ici.age) / FONDU)
      return { genre: ici.genre, part: t * t * (3 - 2 * t) }
    },
  }
}

/** Ce qu'une vue doit savoir faire pour accueillir les surprises. */
export interface VueSurprises {
  /** Construit la surprise, encore invisible. */
  montrer: (s: Surprise) => void
  /** Ce qu'on en voit, de 0 à 1. */
  voiler: (part: number) => void
  retirer: () => void
}

export interface Surprises {
  /** `nuit` : pas d'arc-en-ciel sans soleil. `leger` : l'image a encore la place de quelques triangles. */
  avancer: (dt: number, nuit: boolean, leger: boolean) => void
  /** Pour les parcours : celle qui est là, et ce qu'on en voit. */
  etat: () => (Surprise & { part: number }) | null
}

/** `coupees` : « moins d'animations », ou les mouvements arrêtés dans « Au calme » : il n'y en a aucune. */
export function donnerSurprises(vue: VueSurprises, placer: (genre: GenreSurprise, alea: Alea) => Surprise | null, coupees: boolean, alea: Alea = creerAlea(Math.floor(Math.random() * 2 ** 32))): Surprises {
  const tirage = tirerSurprises(alea)
  let ici: (Surprise & { part: number }) | null = null
  return {
    avancer(dt, nuit, leger) {
      if (coupees) return
      const vu = tirage.avancer(dt, (genre) => {
        const s = leger && !(nuit && genre === 'arc-en-ciel') ? placer(genre, alea) : null
        if (!s) return false
        ici = { ...s, part: 0 }
        vue.montrer(s)
        return true
      })
      if (ici && !vu) {
        ici = null
        vue.retirer()
      } else if (ici && vu) {
        // La nuit tombe d'un coup sur toute l'image : l'arc-en-ciel s'éteint avec le soleil.
        ici.part = nuit && ici.genre === 'arc-en-ciel' ? 0 : vu.part
        vue.voiler(ici.part)
      }
    },
    etat: () => ici,
  }
}
