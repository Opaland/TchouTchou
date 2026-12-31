/**
 * Une partie : les trains roulent, les voyageurs montent et descendent, les wagons s'attellent, et l'on
 * gagne quand la mission est faite. Rien ne fait perdre : un choc coûte seulement une étoile.
 * Pur, sans interface ; `avancer` change la partie en place.
 */
import { conduire, vitesseCible, type Cran } from '../../domaine/conduite'
import { vitesseVersLeQuai, APPROCHE } from '../../domaine/gare'
import type { Catalogue } from '../../domaine/circuit'
import { aiguillages, construireReseau, type DefReseau, type Reseau } from './reseau'
import {
  ajuster, distanceJusqua, longueurDe, occupe, PLACES, poseDuTrain, poser, retourner, seHeurtent, seTouchent, surLeNoeud,
  type Aiguilles, type GenreVehicule, type Position,
} from './trains'

export type Forme = 'rond' | 'carre' | 'triangle' | 'etoile' | 'losange'

export interface DefGare {
  id: string
  nom: string
  seg: string
  s: number
  couleur: string
  forme: Forme
}

export interface DefTrain {
  id: string
  nom: string
  couleur: string
  seg: string
  /** Position du nez, depuis le début du segment. */
  s: number
  sens: 1 | -1
  vehicules: GenreVehicule[]
  /** La place de chaque véhicule, rapportée à `LONGUEURS`. */
  echelle?: number
  /** `auto` : il roule tout seul ; `wagon` : sans locomotive, à atteler. */
  pilote?: 'joueur' | 'auto' | 'wagon'
  /** Le cran d'un train qui roule seul. */
  cran?: Cran
}

export interface Voyageur {
  id: number
  de: string
  vers: string
}

export interface Niveau {
  id: string
  nom: string
  /** Une phrase pour l'enfant : quoi faire. */
  consigne: string
  reseau: DefReseau
  gares: DefGare[]
  trains: DefTrain[]
  voyageurs: Array<[de: string, vers: string]>
  /** Wagons à atteler avant que le niveau soit gagné. */
  aAtteler?: number
  /** Le temps, en secondes, qui vaut une étoile. */
  temps: number
  aiguilles?: Aiguilles
  /** L'aiguillage à toucher avant de partir, quand la consigne le demande. */
  dAbord?: string
}

export interface Rame extends Position {
  id: string
  nom: string
  couleur: string
  pilote: 'joueur' | 'auto' | 'wagon'
  cran: Cran
  vitesse: number
  aBord: Voyageur[]
  /** Secondes d'attente d'un train automatique après un choc. */
  attente: number
}

export type Evenement =
  | { genre: 'monte'; rame: string; gare: string; combien: number }
  | { genre: 'arrive'; rame: string; gare: string; combien: number }
  | { genre: 'boum'; rame: string }
  | { genre: 'attele'; rame: string }
  | { genre: 'butoir'; rame: string }
  | { genre: 'pousse'; aiguillage: string }
  | { genre: 'gagne' }

export interface Partie {
  niveau: Niveau
  reseau: Reseau
  aiguilles: Aiguilles
  rames: Rame[]
  quais: Voyageur[]
  livres: number
  boums: number
  atteles: number
  temps: number
  /**
   * Vrai dès le premier geste : basculer un aiguillage, avancer ou retourner son train. « Arrêt » sur un train
   * arrêté, regarder (caméra, temps qu'il fait), le son et le choix du train n'en sont pas. Avant, rien ne roule.
   */
  commencee: boolean
  /** Vrai dès qu'un train de l'enfant a roulé : le temps compté part avec lui, pas avec un aiguillage touché avant. */
  enRoute: boolean
  gagnee: boolean
  evenements: Evenement[]
  /** Les trains qui se touchent déjà : un choc ne compte qu'une fois. */
  contacts: Set<string>
}

/** En dessous, le train est arrêté. */
const IMMOBILE = 1
/** De combien le quai dépasse le train, de chaque côté, pour qu'on puisse monter. */
export const MARGE_QUAI = 70
const ATTENTE_APRES_CHOC = 2
/** Le pas avec lequel on regarde la voie devant : moins que la largeur d'un train. */
const PAS_DE_REGARD = 20

