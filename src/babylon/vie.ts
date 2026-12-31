/**
 * Ce qui bouge dans le pays : bêtes, ailes du moulin, canards, voyageurs du quai, nuages, ballon, avion. Un pur
 * calcul de places et d'angles, que chaque vue applique à ses objets. Millimètres, secondes, radians ; mêmes axes
 * que `decors.ts`.
 */
import type { Decor } from '../domaine/decor'
import { poserPoint } from './atelier'
import { ATTENTE, construireDecor, GROS, placeDe, SIGNAL, surLEau } from './decors'
import type { V3 } from './solides'

/** Hauteur ordinaire du saut des bêtes, en millimètres, et secondes entre deux petits bonds d'invitation. */
const SAUT = 28
const INVITATION = 8
/** Le temps que met un voyageur à monter, et celui qui sépare deux montées, en secondes. */
const MONTEE = 1
const CHACUN_SON_TOUR = 0.5

/** Les coins du paysage qui répondent au doigt. */
export type CoinVivant = 'ferme' | 'vache' | 'moulin' | 'etang'

export interface Mobile {
  lieu: V3
  tour: number
}

/** Où en est chaque chose, à cet instant. */
export interface Instant {
  /** Hauteur du saut des bêtes de la ferme, et de celui des vaches posées à la main. */
  betes: number
  vaches: number
  /** Angle des ailes, autour de l'axe du moulin. */
  ailes: number
  /** Les canards de chaque étang, dans l'ordre des décors. */
  canards: Mobile[]
  /** Dans le repère de la gare. */
  voyageurs: { visible: boolean; lieu: V3; taille: number }[]
  signal: { visible: boolean; lieu: V3 }
  /** De combien les nuages ont tourné autour du milieu du circuit. */
  nuages: number
  ballon: V3
  avion: Mobile
}

export interface Vie {
  readonly instant: Instant
  /** `t` : l'heure de la vue, en secondes. */
  animer: (t: number, dt: number) => void
  /** Combien de voyageurs attendent sur le quai (trois au plus se voient). `dEmblee` : ceux qui n'attendent pas ne sont pas là, au lieu de monter dans le train. */
  definirVoyageurs: (combien: number, dEmblee?: boolean) => void
  voyageursVisibles: () => number
  voyageursEnMontee: () => number
  signalVisible: () => boolean
  /** On a touché un coin du paysage : les bêtes ou la vache sautent (de `haut` millimètres, plus haut quand elles sont loin), les ailes du moulin s'emballent, les canards filent. */
  reagir: (coin: CoinVivant, haut?: number) => void
  /** Ce qui bouge vraiment : hauteur des bêtes, celles de la ferme ou la vache posée à la main (mm), vitesse des ailes et des canards (radians par seconde). */
  mouvements: () => { betes: number; ailes: number; canards: number }
  /** Le saut des seules vaches posées à la main, en millimètres. */
  sautDesVaches: () => number
  /** Ce qu'il reste de leur élan aux bêtes touchées, de 1 (à l'instant) à 0 : celles de la ferme ne sautent pas que touchées. */
  elanDesBetes: () => { ferme: number; vache: number }
}

