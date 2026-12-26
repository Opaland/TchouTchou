import { compter, echantillonner, emprise, piliersRequis, tracer, type Catalogue, type Circuit } from './circuit'
import { placer, type Piece } from './piece'
import type { Inventaire } from './pieces'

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

export function seCroise(c: Circuit, cat: Catalogue, largeur: number, aPlat = false): boolean {
  const pts = echantillonner(c, cat, largeur * 0.6)
  const n = c.elements.length
  const seuil = largeur * largeur
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!
    for (let j = i + 1; j < pts.length; j++) {
      const b = pts[j]!
      const d = Math.abs(a.element - b.element)
      if (d <= 1 || d >= n - 1) continue
      const dx = a.x - b.x
      const dy = a.y - b.y
      if (dx * dx + dy * dy < seuil && (aPlat || Math.abs(a.z - b.z) < GARDE_HAUTEUR)) return true
    }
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

export function restantes(c: Circuit, cat: Catalogue, inv: Inventaire): Inventaire {
  const besoin = compter(c)
  besoin['pilier'] = piliersRequis(c, cat)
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
  if (ecart.distance > opt.tol.distance || ecart.angle > opt.tol.angle || ecart.hauteur > 1) {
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
