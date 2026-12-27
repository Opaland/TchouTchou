import { PALETTE } from './atelier'
import { emprise, type Catalogue, type Circuit } from './circuit'
import { totalVoie, type Inventaire } from './pieces'
import { proposer, type OptionsSolveur } from './solveur'
import { seCroise } from './validation'

/**
 * Un défi : une règle à respecter en inventant son circuit dans l'atelier. Il n'est proposé que si
 * l'on a trouvé un circuit qui le réussit avec les rails de la caisse.
 */
export interface Defi {
  /** La règle et son nombre, `rails-20` : c'est elle qu'on garde quand le défi est réussi. */
  cle: string
  titre: string
  /** Un circuit qui le réussit : la preuve qu'il est possible, et la solution à montrer si on la demande. */
  solution: Circuit
}

const CLE = /^(virages|deux-cotes|pont|dessous|tous|rails-\d{1,2}|long-\d{2,3})$/
export const estDefi = (v: unknown): v is string => typeof v === 'string' && CLE.test(v)

const nombre = (cle: string) => Number(cle.split('-').at(-1))

/** La règle en une phrase courte, à lire seul à six ans. */
export function titreDefi(cle: string): string {
  if (cle === 'virages') return 'Que des virages'
  if (cle === 'deux-cotes') return 'Tourne des deux côtés'
  if (cle === 'pont') return 'Fais un pont'
  if (cle === 'dessous') return 'Passe sous ton pont'
  if (cle === 'tous') return 'Prends tous tes rails'
  if (cle.startsWith('long-')) return `Au moins ${(nombre(cle) / 100).toLocaleString('fr-FR')} m de long`
  return `Au moins ${nombre(cle)} rails`
}

/** Vide si la boucle fermée réussit le défi ; sinon ce qui lui manque, en quelques mots. */
export function manqueAuDefi(cle: string, c: Circuit, cat: Catalogue, caisse: Inventaire, largeur: number): string {
  const n = c.elements.length
  const courbes = c.elements.filter((e) => e.piece.startsWith('courbe'))
  const pont = c.elements.some((e) => e.piece === 'rampe')
  if (cle === 'virages') return courbes.length === n ? '' : 'Il y a des droites.'
  if (cle === 'deux-cotes') return new Set(courbes.map((e) => e.sens ?? 1)).size === 2 ? '' : 'Il tourne d’un seul côté.'
  if (cle === 'pont') return pont ? '' : 'Il n’y a pas de pont.'
  if (cle === 'dessous') return pont && seCroise(c, cat, largeur, true) ? '' : pont ? 'Rien ne passe sous le pont.' : 'Il n’y a pas de pont.'
  if (cle === 'tous') {
    const reste = totalVoie(caisseDesDefis(caisse), cat) - n
    return reste <= 0 ? '' : `Il reste ${reste} ${reste > 1 ? 'rails' : 'rail'}.`
  }
  if (cle.startsWith('long-')) {
    const e = emprise(c, cat, largeur)
    const cm = Math.round(Math.max(e.largeur, e.profondeur) / 10)
    return cm >= nombre(cle) ? '' : `Il fait ${cm} cm de long.`
  }
  return n >= nombre(cle) ? '' : `Il y a ${n} rails, il en faut ${nombre(cle)}.`
}

/** Au-delà, ce n'est plus un défi mais une soirée. */
const BEAUCOUP_MAX = 40
const LONG_MAX = 300

/** Ce que l'atelier sait poser, et ce qui porte ses ponts. */
const EMPLOYEES = new Set([...PALETTE.map((g) => g.element.piece), 'pilier', 'tunnel'])
/** La caisse telle que les défis la voient : les pièces spéciales n'y comptent pas, l'atelier ne les pose pas. */
export const caisseDesDefis = (inventaire: Inventaire): Inventaire => Object.fromEntries(Object.entries(inventaire).filter(([id]) => EMPLOYEES.has(id)))

/** Toujours les mêmes tirages : la même caisse donne les mêmes défis. */
const TIRAGES = [1, 2, 3, 4]

/** Les défis que cette caisse permet, du plus simple au plus difficile. */
export function defis(inventaire: Inventaire, cat: Catalogue, opt: Omit<OptionsSolveur, 'graine' | 'nombre'>): Defi[] {
  const caisse = caisseDesDefis(inventaire)
  const trouves = TIRAGES.flatMap((graine) => proposer(caisse, cat, { ...opt, graine, nombre: 6, voulu: undefined, dejaVus: [], recentes: undefined }))
  if (trouves.length === 0) return []
  const plusGrand = Math.max(...trouves.map((p) => p.rails))
  // Les trois quarts du plus grand circuit trouvé, arrondis à un nombre qui se retient.
  const beaucoup = Math.min(BEAUCOUP_MAX, Math.floor((plusGrand * 0.75) / 5) * 5)
  const plusLong = Math.max(...trouves.map((p) => Math.max(p.emprise.largeur, p.emprise.profondeur))) / 10
  const long = Math.min(LONG_MAX, Math.floor(plusLong / 50) * 50)
  const cles = ['virages', 'deux-cotes', ...(long >= 100 ? [`long-${long}`] : []), ...(beaucoup > 10 ? [`rails-${beaucoup}`] : []), 'pont', 'dessous', 'tous']
  // La plus courte solution : c'est elle qu'on montre, et qu'on refait le plus facilement.
  const parTaille = [...trouves].sort((a, b) => a.rails - b.rails)
  return cles.flatMap((cle) => {
    const p = parTaille.find((q) => manqueAuDefi(cle, q.circuit, cat, caisse, opt.largeur) === '')
    return p ? [{ cle, titre: titreDefi(cle), solution: p.circuit }] : []
  })
}
