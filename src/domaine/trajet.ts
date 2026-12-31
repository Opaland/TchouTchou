import { avancerPartiel, echantillonner, longueurElement, longueurTotale, ORIGINE, tracer, type Catalogue, type Circuit } from './circuit'
import { creerParcours } from './conduite'
import { couches } from './relief'
import type { ModeleLoco } from './locomotives'
import { composerTrain, voiePortante, type GenreVehicule, type Materiel } from './materiel'

/** Le train qui roule sur ce circuit : le même sur le plan qu'en relief, compté et raccourci de la même façon. */
export function trainSurLaVoie(c: Circuit, cat: Catalogue, materiel: Materiel, modele: ModeleLoco): GenreVehicule[] {
  const { ecart } = tracer(c, cat)
  return composerTrain(materiel, modele, voiePortante(creerParcours(echantillonner(c, cat, 6)).total, longueurTotale(c, cat), Math.hypot(ecart.distance, ecart.hauteur)))
}

/** Où se trouve un véhicule sur le plan, vu de dessus. */
export interface PointDeTrajet {
  x: number
  y: number
  /** Degrés, sens trigonométrique, 0 = vers +x. */
  cap: number
  /** Indice de la pièce sur laquelle il roule. */
  element: number
  /** Vrai dès qu'il touche une rampe ou un pont : il passe alors par-dessus les voies, rampe comprise. */
  enLAir: boolean
  /** L'étage le plus haut qu'il touche, rampe comprise : 0 au sol. Les voies des étages au-dessus passent par-dessus lui. */
  etage: number
}

export interface Trajet {
  /** Longueur d'un tour, en millimètres. Nulle si rien ne se parcourt. */
  total: number
  /**
   * Le point à cette distance du départ ; au-delà d'un tour, ou en arrière, on reste sur la boucle.
   * `demiLongueur` : celle du véhicule, dont le nez touche la rampe avant son milieu.
   */
  a: (distance: number, demiLongueur?: number) => PointDeTrajet
}

/** Hauteur à partir de laquelle un véhicule est dessiné par-dessus les voies au sol. */
const DECOLLE = 10

/** Le chemin que suit le petit train dessiné sur le plan : l'axe de la voie, pièce après pièce. */
export function creerTrajet(c: Circuit, cat: Catalogue): Trajet {
  const { poses } = tracer(c, cat)
  const longueurs = c.elements.map((e) => longueurElement(e, cat))
  const debuts: number[] = []
  let total = 0
  for (const l of longueurs) {
    debuts.push(total)
    total += l
  }
  const surLaBoucle = (distance: number) => ((distance % total) + total) % total
  /** La dernière pièce dont le début est avant ce point. */
  const pieceA = (d: number): number => {
    let bas = 0
    let haut = debuts.length - 1
    while (bas < haut) {
      const milieu = (bas + haut + 1) >> 1
      if (debuts[milieu]! <= d) bas = milieu
      else haut = milieu - 1
    }
    return bas
  }
  // Une rampe compte pour l'étage qu'elle atteint.
  const etages = couches(c, cat).map((o) => Math.ceil(o / 2))
  const etageA = (distance: number) => etages[pieceA(surLaBoucle(distance))] ?? 0
  const enPente = (distance: number) => cat.get(c.elements[pieceA(surLaBoucle(distance))]!.piece)?.genre === 'rampe'
  const a = (distance: number, demiLongueur = 0): PointDeTrajet => {
    if (!(total > 0)) return { x: ORIGINE.x, y: ORIGINE.y, cap: ORIGINE.cap, element: 0, enLAir: false, etage: 0 }
    const d = surLaBoucle(distance)
    const element = pieceA(d)
    const l = longueurs[element]!
    const p = avancerPartiel(poses[element]!, c.elements[element]!, cat, l > 0 ? (d - debuts[element]!) / l : 0)
    const enLAir = p.z > DECOLLE || enPente(d - demiLongueur) || enPente(d) || enPente(d + demiLongueur)
    const etage = enLAir ? Math.max(1, etageA(d - demiLongueur), etageA(d), etageA(d + demiLongueur)) : 0
    return { x: p.x, y: p.y, cap: p.cap, element, enLAir, etage }
  }
  return { total, a }
}
