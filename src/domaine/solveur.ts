import { creerAlea, entier, melanger, type Alea } from './alea'
import { compter, emprise, piliersRequis, type Catalogue, type Circuit, type Element, type Emprise } from './circuit'
import { lettre } from './partage'
import { placer, type Piece } from './piece'
import type { Inventaire } from './pieces'
import { restantes, seCroise, valider, TOLERANCE_DEFAUT, type Espace, type Tolerance } from './validation'

export interface OptionsSolveur {
  graine: number
  /** Nombre de candidats essayés : borne le temps de calcul. */
  essais: number
  /** Nombre de propositions souhaitées. */
  nombre: number
  largeur: number
  tol?: Tolerance
  espace?: Espace
  /** Le plan de la pièce : seuls les circuits qui y tiennent, meubles évités, sont proposés. */
  piece?: Piece
}

export interface Proposition {
  circuit: Circuit
  etiquette: string
  pieces: number
  emprise: Emprise
  avecPont: boolean
  difficulte: 1 | 2 | 3
  restantes: Inventaire
}

const G: Element = { piece: 'courbe-grande', sens: 1 }
const D: Element = { piece: 'courbe-grande', sens: -1 }
const g: Element = { piece: 'courbe-petite', sens: 1 }
const d: Element = { piece: 'courbe-petite', sens: -1 }
const L: Element = { piece: 'droite-longue' }
const C: Element = { piece: 'droite-courte' }
const MONTE: Element = { piece: 'rampe', sens: 1 }
const DESCEND: Element = { piece: 'rampe', sens: -1 }

const MIROIR: Record<string, string> = { G: 'D', D: 'G', g: 'd', d: 'g', L: 'L', C: 'C', M: 'M', N: 'N' }
const RETOUR: Record<string, string> = { G: 'D', D: 'G', g: 'd', d: 'g', L: 'L', C: 'C', M: 'N', N: 'M' }

function plusPetiteRotation(s: string): string {
  let meilleur = s
  for (let i = 1; i < s.length; i++) {
    const r = s.slice(i) + s.slice(0, i)
    if (r < meilleur) meilleur = r
  }
  return meilleur
}

/**
 * Signature identique pour deux circuits qui ne diffèrent que par le point de
 * départ, le sens de parcours ou un retournement en miroir.
 */
export function signature(c: Circuit): string {
  const s = c.elements.map(lettre).join('')
  const miroir = [...s].map((x) => MIROIR[x] ?? x).join('')
  const retour = [...s].reverse().map((x) => RETOUR[x] ?? x).join('')
  const retourMiroir = [...retour].map((x) => MIROIR[x] ?? x).join('')
  return [s, miroir, retour, retourMiroir].map(plusPetiteRotation).sort()[0] ?? s
}

/** Décompose un nombre de pas de 22,5° en courbes disponibles. */
function courbes(pas: number, sens: 1 | -1, grandes: number, petites: number, alea: Alea): Element[] | null {
  const grande = sens === 1 ? G : D
  const petite = sens === 1 ? g : d
  const maxGrandes = Math.min(grandes, Math.floor(pas / 2))
  const minGrandes = Math.max(0, Math.ceil((pas - petites) / 2))
  if (minGrandes > maxGrandes) return null
  const n = entier(alea, minGrandes, maxGrandes)
  const reste = pas - 2 * n
  return [...Array<Element>(n).fill(grande), ...Array<Element>(reste).fill(petite)]
}

/**
 * Motif répété `k` fois dont la rotation nette vaut 360°/k : le circuit se
 * referme alors exactement, quelles que soient les longueurs des pièces.
 */
function candidatSymetrique(inv: Inventaire, alea: Alea): Element[] | null {
  const k = alea() < 0.3 ? 4 : 2
  const cible = 16 / k
  const grandes = Math.floor((inv['courbe-grande'] ?? 0) / k)
  const petites = Math.floor((inv['courbe-petite'] ?? 0) / k)
  const longues = Math.floor((inv['droite-longue'] ?? 0) / k)
  const courtes = Math.floor((inv['droite-courte'] ?? 0) / k)
  const contre = alea() < 0.45 ? 2 * entier(alea, 1, 2) : 0
  const aDroite = contre > 0 ? courbes(contre, -1, grandes, petites, alea) : []
  if (!aDroite) return null
  const gUtil = aDroite.filter((e) => e.piece === 'courbe-grande').length
  const pUtil = aDroite.length - gUtil
  const aGauche = courbes(cible + contre, 1, grandes - gUtil, petites - pUtil, alea)
  if (!aGauche) return null
  const droites = [
    ...Array<Element>(entier(alea, 0, Math.min(longues, 4))).fill(L),
    ...Array<Element>(entier(alea, 0, Math.min(courtes, 4))).fill(C),
  ]
  const motif = melanger(alea, [...aGauche, ...aDroite, ...droites])
  const tour: Element[] = []
  for (let i = 0; i < k; i++) tour.push(...motif)
  return tour
}

