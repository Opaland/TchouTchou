import { decoder, type Proposition } from '../domaine/solveur'

/**
 * Le lot d'idées affiché, gardé sur l'appareil : rouvrir l'application le
 * remontre tel quel, tout de suite, au lieu d'en calculer un autre et de
 * compter le précédent comme « déjà vu ». De chaque circuit on garde le nom,
 * la signature, et la suite de ses pièces en une lettre chacune, dans l'ordre
 * où il a été dessiné : la signature seule le rendrait tourné ou en miroir.
 */
export type LotGarde = Array<Omit<Proposition, 'circuit'> & { circuit: { id: string; nom: string; suite: string } }>

const LETTRES: Record<string, string> = {
  'courbe-grande:1': 'G',
  'courbe-grande:-1': 'D',
  'courbe-petite:1': 'g',
  'courbe-petite:-1': 'd',
  'droite-longue:1': 'L',
  'droite-courte:1': 'C',
  'rampe:1': 'M',
  'rampe:-1': 'N',
}
const SUITE = /^[GDgdLCMN]{1,400}$/

const LOT_MAX = 12

export function compacter(lot: Proposition[] | null): LotGarde | null {
  if (!lot) return null
  const garde: LotGarde = []
  for (const p of lot) {
    const suite = p.circuit.elements.map((e) => LETTRES[`${e.piece}:${e.sens ?? 1}`] ?? '?').join('')
    // Une pièce que cette écriture ne connaît pas : on ne garde rien, le lot sera recalculé.
    if (!SUITE.test(suite)) return null
    garde.push({ ...p, circuit: { id: p.circuit.id, nom: p.circuit.nom, suite } })
  }
  return garde
}

const nombre = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0
const objet = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

/** Relit un lot gardé. Au moindre doute, `null` : les idées seront simplement recalculées. */
export function relire(brut: unknown): Proposition[] | null {
  if (!Array.isArray(brut) || brut.length === 0 || brut.length > LOT_MAX) return null
  const lot: Proposition[] = []
  for (const p of brut as unknown[]) {
    if (!objet(p) || !objet(p.circuit) || !objet(p.emprise) || !objet(p.restantes)) return null
    const { id, nom, suite } = p.circuit
    if (typeof id !== 'string' || !SUITE.test(id) || typeof suite !== 'string' || !SUITE.test(suite) || suite.length !== id.length) return null
    if (typeof nom !== 'string' || nom.length > 80) return null
    if (typeof p.etiquette !== 'string' || p.etiquette.length > 80 || typeof p.famille !== 'string' || p.famille.length > 40) return null
    if (!nombre(p.rails) || !nombre(p.pieces) || (p.difficulte !== 1 && p.difficulte !== 2 && p.difficulte !== 3)) return null
    const e = p.emprise
    if (![e.minX, e.minY, e.maxX, e.maxY].every((v) => typeof v === 'number' && Number.isFinite(v)) || !nombre(e.largeur) || !nombre(e.profondeur)) return null
    if (!Object.values(p.restantes).every(nombre)) return null
    lot.push({
      circuit: { ...decoder(suite, nom), id },
      etiquette: p.etiquette,
      famille: p.famille,
      rails: p.rails,
      pieces: p.pieces,
      emprise: { minX: e.minX as number, minY: e.minY as number, maxX: e.maxX as number, maxY: e.maxY as number, largeur: e.largeur, profondeur: e.profondeur },
      avecPont: p.avecPont === true,
      difficulte: p.difficulte,
      restantes: p.restantes as Record<string, number>,
      ...(p.dejaVue === true ? { dejaVue: true } : {}),
    })
  }
  return lot
}
