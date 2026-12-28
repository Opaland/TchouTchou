import { PALETTE } from './atelier'
import { echantillonner, type Catalogue, type Circuit } from './circuit'
import { totalVoie, type Inventaire } from './pieces'
import { proposer, type OptionsSolveur } from './solveur'
import { seCroise } from './validation'

/**
 * Un défi : une règle à respecter en inventant son circuit dans l'atelier. Il n'est proposé que si
 * l'on a trouvé un circuit qui le réussit avec les rails de la caisse. Seule exception, « tous tes
 * rails » : ne pas avoir trouvé ne prouve pas que c'est impossible.
 */
export interface Defi {
  /** La règle et son nombre, `rails-20` : c'est elle qu'on garde quand le défi est réussi. */
  cle: string
  titre: string
  /** Un circuit qui le réussit : la preuve qu'il est possible, et la solution à montrer. `null` : pas trouvé, et l'écran le dit. */
  solution: Circuit | null
}

const CLE = /^(virages|deux-cotes|pont|dessous|tous-\d{1,3}|rails-\d{1,2}|long-\d{2,3})$/
export const estDefi = (v: unknown): v is string => typeof v === 'string' && CLE.test(v)

const nombre = (cle: string) => Number(cle.split('-').at(-1))

/** La règle en une phrase courte, à lire seul à six ans. */
export function titreDefi(cle: string): string {
  if (cle === 'virages') return 'Que des virages'
  if (cle === 'deux-cotes') return 'Tourne des deux côtés'
  if (cle === 'pont') return 'Fais un pont'
  if (cle === 'dessous') return 'Passe sous ton pont'
  if (cle.startsWith('tous-')) return 'Prends tous tes rails'
  if (cle.startsWith('long-')) return `Au moins ${(nombre(cle) / 100).toLocaleString('fr-FR')} m de long`
  return `Au moins ${nombre(cle)} rails`
}

/** La plus grande longueur du circuit, d'un bord à l'autre, en centimètres : la même quel que soit le rail par lequel on commence. */
export function longueurDe(c: Circuit, cat: Catalogue, largeur: number): number {
  const pts = echantillonner(c, cat, 40)
  let d2 = 0
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) d2 = Math.max(d2, (pts[i]!.x - pts[j]!.x) ** 2 + (pts[i]!.y - pts[j]!.y) ** 2)
  return pts.length === 0 ? 0 : Math.round((Math.sqrt(d2) + largeur) / 10)
}

/** Vide si la boucle fermée réussit le défi ; sinon ce qui lui manque, en quelques mots. */
export function manqueAuDefi(cle: string, c: Circuit, cat: Catalogue, largeur: number): string {
  const n = c.elements.length
  const courbes = c.elements.filter((e) => e.piece.startsWith('courbe'))
  const pont = c.elements.some((e) => e.piece === 'rampe')
  if (cle === 'virages') return courbes.length === n ? '' : 'Il y a des droites.'
  if (cle === 'deux-cotes') return new Set(courbes.map((e) => e.sens ?? 1)).size === 2 ? '' : 'Il tourne d’un seul côté.'
  if (cle === 'pont') return pont ? '' : 'Il n’y a pas de pont.'
  if (cle === 'dessous') return pont && seCroise(c, cat, largeur, true) ? '' : pont ? 'Rien ne passe sous le pont.' : 'Il n’y a pas de pont.'
  // Le compte est dans le défi : l'étoile gagnée reste juste, même si la caisse grandit ensuite.
  if (cle.startsWith('tous-')) {
    const reste = nombre(cle) - n
    return reste <= 0 ? '' : `Il reste ${reste} ${reste > 1 ? 'rails' : 'rail'}.`
  }
  if (cle.startsWith('long-')) {
    const cm = longueurDe(c, cat, largeur)
    return cm >= nombre(cle) ? '' : `Il fait ${cm} cm de long.`
  }
  return n >= nombre(cle) ? '' : `Il y a ${n} rails, il en faut ${nombre(cle)}.`
}

/** Au-delà, ce n'est plus un défi mais une soirée. */
const BEAUCOUP_MAX = 40
const LONG_MAX = 300

/** Ce que l'atelier sait poser, et ce qui porte ses ponts. */
const EMPLOYEES = new Set([...PALETTE.map((g) => g.element.piece), 'pilier', 'tunnel'])
/** La caisse telle que les défis la voient : les pièces spéciales n'y comptent pas, l'atelier ne les propose pas dans un défi. */
export const caisseDesDefis = (inventaire: Inventaire): Inventaire => Object.fromEntries(Object.entries(inventaire).filter(([id]) => EMPLOYEES.has(id)))

/** Au-delà, employer tous ses rails sans solution connue n'est plus un jeu. */
const TOUS_MAX = 60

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
  const plusLong = Math.max(...trouves.map((p) => longueurDe(p.circuit, cat, opt.largeur)))
  const long = Math.min(LONG_MAX, Math.floor(plusLong / 50) * 50)
  const cles = ['virages', 'deux-cotes', ...(long >= 100 ? [`long-${long}`] : []), ...(beaucoup > 10 ? [`rails-${beaucoup}`] : []), 'pont', 'dessous', `tous-${totalVoie(caisse, cat)}`]
  // La plus courte solution : c'est elle qu'on montre, et qu'on refait le plus facilement.
  const parTaille = [...trouves].sort((a, b) => a.rails - b.rails)
  const total = totalVoie(caisse, cat)
  return cles.flatMap((cle): Defi[] => {
    const p = parTaille.find((q) => manqueAuDefi(cle, q.circuit, cat, opt.largeur) === '')
    return p ? [{ cle, titre: titreDefi(cle), solution: p.circuit }] : cle.startsWith('tous-') && total <= TOUS_MAX ? [{ cle, titre: titreDefi(cle), solution: null }] : []
  })
}