export function creerPartie(niveau: Niveau, cat: Catalogue): Partie {
  const reseau = construireReseau(niveau.reseau, cat)
  const aiguilles: Aiguilles = {}
  for (const a of aiguillages(reseau)) aiguilles[a.id] = niveau.aiguilles?.[a.id] ?? 0
  const rames: Rame[] = niveau.trains.map((t) => ({
    id: t.id,
    nom: t.nom,
    couleur: t.couleur,
    pilote: t.pilote ?? 'joueur',
    cran: t.pilote === 'auto' ? (t.cran ?? 1) : -1,
    vitesse: 0,
    aBord: [],
    attente: 0,
    ...poser(reseau, aiguilles, t.seg, t.s, t.sens, [...t.vehicules], t.echelle),
  }))
  const quais = niveau.voyageurs.map(([de, vers], id) => ({ id, de, vers }))
  return { niveau, reseau, aiguilles, rames, quais, livres: 0, boums: 0, atteles: 0, temps: 0, commencee: false, enRoute: false, gagnee: false, evenements: [], contacts: new Set() }
}

export const places = (r: Pick<Rame, 'vehicules'>) => r.vehicules.reduce((s, v) => s + PLACES[v], 0)

export function rame(p: Partie, id: string): Rame {
  const r = p.rames.find((x) => x.id === id)
  if (!r) throw new Error(`Train inconnu : ${id}`)
  return r
}

export function aiguillageBloque(p: Partie, id: string): boolean {
  const noeud = id.split(':')[0]!
  return p.rames.some((r) => surLeNoeud(p.reseau, r, noeud))
}

/**
 * Bascule l'aiguillage sur la voie suivante ; refusé tant qu'un train est dessus. Même refusé, l'appui est un
 * premier geste : un train qui attend l'enfant, posé sur l'aiguillage, n'en partirait jamais.
 */
export function basculer(p: Partie, id: string): boolean {
  const a = aiguillages(p.reseau).find((x) => x.id === id)
  if (!a) return false
  p.commencee = true
  if (aiguillageBloque(p, id)) return false
  p.aiguilles[id] = ((p.aiguilles[id] ?? 0) + 1) % a.voies.length
  return true
}

export function commander(p: Partie, id: string, cran: Cran): void {
  const r = rame(p, id)
  if (r.pilote !== 'joueur') return
  r.cran = cran
  if (cran > 0 || r.vitesse > 0) p.commencee = true
}

/** Change de sens : seulement à l'arrêt. */
export function inverser(p: Partie, id: string): boolean {
  const r = rame(p, id)
  if (r.vitesse > IMMOBILE) return false
  retourner(p.reseau, r)
  r.cran = -1
  r.vitesse = 0
  p.commencee = true
  return true
}

/** La gare devant laquelle le train est arrêté, ou sur laquelle il passe. */
export function gareSous(p: Partie, r: Rame): DefGare | null {
  return (
    p.niveau.gares.find((g) => {
      return occupe(p.reseau, r).some((i) => i.seg === g.seg && g.s >= i.de - MARGE_QUAI && g.s <= i.a + MARGE_QUAI)
    }) ?? null
  )
}

function vitesseAuQuai(p: Partie, r: Rame): number | null {
  const moitie = longueurDe(r) / 2
  let proche: number | null = null
  for (const g of p.niveau.gares) {
    const devant = distanceJusqua(p.reseau, p.aiguilles, r, g.seg, g.s, APPROCHE)
    // Le milieu du train se range au milieu du quai.
    if (devant !== null && devant + moitie > 3 && (proche === null || devant + moitie < proche)) proche = devant + moitie
  }
  if (proche === null) return null
  const vitesse = vitesseVersLeQuai(-proche, r.vitesse)
  return vitesse !== null && voieLibre(p, r, proche) ? vitesse : null
}

/** Un wagon ne s'attelle que sur sa propre voie ; entre deux trains, se frôler à l'aiguillage compte aussi. */
function touche(p: Partie, r: Position, autre: Rame): boolean {
  return autre.pilote === 'wagon' ? seTouchent(occupe(p.reseau, r), occupe(p.reseau, autre)) : seHeurtent(p.reseau, r, autre)
}

