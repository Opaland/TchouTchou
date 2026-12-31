/**
 * Un circuit morceau par morceau, dans l'ordre où on le peint, en millimètres sur la feuille : la source des images
 * « à colorier » et « en bois » (lot 143). Les couleurs viennent après ; ici, il n'y a que des contours.
 */
import { dejaPoses, milieu, tracer, type Catalogue, type Circuit } from './circuit'
import { boiteDe, deplacer, figure, passage, raccord, toitTunnel, vueDessus, type Boite, type Etages, type Forme } from './contours'
import type { Decor } from './decor'
import type { Habit } from './pieces'
import { couches, niveaux, TRAITS, type Niveau } from './relief'
import type { Appui } from './validation'

export interface Morceau extends Etages {
  quoi: 'voie' | 'passage' | 'tunnel' | 'gare' | 'arbre' | 'animal'
  niveau: Niveau
  /** Le rang du rail, pour la voie. */
  rang?: number
  habit?: Habit
}

/** Ce qui est posé sur le plan, tel que la fiche le montre. */
export interface Poses {
  /** Les tunnels qui portent le pont. */
  portent: readonly Pick<Appui, 'x' | 'y' | 'axe'>[]
  /** Les tunnels posés par-dessus une droite. */
  abris: readonly Pick<Decor, 'x' | 'y' | 'cap'>[]
  passages: readonly (Pick<Decor, 'x' | 'y' | 'cap'> & { rang: number })[]
  figures: readonly { genre: 'gare' | 'arbre' | 'animal'; x: number; y: number; tour: number }[]
}
export const RIEN: Poses = { portent: [], abris: [], passages: [], figures: [] }

/** La taille d'une gare ou d'un arbre : un dixième du dessin, pour qu'on ait de quoi colorier. */
const PART_FIGURE = 0.1
const FIGURE_MIN = 80

const RANG_NIVEAU: Record<Niveau, number> = { sol: 0, pente: 1, haut: 2, haut2: 3, haut3: 4 }

/** `sens` : de combien le plan est tourné, comme dans la pièce de la maison. */
export function morceaux(c: Circuit, cat: Catalogue, largeur: number, poses: Poses = RIEN, sens = 0): Morceau[] {
  const departs = tracer(c, cat).poses
  const niv = niveaux(c, cat)
  const rangee = couches(c, cat)
  const deja = dejaPoses(c.elements)
  const rayon = cat.get('courbe-grande')?.rayon
  const placer = (f: readonly Forme[], m: { x: number; y: number; cap: number }) => deplacer(deplacer(f, m.x, -m.y, -m.cap), 0, 0, sens)
  const etages = (e: Etages, m: { x: number; y: number; cap: number }): Etages => ({ dessous: placer(e.dessous, m), rail: placer(e.rail, m), dessus: placer(e.dessus, m) })

  const voie: Morceau[] = []
  const boutons: Morceau[] = []
  c.elements.forEach((el, rang) => {
    const p = cat.get(el.piece)
    const depart = departs[rang]
    if (!p || !depart) return
    // Le bouton de la pièce d'avant, dans le creux de celle-ci. Celui d'une mini-droite à deux boutons va dans l'autre sens.
    const bouton = placer([{ ...raccord(0, 0, 0, el.piece !== 'droite-54-tenons'), menu: true }], depart)
    if (deja.has(rang)) {
      boutons.push({ quoi: 'voie', niveau: niv[rang]!, rang, dessous: [], rail: bouton, dessus: [] })
      return
    }
    const m = milieu(depart, el, cat)
    const e = vueDessus(p, largeur, el.sens ?? 1, m.cap - sens, rayon)
    const l = p.longueur ?? 0
    // Une droite se place par son milieu : un Y pris en biais n'est pas dans l'axe du train.
    const recule = (f: readonly Forme[]) => deplacer(f, -l / 2, 0)
    const pose = p.genre === 'courbe' ? etages(e, depart) : etages({ dessous: recule(e.dessous), rail: recule(e.rail), dessus: recule(e.dessus) }, m)
    const lePassage = passage(cat.get('passage-a-niveau')?.longueur ?? 100, largeur)
    const siens = poses.passages.filter((x) => x.rang === rang)
    for (const x of siens) voie.push({ quoi: 'passage', niveau: niv[rang]!, dessous: placer(lePassage.dessous, x), rail: [], dessus: [] })
    voie.push({ quoi: 'voie', niveau: niv[rang]!, rang, ...(p.habit ? { habit: p.habit } : {}), dessous: pose.dessous, rail: [...pose.rail, ...bouton], dessus: pose.dessus })
    for (const x of siens) voie.push({ quoi: 'passage', niveau: niv[rang]!, dessous: [], rail: [], dessus: placer(lePassage.dessus, x) })
  })

  const tunnel = (m: { x: number; y: number; cap: number }): Morceau => ({ quoi: 'tunnel', niveau: 'sol', dessous: [], rail: [], dessus: placer(toitTunnel(cat.get('tunnel')?.longueur ?? 100, largeur), m) })
  const du = (n: Niveau) => voie.filter((v) => v.niveau === n)
  const b = boiteDe(voie.flatMap((v) => v.rail))
  const taille = Math.max(FIGURE_MIN, PART_FIGURE * Math.max(b.maxX - b.minX, b.maxY - b.minY, 0)) / 100
  const figures = poses.figures.map((f): Morceau => {
    const debout = deplacer(figure(f.genre), 0, 0, f.tour * -45).map((x) => ({ ...x, points: x.points.map(([px, py]) => [px * taille, py * taille] as const) }))
    // La figure reste debout sur la feuille, même quand le plan est tourné.
    const ici = deplacer([{ points: [[f.x, -f.y]] }], 0, 0, sens)[0]!.points[0]!
    return { quoi: f.genre, niveau: 'sol', dessous: [], rail: [], dessus: deplacer(debout, ici[0], ici[1]) }
  })
  return [
    ...figures,
    ...du('sol'),
    ...boutons.sort((x, y) => RANG_NIVEAU[x.niveau] - RANG_NIVEAU[y.niveau]),
    ...poses.portent.map((a) => tunnel({ ...a, cap: a.axe })),
    // En hauteur, du plus bas au plus haut : un étage passe par-dessus celui d'en dessous.
    ...voie.filter((v) => v.niveau !== 'sol').sort((x, y) => rangee[x.rang!]! - rangee[y.rang!]!),
    ...poses.abris.map(tunnel),
  ]
}