/** `centre` : le milieu du circuit ; `taille` : son étendue, qui règle celle du ciel. `calme` : personne n'anime, chacun reste à sa place. */
export function donnerVie(decor: readonly Decor[], centre: V3, taille: number, calme = false): Vie {
  const gare = decor.some((d) => d.genre === 'gare')
  const ferme = decor.some((d) => d.genre === 'ferme')
  const moulin = decor.some((d) => d.genre === 'moulin')
  const rondes = decor.filter((d) => d.genre === 'etang').flatMap((d) => construireDecor(d).canards.map((c) => ({ ...c, milieu: placeDe(d).lieu })))

  /** `part` : secondes écoulées depuis qu'il monte dans le train (0 : il ne monte pas ; négatif : il attend son tour). */
  const voyageurs = gare ? ATTENTE.map(() => ({ attend: true, part: 0 })) : []
  /** Ce qu'il reste d'élan à chaque coin touché, de 1 (à l'instant) à 0. */
  const elan: Record<CoinVivant, number> = { ferme: 0, vache: 0, moulin: 0, etang: 0 }
  const hautDuSaut = { ferme: SAUT, vache: SAUT }
  /** Touchées : trois sauts, de moins en moins hauts. */
  const saut = (qui: 'ferme' | 'vache') => (elan[qui] > 0 ? Math.abs(Math.sin((1 - elan[qui]) * Math.PI * 3)) * hautDuSaut[qui] * elan[qui] : 0)
  let ronde = 0
  /** Vitesses relevées d'une image à la suivante. */
  const vitesses = { ailes: 0, canards: 0 }

  const instant: Instant = {
    betes: 0,
    vaches: 0,
    ailes: 0,
    canards: [],
    voyageurs: voyageurs.map((_, i) => ({ visible: true, lieu: [...ATTENTE[i]!], taille: GROS })),
    signal: { visible: gare, lieu: [...SIGNAL] },
    nuages: 0,
    ballon: [0, 0, 0],
    avion: { lieu: [0, 0, 0], tour: 0 },
  }

  const vie: Vie = {
    instant,
    definirVoyageurs(combien, dEmblee = false) {
      voyageurs.forEach((v, i) => {
        const attend = i < combien
        // Celui qui cesse d'attendre monte dans le train : il avance vers la voie en rapetissant. Sans animation, il n'est plus là.
        if (v.attend && !attend && !calme && !dEmblee) v.part = -1e-6 - i * CHACUN_SON_TOUR
        else if (attend || calme || dEmblee) v.part = 0
        v.attend = attend
        if (v.part === 0) instant.voyageurs[i] = { visible: attend, lieu: [...ATTENTE[i]!], taille: GROS }
      })
      instant.signal.visible = gare && combien > 0
    },
    voyageursEnMontee: () => voyageurs.filter((v) => v.part !== 0).length,
    voyageursVisibles: () => voyageurs.filter((v, i) => instant.voyageurs[i]!.visible && v.part === 0).length,
    signalVisible: () => instant.signal.visible,
    reagir(coin, haut = SAUT) {
      if (coin === 'ferme' || coin === 'vache') hautDuSaut[coin] = Math.max(SAUT, Math.min(3 * SAUT, haut))
      // En mouvements réduits rien ne s'anime : aucun élan à prendre.
      if (!calme) elan[coin] = 1
    },
    mouvements: () => ({ betes: Math.max(instant.betes, instant.vaches), ...vitesses }),
    sautDesVaches: () => instant.vaches,
    elanDesBetes: () => ({ ferme: elan.ferme, vache: elan.vache }),
    animer(t, dt) {
      const tourAiles = moulin ? 0.9 + elan.moulin * 9 : 0
      const tourCanards = 0.25 + elan.etang * 3
      instant.ailes += dt * tourAiles
      ronde += dt * tourCanards
      if (dt > 0) Object.assign(vitesses, { ailes: tourAiles, canards: rondes.length > 0 ? tourCanards : 0 })
      instant.canards = rondes.map((c) => {
        const { lieu, tour } = surLEau(c, ronde)
        return { lieu: poserPoint(lieu, c.milieu, 0), tour }
      })
      if (ferme) {
        // Sans qu'on les touche, un petit bond de temps en temps : elles invitent à les toucher.
        const seul = (t + INVITATION - 2.5) % INVITATION
        instant.betes =
          elan.ferme > 0 ? saut('ferme')
          : seul < 0.45 ? Math.sin((seul / 0.45) * Math.PI) * 14
          : 0
      }
      instant.vaches = saut('vache')
      elan.ferme = Math.max(0, elan.ferme - dt / 1.6)
      elan.vache = Math.max(0, elan.vache - dt / 1.6)
      elan.moulin = Math.max(0, elan.moulin - dt / 4)
      elan.etang = Math.max(0, elan.etang - dt / 3)
      if (!calme) instant.signal.lieu[1] = SIGNAL[1] + Math.sin(t * 4) * 5
      voyageurs.forEach((v, i) => {
        const vu = instant.voyageurs[i]!
        const [x, y, z] = ATTENTE[i]!
        if (v.part !== 0) {
          v.part += dt
          const k = Math.max(0, Math.min(1, v.part / MONTEE))
          vu.lieu = [x, y + Math.sin(k * Math.PI) * 9, z - k * 26]
          vu.taille = GROS * (1 - k * 0.75)
          if (k >= 1) {
            v.part = 0
            vu.visible = false
          }
        } else if (v.attend) {
          // En attendant, ils sautillent chacun à son rythme : on les remarque de loin.
          vu.lieu[1] = y + Math.abs(Math.sin(t * 3.2 + i * 1.9)) * 5
        }
      })
      instant.nuages += dt * 0.012
      instant.ballon = [centre[0] - taille * 0.85 + Math.sin(t * 0.07) * taille * 0.15, taille * 0.5 + Math.sin(t * 0.5) * taille * 0.02, centre[2] - taille * 0.75]
      // L'avion : son nez suit la tangente du cercle.
      const a = t * 0.16
      instant.avion = { lieu: [centre[0] + Math.cos(a) * taille * 1.25, taille * 0.62, centre[2] + Math.sin(a) * taille * 1.25], tour: -a - Math.PI / 2 }
    },
  }
  // Une première pose : sans animation (mouvements réduits), chacun est à sa place.
  vie.animer(0, 0)
  return vie
}

