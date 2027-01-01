import { avancerPartiel, dejaPoses, echantillonner, enBiais, longueurElement, tracer, type Catalogue, type Circuit } from './circuit'

/** Un portique à poser sur le vrai circuit (issue 53) : son numéro, son rail, et le milieu de ce rail en millimètres. */
export interface Portique {
  n: number
  element: number
  x: number
  y: number
  z: number
  cap: number
}

const COMBIEN = 4

/**
 * Quatre places, numérotées dans le sens du train, à peu près à un quart de tour les unes des autres. Seulement au
 * milieu d'une droite ou d'une courbe posée au sol, sans rien au-dessus : une arche en papier ne tient ni sur une
 * rampe, ni sous le pont, ni à cheval sur deux voies. Aucune si le circuit n'a pas quatre rails qui conviennent.
 */
export function portiques(c: Circuit, cat: Catalogue, largeur: number): Portique[] {
  const { poses } = tracer(c, cat)
  const deja = dejaPoses(c.elements)
  const hauts = echantillonner(c, cat, largeur / 2).filter((p) => p.z > 0.5)
  let parcouru = 0
  const places: Array<Omit<Portique, 'n'> & { la: number }> = []
  c.elements.forEach((e, element) => {
    const longueur = longueurElement(e, cat)
    const la = parcouru + longueur / 2
    parcouru += longueur
    const p = cat.get(e.piece)
    // `habit` : aiguillage, pont, passage à niveau, plaque… le dessus du rail n'est pas libre.
    if (!p || (p.genre !== 'droite' && p.genre !== 'courbe') || p.habit || enBiais(e) || deja.has(element)) return
    const { x, y, z, cap } = avancerPartiel(poses[element]!, e, cat, 0.5)
    if (Math.abs(z) > 0.5 || hauts.some((h) => Math.hypot(h.x - x, h.y - y) < largeur * 1.5)) return
    places.push({ element, x, y, z: 0, cap, la })
  })
  if (places.length < COMBIEN) return []
  const ecart = (a: number, b: number) => Math.min(Math.abs(a - b), parcouru - Math.abs(a - b))
  const choisies = [places[0]!]
  for (let k = 1; k < COMBIEN; k++) {
    const but = (places[0]!.la + (parcouru * k) / COMBIEN) % parcouru
    const libres = places.filter((p) => !choisies.includes(p))
    choisies.push(libres.reduce((m, p) => (ecart(p.la, but) < ecart(m.la, but) ? p : m)))
  }
  return choisies.sort((a, b) => a.la - b.la).map(({ element, x, y, z, cap }, i) => ({ n: i + 1, element, x, y, z, cap }))
}

/** Le jeu de chaque côté du rail, et au-dessus de ce qui passe sous le pont. En millimètres. */
const JEU = 8
const PIED = 20
const PIED_MINI = 12
/** La hauteur d'une feuille américaine (l'A4 est plus haute), marges de 8 mm et un peu de jeu retirés. */
const BANDE_MAXI = 279 - 16 - 6

/**
 * La bande à plier d'une arche : un pied, un montant, le dessus, l'autre montant, l'autre pied. `plis` : où plier,
 * depuis le bout. Les montants montent plus haut que le tablier du pont : le train y passe déjà. En millimètres.
 * La bande tient sur une feuille : les pieds raccourcissent s'il le faut, et au-delà il n'y a pas d'arche (`null`).
 */
export function patronArche(largeur: number, hauteurPont: number) {
  const ouverture = largeur + 2 * JEU
  const hauteur = hauteurPont + 2 * JEU
  const pied = Math.min(PIED, Math.floor((BANDE_MAXI - 2 * hauteur - ouverture) / 2))
  if (pied < PIED_MINI) return null
  const longueur = 2 * pied + 2 * hauteur + ouverture
  return { ouverture, hauteur, pied, bande: 35, longueur, plis: [pied, pied + hauteur, pied + hauteur + ouverture, pied + 2 * hauteur + ouverture] }
}