/**
 * Vrai si le train peut avancer jusqu'au quai, à `distance`, sans rencontrer personne. Un train qui roule tout seul
 * est regardé là où il sera ; les autres, là où ils sont.
 */
function voieLibre(p: Partie, r: Rame, distance: number): boolean {
  const autres = p.rames.filter((x) => x !== r)
  if (autres.length === 0) return true
  const roulent = autres.filter((x) => x.pilote === 'auto' && x.vitesse > 0)
  const poses = autres.filter((x) => !roulent.includes(x))
  let ailleurs = roulent.map((x): Rame => ({ ...x, chemin: [...x.chemin] }))
  const essai: Position = { chemin: [...r.chemin], tete: r.tete, vehicules: r.vehicules, echelle: r.echelle }
  const aiguilles = { ...p.aiguilles }
  for (let reste = distance; reste > 0; reste -= PAS_DE_REGARD) {
    const pas = Math.min(PAS_DE_REGARD, reste)
    // Au rythme où l'on viendra au quai : de plus en plus doucement.
    const temps = pas / (vitesseVersLeQuai(-reste, r.vitesse) ?? Math.max(r.vitesse, PAS_DE_REGARD))
    essai.tete += pas
    ajuster(p.reseau, aiguilles, essai)
    if (poses.some((autre) => touche(p, essai, autre))) return false
    for (const x of ailleurs) {
      x.tete += x.vitesse * temps
      ajuster(p.reseau, aiguilles, x)
    }
    const nez: Position = { ...essai, vehicules: ['locomotive'], echelle: 0.3 }
    if (ailleurs.some((x) => seHeurtent(p.reseau, nez, x))) return false
    // Celui qui rattrape par l'arrière : rester là n'y changerait rien, le quai vaut mieux.
    ailleurs = ailleurs.filter((x) => !touche(p, essai, x))
  }
  return true
}

function penteEtCourbure(p: Partie, r: Rame): { pente: number; courbure: number } {
  const milieu = longueurDe(r) / 2
  const a = poseDuTrain(p.reseau, r, milieu + 25)
  const b = poseDuTrain(p.reseau, r, Math.max(0, milieu - 25))
  let dcap = (b.cap - a.cap) % 360
  if (dcap > 180) dcap -= 360
  if (dcap < -180) dcap += 360
  return { pente: (b.z - a.z) / 50, courbure: (dcap * Math.PI) / 180 / 50 }
}

function rouler(p: Partie, r: Rame, dt: number): void {
  if (r.pilote === 'wagon') return
  if (r.attente > 0) {
    r.attente -= dt
    if (r.attente <= 0 && r.pilote === 'auto') {
      retourner(p.reseau, r)
      r.cran = p.niveau.trains.find((t) => t.id === r.id)?.cran ?? 1
    }
    return
  }
  const { pente, courbure } = penteEtCourbure(p, r)
  const auQuai = r.pilote === 'joueur' && r.cran < 0 && r.vitesse > 0 ? vitesseAuQuai(p, r) : null
  // Vers le quai, le train freine à la demande, et reprend un peu d'allure s'il était à peine parti.
  r.vitesse = auQuai !== null ? Math.min(auQuai, r.vitesse + 85 * dt) : r.pilote === 'auto' ? Math.min(vitesseCible('doucement', pente, courbure), r.vitesse + 85 * dt) : conduire(r.vitesse, r.cran, pente, courbure, dt)
  if (r.vitesse <= 0) return
  const avant = { chemin: [...r.chemin], tete: r.tete }
  const aiguillesAvant = { ...p.aiguilles }
  r.tete += r.vitesse * dt
  if (!ajuster(p.reseau, p.aiguilles, r)) {
    p.evenements.push({ genre: 'butoir', rame: r.id })
    r.vitesse = 0
    r.cran = -1
    if (r.pilote === 'auto') r.attente = ATTENTE_APRES_CHOC
  }
  for (const [cle, v] of Object.entries(p.aiguilles)) if (aiguillesAvant[cle] !== v) p.evenements.push({ genre: 'pousse', aiguillage: cle })
  for (const autre of p.rames) {
    if (autre === r) continue
    const cle = [r.id, autre.id].sort().join('+')
    if (!touche(p, r, autre)) {
      p.contacts.delete(cle)
      continue
    }
    if (autre.pilote === 'wagon') {
      atteler(p, r, autre)
      return
    }
    // Choc : on revient d'un pas, chacun s'arrête.
    r.chemin = avant.chemin
    r.tete = avant.tete
    Object.assign(p.aiguilles, aiguillesAvant)
    for (const x of [r, autre]) {
      x.vitesse = 0
      if (x.pilote === 'auto') x.attente = ATTENTE_APRES_CHOC
      else x.cran = -1
    }
    if (!p.contacts.has(cle)) {
      p.contacts.add(cle)
      p.boums++
      p.evenements.push({ genre: 'boum', rame: r.id })
    }
    return
  }
}