/** Ce qui se touche dans le paysage : le repère visé, et la taille du coin en millimètres. */
const PORTEES: Record<string, { coin: 'gare' | CoinVivant; rayon: number }> = {
  quai: { coin: 'gare', rayon: 75 },
  betes: { coin: 'ferme', rayon: 60 },
  animal: { coin: 'vache', rayon: 35 },
  moulin: { coin: 'moulin', rayon: 45 },
  etang: { coin: 'etang', rayon: 55 },
}
/** Une cible est au moins grande comme un doigt : son rayon, en pixels. */
const DOIGT = 32

/**
 * Ce qu'un appui au point (x, y) de l'image touche. `ecran` projette un repère : sa place en pixels, et le nombre de
 * pixels qu'y occupent `rayon` millimètres ; `null` quand il est derrière l'œil. `gare` : le train peut s'y arrêter.
 * `cachee` : une butte est devant ce repère, vu de l'œil : la toucher n'envoie pas le train à une gare qu'on ne voit pas.
 */
export function viser<P>(x: number, y: number, reperes: readonly { niveau: string; point: P }[], ecran: (point: P, rayon: number) => { x: number; y: number; rayon: number } | null, gare: boolean, cachee: (point: P) => boolean = () => false): 'gare' | CoinVivant | null {
  // La cible la mieux visée l'emporte : deux coins voisins ne se volent pas l'appui.
  let mieux: { coin: 'gare' | CoinVivant; part: number } | null = null
  for (const { niveau, point } of reperes) {
    const portee = PORTEES[niveau]
    if (!portee || (portee.coin === 'gare' && !gare)) continue
    const vu = ecran(point, portee.rayon)
    if (!vu || (portee.coin === 'gare' && cachee(point))) continue
    const part = Math.hypot(x - vu.x, y - vu.y) / Math.max(DOIGT, vu.rayon)
    if (part <= 1 && (!mieux || part < mieux.part)) mieux = { coin: portee.coin, part }
  }
  return mieux?.coin ?? null
}

/** La butte d'un tunnel : un demi-cylindre couché le long de sa droite, en millimètres. */
const BUTTE = { rayon: 88, demi: 56 }

/** Une butte est-elle entre l'œil et ce point ? Tout est en millimètres du plan, `z` vers le haut ; `cap` en degrés. */
export function derriereUneButte(oeil: { x: number; y: number; z: number }, point: { x: number; y: number; z: number }, buttes: readonly { x: number; y: number; cap: number }[]): boolean {
  return buttes.some((b) => {
    const cap = (b.cap * Math.PI) / 180
    const local = (p: { x: number; y: number }) => [(p.x - b.x) * Math.cos(cap) + (p.y - b.y) * Math.sin(cap), -(p.x - b.x) * Math.sin(cap) + (p.y - b.y) * Math.cos(cap)] as const
    const [[l0, t0], [l1, t1]] = [local(oeil), local(point)]
    // On marche de l'œil au point, un centimètre à la fois.
    const pas = Math.ceil(Math.hypot(point.x - oeil.x, point.y - oeil.y, point.z - oeil.z) / 10)
    for (let i = 0; i < pas; i++) {
      const u = i / pas
      if (Math.abs(l0 + (l1 - l0) * u) <= BUTTE.demi && Math.hypot(t0 + (t1 - t0) * u, oeil.z + (point.z - oeil.z) * u) <= BUTTE.rayon) return true
    }
    return false
  })
}

/** De combien les bêtes sautent quand on les touche, si 100 mm font `pixels` à l'écran : vu de loin, un saut ordinaire passe inaperçu sous le doigt, on le règle pour qu'il en fasse une vingtaine. */
export const sautVu = (pixels: number) => (20 / Math.max(1, pixels)) * 100
