import type { Catalogue } from './circuit'
import { additionner, totalVoie, type Inventaire } from './pieces'
import { proposer, signature, type OptionsSolveur, type Proposition } from './solveur'
import { manquantes } from './validation'

/**
 * Quand la caisse a tout donné : les deux pièces qui ouvriraient le plus de
 * circuits nouveaux, et un de ces circuits en exemple.
 */
export interface Renfort {
  /** Ce qu'il faudrait en plus. */
  ajout: Inventaire
  /** Combien de circuits jamais montrés, et impossibles aujourd'hui, on a trouvés avec. Il en existe peut-être d'autres. */
  nouveaux: number
  exemple: Proposition
}

/** Deux pièces au plus : ce qu'on emprunte à un cousin ou qu'on trouve au fond d'un bac. Les rails vont par deux, un de chaque côté. */
const AJOUTS: Inventaire[] = [
  { 'droite-longue': 2 },
  { 'droite-courte': 2 },
  { 'courbe-grande': 2 },
  { 'courbe-petite': 2 },
  { tunnel: 1 },
  { pilier: 1 },
  { pilier: 2 },
  { rampe: 2 },
]
/** Trois tirages, toujours les mêmes : la réponse ne change pas d'un jour à l'autre pour la même caisse. */
const TIRAGES = [1, 2, 3]
/** Comme un lot à l'écran : en demander davantage ferait compter les presque jumeaux des circuits déjà vus. */
const PAR_TIRAGE = 6
/** Au-delà, la caisse n'est jamais épuisée en pratique, et chercher prendrait des secondes. */
const RAILS_MAX = 200

/** Le circuit qui emploie le plus de rails : celui qui fait le plus envie. */
const lePlusGrand = (lot: Proposition[]) => lot.reduce<Proposition | undefined>((a, p) => (!a || p.rails > a.rails ? p : a), undefined)

/** `recentes` : les familles déjà montrées. L'exemple en est une autre s'il y en a : le même huit à peine allongé ne fait pas envie. */
export function renfort(inv: Inventaire, cat: Catalogue, opt: Omit<OptionsSolveur, 'graine' | 'nombre'>): Renfort | null {
  // Des rampes qui dorment dans la caisse, faute d'appui ou de droites : ce qui les réveille passe avant tout.
  const rampesEnPanne = (inv['rampe'] ?? 0) >= 2 && !proposer(inv, cat, { ...opt, recentes: undefined, dejaVus: [], graine: 1, nombre: PAR_TIRAGE }).some((p) => p.avecPont)
  if (totalVoie(inv, cat) > RAILS_MAX) return null
  const connues = new Set(opt.recentes ?? [])
  let meilleur: (Renfort & { note: number }) | null = null
  for (const ajout of AJOUTS) {
    const avec = additionner(inv, ajout)
    const trouves = new Map<string, Proposition>()
    for (const graine of TIRAGES) {
      for (const p of proposer(avec, cat, { ...opt, recentes: undefined, graine, nombre: PAR_TIRAGE })) {
        // Déjà montré, ou faisable avec la caisse d'aujourd'hui : l'ajout n'y est pour rien.
        if (p.dejaVue || Object.keys(manquantes(p.circuit, cat, inv)).length === 0) continue
        const cle = signature(p.circuit)
        if (!trouves.has(cle)) trouves.set(cle, p)
      }
    }
    const [exemple] = trouves.values()
    if (!exemple) continue
    const pont = rampesEnPanne ? [...trouves.values()].find((p) => p.avecPont) : undefined
    // La variété d'abord : trois formes différentes valent mieux que dix serpents.
    const note = new Set([...trouves.values()].map((p) => p.famille)).size + (pont ? 100 : 0)
    if (!meilleur || note > meilleur.note || (note === meilleur.note && trouves.size > meilleur.nouveaux)) {
      meilleur = { ajout, nouveaux: trouves.size, exemple: pont ?? lePlusGrand([...trouves.values()].filter((p) => !connues.has(p.famille))) ?? exemple, note }
    }
  }
  return meilleur && { ajout: meilleur.ajout, nouveaux: meilleur.nouveaux, exemple: meilleur.exemple }
}