function atteler(p: Partie, r: Rame, wagon: Rame): void {
  const voies = new Set(wagon.chemin.map((t) => t.seg))
  r.vehicules = [...wagon.vehicules, ...r.vehicules]
  r.tete += longueurDe(wagon)
  p.rames.splice(p.rames.indexOf(wagon), 1)
  ajuster(p.reseau, p.aiguilles, r, voies)
  r.vitesse = 0
  r.cran = -1
  p.atteles++
  p.evenements.push({ genre: 'attele', rame: r.id })
}

function voyager(p: Partie, r: Rame): void {
  if (r.pilote !== 'joueur' || r.vitesse > IMMOBILE || r.cran > 0) return
  const gare = gareSous(p, r)
  if (!gare) return
  const descendent = r.aBord.filter((v) => v.vers === gare.id)
  if (descendent.length > 0) {
    r.aBord = r.aBord.filter((v) => v.vers !== gare.id)
    p.livres += descendent.length
    p.evenements.push({ genre: 'arrive', rame: r.id, gare: gare.id, combien: descendent.length })
  }
  const libres = places(r) - r.aBord.length
  const montent = p.quais.filter((v) => v.de === gare.id).slice(0, Math.max(0, libres))
  if (montent.length > 0) {
    p.quais = p.quais.filter((v) => !montent.includes(v))
    r.aBord.push(...montent)
    p.evenements.push({ genre: 'monte', rame: r.id, gare: gare.id, combien: montent.length })
  }
}

export function missionFaite(p: Partie): boolean {
  return p.livres >= p.niveau.voyageurs.length && p.atteles >= (p.niveau.aAtteler ?? 0)
}

/** Fait vivre la partie pendant `dt` secondes. Avant le premier geste, on monte à quai, mais rien ne roule. */
export function avancer(p: Partie, dt: number): void {
  if (p.gagnee) return
  // Par petits pas : un train rapide ne saute pas par-dessus un autre.
  const pas = Math.max(1, Math.ceil(dt / 0.02))
  for (let i = 0; i < pas && !p.gagnee; i++) {
    const h = dt / pas
    for (const r of [...p.rames]) {
      if (!p.rames.includes(r)) continue
      if (p.commencee) rouler(p, r, h)
      if (r.pilote === 'joueur' && r.vitesse > 0) p.enRoute = true
      voyager(p, r)
    }
    if (p.enRoute) p.temps += h
    if (missionFaite(p)) {
      p.gagnee = true
      // La partie se fige : aucun train ne reste « en route » derrière le « Bravo ».
      for (const r of p.rames) {
        r.vitesse = 0
        r.cran = -1
      }
      p.evenements.push({ genre: 'gagne' })
    }
  }
}

/** Ce qui a compté : les chocs, le temps mis (arrondi au-dessus : un rien de trop reste trop) et celui qu'il fallait. */
export function bilan(p: Partie) {
  const temps = Math.ceil(p.temps)
  const limite = p.niveau.temps
  return { boums: p.boums, temps, limite, sansChoc: p.boums === 0, aTemps: p.temps <= limite }
}

/** Le score en direct : ce que la partie vaudrait si la mission était faite maintenant. */
export function etoilesEnJeu(p: Partie): 1 | 2 | 3 {
  return (1 + (p.boums === 0 ? 1 : 0) + (p.temps <= p.niveau.temps ? 1 : 0)) as 1 | 2 | 3
}

/** Trois étoiles : la mission, sans « Boum ! », et dans le temps. */
export function etoiles(p: Partie): 0 | 1 | 2 | 3 {
  return p.gagnee ? etoilesEnJeu(p) : 0
}
