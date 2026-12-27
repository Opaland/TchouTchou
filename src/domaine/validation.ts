import { compter, echantillonner, emprise, piliersRequis, tracer, type Catalogue, type Circuit, type Point } from './circuit'
import { placer, type Piece } from './piece'
import type { Inventaire } from './pieces'
import { ouPoserLesTunnels } from './decor'

export interface Tolerance {
  distance: number
  angle: number
}

export const TOLERANCE_DEFAUT: Tolerance = { distance: 8, angle: 3 }

export interface Espace {
  largeur: number
  profondeur: number
}

export interface OptionsValidation {
  tol: Tolerance
  largeur: number
  espace?: Espace
  /** Le plan de la pièce : le circuit doit y tenir sans toucher un mur ni un meuble. */
  piece?: Piece
}

export type CodeProbleme = 'vide' | 'ouvert' | 'manque' | 'croisement' | 'trop-grand' | 'piliers' | 'hauteur' | 'pilier-gene'

export interface Probleme {
  code: CodeProbleme
  detail: string
}

/** Écart de hauteur à partir duquel une voie passe sous une autre. */
const GARDE_HAUTEUR = 50

/**
 * Vrai si deux portions de voie non voisines se chevauchent. Les points sont
 * rangés dans une grille de la largeur d'une voie : chacun n'est comparé qu'à
 * ceux des cases d'à côté, ce qui garde le calcul court pour 300 rails.
 * `mesure`, si on la donne, compte les comparaisons de points : c'est ainsi que les
 * tests vérifient ce travail, sans chronomètre.
 */
export function seCroise(c: Circuit, cat: Catalogue, largeur: number, aPlat = false, mesure?: { comparaisons: number }): boolean {
  const pts = echantillonner(c, cat, largeur * 0.6)
  const n = c.elements.length
  const seuil = largeur * largeur
  const grille = new Map<number, Point[]>()
  const DECALAGE = 1 << 15
  for (const a of pts) {
    const cx = Math.floor(a.x / largeur)
    const cy = Math.floor(a.y / largeur)
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cy - 1; j <= cy + 1; j++) {
        for (const b of grille.get((i + DECALAGE) * 65536 + j + DECALAGE) ?? []) {
          if (mesure) mesure.comparaisons++
          const d = Math.abs(a.element - b.element)
          if (d <= 1 || d >= n - 1) continue
          const dx = a.x - b.x
          const dy = a.y - b.y
          if (dx * dx + dy * dy < seuil && (aPlat || Math.abs(a.z - b.z) < GARDE_HAUTEUR)) return true
        }
      }
    }
    const cle = (cx + DECALAGE) * 65536 + cy + DECALAGE
    const casier = grille.get(cle)
    if (casier) casier.push(a)
    else grille.set(cle, [a])
  }
  return false
}

/** Demi-largeur d'un pilier, plus un doigt de jeu. */
const DEMI_PILIER = 20