/** Assemble des droites pour approcher une longueur ; `null` si l'écart dépasse 6 mm. */
function droitesPour(longueur: number, cat: Catalogue, maxL: number, maxC: number): Element[] | null {
  const l = cat.get('droite-longue')?.longueur ?? 0
  const c = cat.get('droite-courte')?.longueur ?? 0
  let meilleur: { nl: number; nc: number; ecart: number } | null = null
  for (let nl = 0; nl <= maxL; nl++) {
    for (let nc = 0; nc <= maxC; nc++) {
      const ecart = Math.abs(nl * l + nc * c - longueur)
      if (ecart <= 6 && (!meilleur || ecart < meilleur.ecart)) meilleur = { nl, nc, ecart }
    }
  }
  if (!meilleur) return null
  return [...Array<Element>(meilleur.nl).fill(L), ...Array<Element>(meilleur.nc).fill(C)]
}

function quartDeTour(sens: 1 | -1, alea: Alea, inv: Inventaire): Element[] {
  const petites = inv['courbe-petite'] ?? 0
  if (petites >= 8 && alea() < 0.3) return sens === 1 ? [g, G, g] : [d, D, d]
  return sens === 1 ? [G, G] : [D, D]
}

/** Un huit : deux boucles reliées par deux droites qui se croisent, l'une sur un pont. */
function candidatHuit(inv: Inventaire, cat: Catalogue, alea: Alea): Element[] | null {
  if ((inv['rampe'] ?? 0) < 2) return null
  const rayon = cat.get('courbe-grande')?.rayon ?? 0
  const rampe = cat.get('rampe')?.longueur ?? 0
  const cotes = [0, cat.get('droite-courte')?.longueur ?? 0, cat.get('droite-longue')?.longueur ?? 0]
  const a = cotes[entier(alea, 0, cotes.length - 1)] ?? 0
  const traversee = 2 * rayon + 2 * a
  const dessous = droitesPour(traversee, cat, 6, 6)
  const dessus = droitesPour(traversee - 2 * rampe, cat, 6, 6)
  if (!dessous || !dessus) return null
  const cote: Element[] = a === 0 ? [] : droitesPour(a, cat, 1, 1) ?? []
  const boucle = (sens: 1 | -1): Element[] => [
    ...quartDeTour(sens, alea, inv), ...cote, ...quartDeTour(sens, alea, inv), ...cote, ...quartDeTour(sens, alea, inv),
  ]
  return [MONTE, ...melanger(alea, dessus), DESCEND, ...boucle(-1), ...melanger(alea, dessous), ...boucle(1)]
}

/** Remplace une suite de droites par un pont quand les rampes s'y prêtent. */
function ponter(elements: Element[], cat: Catalogue, alea: Alea): Element[] | null {
  const lRampe = cat.get('rampe')?.longueur ?? 0
  const n = elements.length
  const debuts: number[] = []
  for (let i = 0; i < n; i++) {
    const p = cat.get(elements[i]!.piece)
    if (p?.genre === 'droite' && Math.abs((p.longueur ?? 0) - lRampe) <= 4) debuts.push(i)
  }
  for (const i of melanger(alea, debuts)) {
    for (let fin = i + 1; fin < Math.min(n, i + 4); fin++) {
      const milieu = elements.slice(i + 1, fin)
      if (!milieu.every((e) => cat.get(e.piece)?.genre === 'droite')) break
      const p = cat.get(elements[fin]!.piece)
      if (p?.genre === 'droite' && Math.abs((p.longueur ?? 0) - lRampe) <= 4) {
        return [...elements.slice(0, i), MONTE, ...milieu, DESCEND, ...elements.slice(fin + 1)]
      }
    }
  }
  return null
}

function aUnPont(c: Circuit): boolean {
  return c.elements.some((e) => e.piece === 'rampe')
}

function changementsDeSens(c: Circuit): number {
  const sens = c.elements.filter((e) => e.piece.startsWith('courbe')).map((e) => e.sens ?? 1)
  let n = 0
  for (let i = 0; i < sens.length; i++) if (sens[i] !== sens[(i + 1) % sens.length]) n++
  return n
}

function difficulte(c: Circuit): 1 | 2 | 3 {
  const n = c.elements.length
  if (aUnPont(c) || n > 28) return 3
  if (n > 14 || changementsDeSens(c) > 0) return 2
  return 1
}

interface Note {
  circuit: Circuit
  pieces: number
  emprise: Emprise
  avecPont: boolean
  /** Vrai si une voie passe sous le pont. */
  enjambe: boolean
  virages: number
  surface: number
}

