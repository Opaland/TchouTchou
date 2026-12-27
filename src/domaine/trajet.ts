import { avancerPartiel, longueurElement, ORIGINE, tracer, type Catalogue, type Circuit } from './circuit'

/** Où se trouve un véhicule sur le plan, vu de dessus. */
export interface PointDeTrajet {
  x: number
  y: number
  /** Degrés, sens trigonométrique, 0 = vers +x. */
  cap: number
  /** Indice de la pièce sur laquelle il roule. */
  element: number
  /** Vrai quand il est monté sur une rampe ou un pont : il passe alors par-dessus les voies au sol. */
  enLAir: boolean
}

export interface Trajet {
  /** Longueur d'un tour, en millimètres. Nulle si rien ne se parcourt. */
  total: number
  /** Le point à cette distance du départ ; au-delà d'un tour, ou en arrière, on reste sur la boucle. */
  a: (distance: number) => PointDeTrajet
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
  const a = (distance: number): PointDeTrajet => {
    if (!(total > 0)) return { x: ORIGINE.x, y: ORIGINE.y, cap: ORIGINE.cap, element: 0, enLAir: false }
    const d = ((distance % total) + total) % total
    // La dernière pièce dont le début est avant ce point.
    let bas = 0
    let haut = debuts.length - 1
    while (bas < haut) {
      const milieu = (bas + haut + 1) >> 1
      if (debuts[milieu]! <= d) bas = milieu
      else haut = milieu - 1
    }
    const l = longueurs[bas]!
    const p = avancerPartiel(poses[bas]!, c.elements[bas]!, cat, l > 0 ? (d - debuts[bas]!) / l : 0)
    return { x: p.x, y: p.y, cap: p.cap, element: bas, enLAir: p.z > DECOLLE }
  }
  return { total, a }
}
