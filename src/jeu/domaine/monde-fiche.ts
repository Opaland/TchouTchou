/**
 * Le circuit de la famille tel que sa fiche et « En relief » le montrent : pièces particulières, appuis du
 * pont, ce qu'elle a posé, le pays, les jouets, sa locomotive et ses wagons. Le jeu libre dessine cela.
 * Pur, sans interface. Millimètres et degrés.
 */
import { echantillonner, longueurTotale, type Catalogue, type Circuit } from '../../domaine/circuit'
import { creerParcours } from '../../domaine/conduite'
import { placerCoffret, type Jouet } from '../../domaine/coffret'
import { branches, placerDecor, type Decor } from '../../domaine/decor'
import { situerAvec, type DecorPose } from '../../domaine/decor-pose'
import { arretEnGare } from '../../domaine/gare'
import type { ModeleLoco } from '../../domaine/locomotives'
import { composerTrain, type GenreVehicule, type Materiel } from '../../domaine/materiel'
import { choisirClochettes, type Melodie } from '../../domaine/melodie'
import type { Inventaire } from '../../domaine/pieces'
import { appuisPoses, type Appui } from '../../domaine/validation'
import { longueurDe } from './trains'

export interface ChoixFamille {
  /** Le circuit sous lequel les décors sont gardés, quand des rails ont été échangés sur la fiche. */
  origine: Circuit
  decors: readonly DecorPose[]
  /** Ce qui tient le pont. */
  caisse: Inventaire
  /** Les tunnels du pays, comme « En relief ». */
  tunnels: number
  materiel: Materiel
  modele: ModeleLoco
  melodie: Melodie | null
}

export interface MondeFiche {
  appuis: Appui[]
  /** Les passages à niveau posés à la main. */
  routes: Array<{ x: number; y: number; z: number; cap: number }>
  /** Le pays, ce que la famille a posé en tête. */
  pays: Decor[]
  /** Ce qui, dans `pays`, porte le nom d'un décor : posé par la famille, ou annoncé par la fiche (gare, tunnel). */
  annonces: ReadonlySet<Decor>
  jouets: Jouet[]
  /** Le train, de la locomotive au dernier. */
  train: GenreVehicule[]
  /** La place que le jeu donne à chaque véhicule, rapportée à celle de ses propres trains. */
  echelle: number
  modele: ModeleLoco
  melodie: Melodie | null
  /** Où se tiennent ses clochettes, le long du circuit ; aucune sans mélodie. */
  clochettes: readonly number[]
  /** Où le train s'arrête, le long du circuit : la gare de la fiche, et en face celle où mènent ses voyageurs. */
  ville: number
  plage: number
  /** La gare de la fiche, si le train peut s'y arrêter. */
  premiereGare: Decor | null
  /** La seconde gare, propre au jeu ; `null` si aucune place n'est libre à côté de la voie. */
  secondeGare: Decor | null
}

/** Faute d'une place libre, la seconde gare a pu prendre celle d'un arbre ou d'un jouet : il s'efface. */
export function sousLaGare({ secondeGare: g }: Pick<MondeFiche, 'secondeGare'>, d: { x: number; y: number; rayon: number }): boolean {
  return g !== null && Math.hypot(d.x - g.x, d.y - g.y) < g.rayon + d.rayon
}

/** La place d'une gare au sol, comme pour celles qu'on pose. */
const RAYON_GARE = 62
const FLECHE = 12

/**
 * La seconde gare du jeu, à l'opposé de la première : au plus près de `vise`, le long de la voie, sur une place
 * que rien n'occupe. Ce que la famille a posé n'est jamais recouvert.
 */
function seconde(c: Circuit, cat: Catalogue, largeur: number, pris: ReadonlyArray<{ x: number; y: number; rayon: number }>, vise: number): { s: number; gare: Decor | null } {
  const voie = echantillonner(c, cat, 6)
  const n = c.elements.length
  const distances = voie.map(() => 0)
  for (let i = 1; i < voie.length; i++) distances[i] = distances[i - 1]! + Math.hypot(voie[i]!.x - voie[i - 1]!.x, voie[i]!.y - voie[i - 1]!.y, voie[i]!.z - voie[i - 1]!.z)
  const tour = distances.at(-1) ?? 0
  const ecart = (s: number) => Math.abs(((((s - vise) % tour) + tour * 1.5) % tour) - tour / 2)
  const ordre = voie.map((p, i) => ({ p, s: distances[i]! })).filter(({ s }) => ecart(s) <= tour / 4).sort((a, b) => ecart(a.s) - ecart(b.s))
  // La voie qui s'écarte d'un aiguillage est posée elle aussi.
  const posee = [...voie, ...branches(c, cat)]
  for (const { p, s } of ordre) {
    const type = cat.get(c.elements[p.element % n]!.piece)
    if (p.z > 1 || type?.habit) continue
    const recul = largeur / 2 + 6 + RAYON_GARE + (type?.genre === 'courbe' ? FLECHE : 0)
    const cap = (p.cap * Math.PI) / 180
    for (const cote of [1, -1]) {
      const x = p.x - Math.sin(cap) * cote * recul
      const y = p.y + Math.cos(cap) * cote * recul
      if (posee.some((q) => Math.hypot(q.x - x, q.y - y) < RAYON_GARE + largeur / 2)) continue
      if (pris.some((d) => Math.hypot(d.x - x, d.y - y) < RAYON_GARE + d.rayon)) continue
      return { s, gare: { genre: 'gare', x, y, cap: p.cap + (cote === 1 ? 180 : 0), rayon: RAYON_GARE, variante: 0 } }
    }
  }
  return { s: vise % (tour || 1), gare: null }
}