function choisir(notes: Note[], nombre: number): Array<{ note: Note; etiquette: string }> {
  const pris = new Set<Note>()
  const resultat: Array<{ note: Note; etiquette: string }> = []
  const prendre = (etiquette: string, candidats: Note[], score: (n: Note) => number) => {
    const libres = candidats.filter((n) => !pris.has(n))
    if (libres.length === 0 || resultat.length >= nombre) return
    // On écarte, s'il reste du choix, les circuits de même encombrement qu'un déjà retenu.
    const sosie = (n: Note) =>
      resultat.some(
        (r) =>
          Math.abs(r.note.emprise.largeur - n.emprise.largeur) + Math.abs(r.note.emprise.profondeur - n.emprise.profondeur) < 150 &&
          r.note.avecPont === n.avecPont,
      )
    const differents = libres.filter((n) => !sosie(n))
    const meilleur = (differents.length > 0 ? differents : libres).reduce((a, b) => (score(b) > score(a) ? b : a))
    pris.add(meilleur)
    resultat.push({ note: meilleur, etiquette })
  }
  const plats = notes.filter((n) => !n.avecPont)
  prendre('Le petit tour', plats.filter((n) => n.virages === 0), (n) => -n.pieces)
  prendre('Le grand voyage', notes, (n) => n.pieces)
  prendre('Le huit', notes.filter((n) => n.enjambe), (n) => -n.pieces)
  prendre('Le pont', notes.filter((n) => n.avecPont), (n) => n.pieces + (n.enjambe ? 100 : 0))
  prendre('Le serpent', plats.filter((n) => n.virages > 0), (n) => n.virages * 10 + n.pieces)
  prendre('Le compact', plats, (n) => n.pieces / Math.sqrt(n.surface))
  let rang = 1
  while (resultat.length < nombre) {
    const libres = notes.filter((n) => !pris.has(n))
    if (libres.length === 0) break
    // Le plus éloigné, en nombre de pièces, de ceux déjà retenus.
    const ecart = (n: Note) => Math.min(...resultat.map((r) => Math.abs(r.note.pieces - n.pieces)), 99)
    const suivant = libres.reduce((a, b) => (ecart(b) > ecart(a) ? b : a))
    pris.add(suivant)
    resultat.push({ note: suivant, etiquette: `La surprise n° ${rang++}` })
  }
  return resultat
}

export function proposer(inv: Inventaire, cat: Catalogue, opt: OptionsSolveur): Proposition[] {
  const alea = creerAlea(opt.graine)
  const tol = opt.tol ?? TOLERANCE_DEFAUT
  const vus = new Map<string, Note>()
  const options = { tol, largeur: opt.largeur, espace: opt.espace }
  const peutPonter = (inv['rampe'] ?? 0) >= 2

  const retenir = (elements: Element[] | null) => {
    if (!elements || elements.length < 4) return
    const circuit: Circuit = { id: '', nom: '', elements }
    const cle = signature(circuit)
    if (vus.has(cle)) return
    if (!valider(circuit, cat, inv, options).ok) return
    // Le placement coûte plus cher que le reste : on ne le tente que sur un circuit déjà valide.
    if (opt.piece && !placer(circuit, cat, opt.piece, opt.largeur)) return
    const e = emprise(circuit, cat, opt.largeur)
    vus.set(cle, {
      circuit: { ...circuit, id: cle },
      pieces: elements.length + piliersRequis(circuit, cat),
      emprise: e,
      avecPont: aUnPont(circuit),
      enjambe: aUnPont(circuit) && seCroise(circuit, cat, opt.largeur, true),
      virages: changementsDeSens(circuit),
      surface: Math.max(1, e.largeur * e.profondeur),
    })
  }

  for (let i = 0; i < opt.essais; i++) {
    if (peutPonter && i % 5 === 0) {
      retenir(candidatHuit(inv, cat, alea))
      continue
    }
    const tour = candidatSymetrique(inv, alea)
    retenir(tour)
    if (tour && peutPonter && i % 3 === 0) retenir(ponter(tour, cat, alea))
  }

  return choisir([...vus.values()], opt.nombre).map(({ note, etiquette }) => ({
    circuit: { ...note.circuit, nom: etiquette },
    etiquette,
    pieces: note.pieces,
    emprise: note.emprise,
    avecPont: note.avecPont,
    difficulte: difficulte(note.circuit),
    restantes: restantes(note.circuit, cat, inv),
  }))
}

/** Pourquoi `proposer` n'a rien rendu. */
export type Cause = 'caisse' | 'taille' | 'meubles'

/**
 * Quand rien ne tient, dit ce qu'il faut changer : la caisse (aucun circuit ne
 * se ferme, même sans limite), la taille de la pièce, ou les meubles.
 */
export function diagnostiquer(inv: Inventaire, cat: Catalogue, opt: OptionsSolveur): Cause {
  const essai = { ...opt, nombre: 1 }
  if (proposer(inv, cat, { ...essai, piece: undefined, espace: undefined }).length === 0) return 'caisse'
  if (!opt.piece || opt.piece.meubles.length === 0) return 'taille'
  return proposer(inv, cat, { ...essai, piece: { ...opt.piece, meubles: [] } }).length > 0 ? 'meubles' : 'taille'
}

export { compter }