/** Le trait pointillé qui dit « tout en haut du pont » : sa largeur, en part de la voie, et ses tirets en millimètres. Le même sur tous les plans. */
export const PART_FIL = 0.16
export const POINTILLE = '26 16'
/** Ce trait, au milieu d'un rail du haut, entre ses deux rainures ; rien pour les autres morceaux. */
export function filDuHaut(m: Morceau): Forme[] {
  const places = TRAITS[m.niveau]
  if (!places || m.rang === undefined) return []
  const [g, d] = m.rail.filter((f) => f.rainure)
  if (!g || !d) return []
  // Un trait par étage, répartis entre les deux rainures.
  return places.map((place) => {
    const t = 0.5 + place
    return { points: g.points.map(([x, y], i) => [x + (d.points[i]![0] - x) * t, y + (d.points[i]![1] - y) * t] as const), ouvert: true, fin: true }
  })
}

export const formesDe = (m: Morceau): Forme[] => [...m.dessous, ...m.rail, ...m.dessus]

/** Le cadre de l'image, avec un peu de blanc autour, et l'épaisseur du trait qui s'y verra une fois imprimée sur une feuille. */
export function cadreImage(tous: readonly Morceau[]): { boite: Boite; largeur: number; hauteur: number; trait: number } {
  const b = boiteDe(tous.flatMap(formesDe))
  if (!Number.isFinite(b.minX)) return { boite: { minX: 0, minY: 0, maxX: 100, maxY: 100 }, largeur: 100, hauteur: 100, trait: 2 }
  const marge = 20
  const boite = { minX: b.minX - marge, minY: b.minY - marge, maxX: b.maxX + marge, maxY: b.maxY + marge }
  const largeur = boite.maxX - boite.minX
  const hauteur = boite.maxY - boite.minY
  return { boite, largeur, hauteur, trait: Math.max(2, Math.max(largeur, hauteur) / 500) }
}

/** Au-delà, les rainures et les boutons ne seraient que des taches sur la feuille : on les laisse, il reste un rail à remplir. */
export const TRAIT_SANS_RAINURE = 3.8