/** Le premier pilier du pont qui tomberait sur une voie passant en dessous ; `null` s'il n'y en a pas. */
export function pilierGene(c: Circuit, cat: Catalogue, largeur: number): { x: number; y: number } | null {
  const piliers = tracer(c, cat).poses.filter((p) => p.z > 1)
  if (piliers.length === 0) return null
  const pts = echantillonner(c, cat, largeur * 0.3)
  const seuil = (largeur / 2 + DEMI_PILIER) ** 2
  const gene = piliers.find((p) => pts.some((q) => q.z < p.z - GARDE_HAUTEUR && (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < seuil))
  return gene ? { x: gene.x, y: gene.y } : null
}

/** Vrai si un pilier du pont tomberait sur une voie qui passe en dessous. */
export function pilierSurVoie(c: Circuit, cat: Catalogue, largeur: number): boolean {
  return pilierGene(c, cat, largeur) !== null
}

function hauteursCorrectes(c: Circuit, cat: Catalogue): boolean {
  const { poses } = tracer(c, cat)
  const haut = cat.get('rampe')?.hauteur ?? 0
  return c.elements.every((e, i) => {
    const z = poses[i]?.z ?? 0
    const p = cat.get(e.piece)
    if (z < -1 || z > haut + 1) return false
    if (p?.genre === 'courbe') return z < 1
    if (p?.genre === 'rampe') return (e.sens ?? 1) === 1 ? z < 1 : Math.abs(z - haut) < 1
    return true
  })
}

export function manquantes(c: Circuit, cat: Catalogue, inv: Inventaire): Inventaire {
  const besoin = compter(c)
  const piliers = piliersRequis(c, cat)
  if (piliers > 0) besoin['pilier'] = piliers
  const manque: Inventaire = {}
  for (const [id, q] of Object.entries(besoin)) {
    const dispo = inv[id] ?? 0
    if (q > dispo) manque[id] = q - dispo
  }
  return manque
}

/**
 * Ce qu'il faut sortir de la caisse pour monter le circuit : ses rails, ses piliers, et
 * le tunnel quand la caisse en a un et qu'une droite peut le porter (le plan le montre alors).
 * `tunnels` : combien on en veut ; un seul tant qu'on n'en demande pas davantage.
 */
export function aSortir(c: Circuit, cat: Catalogue, inv: Inventaire, tunnels = 1): Inventaire {
  const besoin = compter(c)
  const piliers = piliersRequis(c, cat)
  if (piliers > 0) besoin['pilier'] = piliers
  const poses = Math.min(inv['tunnel'] ?? 0, tunnels)
  const abris = poses > 0 ? ouPoserLesTunnels(c, cat, poses).length : 0
  if (abris > 0) besoin['tunnel'] = abris
  return besoin
}

export function restantes(c: Circuit, cat: Catalogue, inv: Inventaire, tunnels = 1): Inventaire {
  const besoin = aSortir(c, cat, inv, tunnels)
  const reste: Inventaire = {}
  for (const [id, q] of Object.entries(inv)) {
    const r = q - (besoin[id] ?? 0)
    if (r > 0) reste[id] = r
  }
  return reste
}

export function valider(c: Circuit, cat: Catalogue, inv: Inventaire, opt: OptionsValidation): { ok: boolean; problemes: Probleme[] } {
  const problemes: Probleme[] = []
  if (c.elements.length === 0) {
    return { ok: false, problemes: [{ code: 'vide', detail: 'Le circuit ne contient aucune pièce.' }] }
  }
  const manque = manquantes(c, cat, inv)
  for (const [id, q] of Object.entries(manque)) {
    const nom = cat.get(id)?.nom ?? id
    problemes.push({ code: id === 'pilier' ? 'piliers' : 'manque', detail: `Il manque ${q} × ${nom}.` })
  }
  if (!hauteursCorrectes(c, cat)) {
    problemes.push({ code: 'hauteur', detail: 'Une pièce est posée à une hauteur impossible.' })
  }
  const { ecart } = tracer(c, cat)
  // Le jeu toléré est compris : 8 mm tout rond se referme, quel que soit le dernier chiffre du calcul.
  if (ecart.distance > opt.tol.distance + 1e-6 || ecart.angle > opt.tol.angle || ecart.hauteur > 1) {
    problemes.push({ code: 'ouvert', detail: `Le circuit ne se referme pas (il reste un trou de ${Math.round(ecart.distance / 10)} cm).` })
  }
  if (opt.espace) {
    const e = emprise(c, cat, opt.largeur)
    const { largeur: L, profondeur: P } = opt.espace
    const tient = (e.largeur <= L && e.profondeur <= P) || (e.largeur <= P && e.profondeur <= L)
    if (!tient) problemes.push({ code: 'trop-grand', detail: 'Le circuit dépasse la place disponible.' })
  }
  if (opt.piece && !placer(c, cat, opt.piece, opt.largeur)) {
    problemes.push({ code: 'trop-grand', detail: 'Le circuit ne tient pas dans la pièce.' })
  }
  if (seCroise(c, cat, opt.largeur)) {
    problemes.push({ code: 'croisement', detail: 'Deux voies se chevauchent sans pont.' })
  }
  if (pilierSurVoie(c, cat, opt.largeur)) {
    problemes.push({ code: 'pilier-gene', detail: 'Un pilier du pont tomberait sur la voie du dessous.' })
  }
  return { ok: problemes.length === 0, problemes }
}

/**
 * L'encombrement tel qu'il se lit dans la place saisie : si le circuit n'y
 * tient que tourné d'un quart de tour, on annonce ses mesures tournées.
 */
export function orienter(e: { largeur: number; profondeur: number }, espace: Espace | null | undefined): { largeur: number; profondeur: number } {
  const tel = { largeur: e.largeur, profondeur: e.profondeur }
  if (!espace) return tel
  const tient = e.largeur <= espace.largeur && e.profondeur <= espace.profondeur
  const tientTourne = e.profondeur <= espace.largeur && e.largeur <= espace.profondeur
  return !tient && tientTourne ? { largeur: e.profondeur, profondeur: e.largeur } : tel
}