/**
 * Combien de bonshommes on dessine sur un véhicule. `sienne` : la rame qu'on conduit, en jeu libre ; sans
 * wagon (l'autorail de la fiche), elle montre ses passagers sur la locomotive.
 */
export function siegesDessines(genre: GenreVehicule | 'voiture', vehicules: number, sienne: boolean): number {
  if (genre !== 'locomotive') return 4
  return sienne && vehicules === 1 ? 2 : 0
}

/** Où s'assied le `j`-ième passager, le long du véhicule et de côté ; `gabarit` : la taille du véhicule, rapportée à la plus grande. */
export const placeAssise = (j: number, gabarit: number): [number, number] => [(j * 2.6 - 3.9) * gabarit, j % 2 ? 0.9 : -0.9]
/** Sur les toits du train de la fiche, des bonshommes à la taille du bois, qui ne se touchent pas ; dans les wagons ouverts du jeu, plus gros. */
export const tailleAssis = (gabarit: number, sienne: boolean): number => (sienne ? 0.95 : 1.45) * Math.max(0.75, gabarit)

/** La plus petite place par véhicule : en deçà, les wagons se chevaucheraient à l'écran. */
const SERRE = 0.6
/** La place du train qui roule seul, et un peu de jeu à chacun de ses bouts. */
const POUR_LE_GRIS = 290

/**
 * Le train de la fiche, entier. S'il ne tient pas à l'aise entre les deux gares, ses véhicules se serrent ;
 * un wagon n'est retiré que s'il n'a physiquement pas sa place sur la boucle.
 */
function trainDuJeu(voulu: GenreVehicule[], tour: number): { train: GenreVehicule[]; echelle: number } {
  const train = [...voulu]
  const place = (echelle: number) => longueurDe({ vehicules: train.map((v) => (v === 'locomotive' ? v : 'wagon')), echelle })
  const echelle = Math.max(SERRE, Math.min(1, (tour / 2 - 150) / place(1)))
  while (train.length > 2 && place(echelle) > tour - POUR_LE_GRIS) train.pop()
  return { train, echelle }
}

export function mondeFiche(c: Circuit, cat: Catalogue, largeur: number, f: ChoixFamille): MondeFiche {
  const aLaMain = situerAvec(f.decors, c, cat, largeur, f.origine)
  const poses = aLaMain.map((s) => s.decor)
  const appuis = appuisPoses(c, cat, f.caisse, largeur)
  const portent = appuis.filter((a) => a.par === 'tunnel').length
  const pays = placerDecor(c, cat, largeur, Math.max(0, f.tunnels - portent), poses)
  const annonces = new Set<Decor>([...poses.filter((d) => d.genre !== 'passage'), ...pays.filter((d) => d.genre === 'gare' || d.genre === 'tunnel')])
  const jouets = placerCoffret(c, cat, largeur, pays)
  const tour = longueurTotale(c, cat)
  const arret = arretEnGare(c, cat, pays)
  const ville = arret ?? tour * 0.25
  // D'abord à l'écart de tout ; faute de place, seulement de ce qui est annoncé.
  let autre = seconde(c, cat, largeur, [...pays, ...jouets], ville + tour / 2)
  if (!autre.gare) autre = seconde(c, cat, largeur, [...annonces], ville + tour / 2)
  return {
    appuis,
    routes: aLaMain.flatMap(({ decor }) => (decor.genre === 'passage' ? [{ x: decor.x, y: decor.y, z: 0, cap: decor.cap }] : [])),
    pays,
    annonces,
    jouets,
    ...trainDuJeu(composerTrain(f.materiel, f.modele, tour), tour),
    modele: f.modele,
    melodie: f.melodie,
    clochettes: f.melodie ? choisirClochettes(creerParcours(echantillonner(c, cat, 6)), ville, pays, tour).map((x) => x.place) : [],
    ville,
    plage: autre.s,
    premiereGare: arret === null ? null : (pays.find((d) => d.genre === 'gare') ?? null),
    secondeGare: autre.gare,
  }
}
