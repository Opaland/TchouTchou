import type { Catalogue, Circuit } from '../domaine/circuit'
import { decoder, encoder } from '../domaine/partage'
import type { Inventaire } from '../domaine/pieces'
import { caisseAvecLeTapis, tientDansLaCaisse, type Geste, type Transformation } from '../domaine/transforme'

/**
 * La transformation en route : le tapis est à moitié défait, quitter ou recharger la page ne doit pas la faire
 * recommencer (issue 1080). Une seule, gardée sur l'appareil, pour le circuit tel qu'il était monté.
 */
export const CLE_TRANSFORME = 'tchoutchou-transforme-v1'

const depart = (monte: Circuit, trous: readonly number[]) => `${encoder(monte)} ${trous.join(',')}`

export function garderTransformation(monte: Circuit, trous: readonly number[], transformation: Transformation, geste: number): void {
  try {
    window.localStorage.setItem(CLE_TRANSFORME, JSON.stringify({ de: depart(monte, trous), geste, transformation }))
  } catch {
    // Stockage refusé ou plein : la transformation se suit tant que l'écran reste ouvert.
  }
}

export function oublierTransformation(): void {
  try {
    window.localStorage.removeItem(CLE_TRANSFORME)
  } catch {
    // Stockage refusé : rien n'y a été écrit.
  }
}

/** La caisse d'aujourd'hui, comme la recherche la voit. */
export interface CaisseDAujourdhui {
  cat: Catalogue
  inventaire: Inventaire
  appuis: Inventaire
}

const rang = (n: number) => (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n

/** Chaque geste lu désigne un rail ou un appui qui existe. */
function gesteSain(v: unknown, monte: Circuit, neuf: Circuit): boolean {
  if (typeof v !== 'object' || v === null) return false
  const { genre, piece, rang: r, appui } = v as Partial<Geste>
  if (genre !== 'enlever' && genre !== 'poser') return false
  const circuit = genre === 'enlever' ? monte : neuf
  if (!rang(circuit.elements.length)(r)) return false
  if (appui === undefined) return piece === circuit.elements[r!]!.piece
  return (piece === 'pilier' || piece === 'tunnel') && appui !== null && Number.isFinite(appui.x + appui.y) && Number.isInteger(appui.etages) && appui.etages >= 1
}

/** Où l'on en était avec ce circuit ; `null` s'il n'y a rien, ou si ce qui est écrit ne se lit pas. */
export function transformationGardee(monte: Circuit, trous: readonly number[], caisse?: CaisseDAujourdhui): { transformation: Transformation; geste: number } | null {
  try {
    const lu = JSON.parse(window.localStorage.getItem(CLE_TRANSFORME) ?? 'null') as { de?: unknown; geste?: unknown; transformation?: Transformation } | null
    if (!lu || lu.de !== depart(monte, trous) || !lu.transformation) return null
    const { circuit, origine, gardes, restes, enlever, poser, pas } = lu.transformation
    const geste = lu.geste as number
    const listes = [gardes, restes, enlever, poser, pas].every(Array.isArray)
    if (!listes || !decoder(encoder(circuit)) || !Number.isFinite(origine.x + origine.y + origine.cap)) return null
    if (!Number.isInteger(geste) || geste < 0 || geste > pas.length) return null
    const n = circuit.elements.length
    const m = monte.elements.length
    if (!gardes.every(rang(m)) || !enlever.every(rang(m)) || !restes.every(rang(n)) || !poser.every(rang(n)) || !pas.every((g) => gesteSain(g, monte, circuit))) return null
    // Des rails ont quitté « Mes rails » depuis : le circuit d'alors ne se fait plus.
    if (caisse && !tientDansLaCaisse(circuit.elements, caisseAvecLeTapis(monte, caisse.inventaire, caisse.cat, caisse.appuis, trous))) {
      oublierTransformation()
      return null
    }
    return { transformation: lu.transformation, geste }
  } catch {
    return null
  }
}
