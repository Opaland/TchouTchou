import type { Circuit, Element } from './circuit'
import { decoder, encoder } from './partage'
import { catalogue, COTES_DEFAUT, dansLOrdre, type Inventaire } from './pieces'

/**
 * Le rangement, une fois le circuit monté et joué : les pièces à remettre dans la caisse, une ligne par sorte,
 * qu'on coche. Gardé sur l'appareil comme le guide de montage, sous les lettres du circuit. Il ne parle que de ce
 * qui est sorti : le compte de la caisse n'est ni lu pour être changé, ni changé.
 */
export interface Rangement {
  circuit: string
  /** Le circuit tel qu'on l'a monté après un échange de rails. */
  adapte?: string
  /** Les pièces que le guide n'a pas trouvées : elles ne sont pas sur le tapis. */
  manque?: Inventaire
  /** Les rangs, dans le circuit monté, des rails restés introuvables : sur le tapis, leur place est vide. */
  trous?: number[]
  /** Les sortes déjà remises dans la caisse. */
  faits: string[]
  /** « C'est fini » : tout est dans la caisse, et ce circuit n'est plus à ranger avant d'être remonté. */
  fini?: true
}

const CONNUES = new Set(catalogue(COTES_DEFAUT).map((p) => p.id))
const connue = (id: unknown): id is string => typeof id === 'string' && CONNUES.has(id)

/** Les pièces manquantes lisibles ; `undefined` s'il n'y en a pas. */
function manqueSain(v: unknown): Inventaire | undefined {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return undefined
  const sain = Object.entries(v).filter((x): x is [string, number] => connue(x[0]) && Number.isInteger(x[1]) && x[1] > 0)
  return sain.length > 0 ? Object.fromEntries(sain) : undefined
}

/** Remet d'aplomb un rangement lu sur l'appareil ; `null` s'il n'y a rien à reprendre. */
export function assainirRangement(v: unknown): Rangement | null {
  if (typeof v !== 'object' || v === null) return null
  const { circuit, adapte, manque: lu, trous: vides, faits, fini } = v as Record<string, unknown>
  if (typeof circuit !== 'string' || !decoder(circuit)) return null
  const manque = manqueSain(lu)
  const rails = decoder((typeof adapte === 'string' && decoder(adapte) ? adapte : circuit) as string)!.length
  const trous = Array.isArray(vides) ? [...new Set(vides.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < rails))] : []
  return {
    circuit,
    ...(typeof adapte === 'string' && adapte !== circuit && decoder(adapte) ? { adapte } : {}),
    ...(manque ? { manque } : {}),
    ...(trous.length > 0 ? { trous } : {}),
    faits: Array.isArray(faits) ? [...new Set(faits.filter(connue))] : [],
    ...(fini === true ? { fini } : {}),
  }
}

/** Le rangement d'un circuit qu'on vient de monter avec ces rails : rien n'est encore remis. */
export function commencerRangement(c: Circuit, elements: Element[] = c.elements, manque: Inventaire = {}, trous: number[] = []): Rangement | null {
  return assainirRangement({ circuit: encoder(c), adapte: encoder({ ...c, elements }), manque, trous, faits: [] })
}

/** Ce rangement, s'il est bien celui de ce circuit. */
export const rangementDe = (r: Rangement | null, c: Circuit): Rangement | null => (r?.circuit === encoder(c) ? r : null)

/** Il reste de quoi ranger : commencé ou non, mais pas fini. */
export const resteARanger = (r: Rangement | null, c: Circuit): boolean => {
  const sien = rangementDe(r, c)
  return sien !== null && !sien.fini
}

/** Le circuit tel qu'il est sur le tapis. */
export function circuitARanger(r: Rangement | null, c: Circuit): Circuit {
  const elements = r?.adapte ? decoder(r.adapte) : null
  return elements ? { ...c, elements } : c
}

/** Les pièces à remettre : celles qu'on a sorties, moins celles qu'on n'avait pas trouvées. Dans l'ordre de « Mes rails ». */
export function aRanger(sorties: Inventaire, manque: Inventaire = {}): Array<[id: string, quantite: number]> {
  return dansLOrdre(sorties).flatMap(([id, q]): Array<[string, number]> => {
    const n = q - (manque[id] ?? 0)
    return n > 0 ? [[id, n]] : []
  })
}

/** Coche une sorte, ou la décoche. */
export function basculerRange(r: Rangement, id: string): Rangement {
  return { ...r, faits: r.faits.includes(id) ? r.faits.filter((x) => x !== id) : [...r.faits, id] }
}

export const toutRange = (r: Rangement | null, liste: ReadonlyArray<readonly [string, number]>): boolean => liste.length > 0 && liste.every(([id]) => r?.faits.includes(id))
