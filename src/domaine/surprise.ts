/**
 * « Surprends-moi » et « Le circuit du jour » : un circuit à ouvrir tout de suite, sans choisir dans une liste.
 * L'heure et la graine viennent de celui qui appelle : rien ici ne lit l'horloge.
 */
import { creerAlea, entier, melanger } from './alea'
import type { Catalogue } from './circuit'
import { jourCalendaire } from './montes'
import type { Inventaire } from './pieces'
import { proposer, type OptionsSolveur, type Proposition } from './solveur'

/** Un circuit au hasard, jamais montré tant qu'il en reste. `opt` : la même recherche que les idées. */
export function surprendre(inv: Inventaire, cat: Catalogue, opt: OptionsSolveur): Proposition | null {
  const lot = proposer(inv, cat, { ...opt, nombre: 6 })
  const neufs = lot.filter((p) => !p.dejaVue)
  const choix = neufs.length > 0 ? neufs : lot
  return choix[entier(creerAlea(opt.graine), 0, choix.length - 1)] ?? null
}

/** Ce qui fait le circuit du jour, avec la caisse : le sol et les circuits écartés. Pas ce qui a déjà été vu. */
export type OptionsDuJour = Pick<OptionsSolveur, 'largeur' | 'piece' | 'ecartes'>

/** Un tirage dure quatre semaines : assez pour ne pas revoir le même de sitôt, et la recherche reste courte. */
const JOURS_PAR_TIRAGE = 28

/**
 * Le circuit du jour : le même toute la journée pour une caisse et une pièce, un autre le lendemain dès que la caisse
 * en permet deux. `instant` donne la date, à l'heure de l'appareil.
 *
 * Tous les 28 jours, la date tire un lot, et chaque jour prend le suivant. Écarté, le circuit d'un jour est remplacé
 * par un autre du même lot ; écarter un autre circuit ne change donc pas celui d'aujourd'hui. Sauf quand il n'en reste
 * que deux : ils alternent alors, un jour sur deux, seule façon de ne jamais montrer le même deux jours de suite.
 */
export function circuitDuJour(inv: Inventaire, cat: Catalogue, opt: OptionsDuJour, instant: number): Proposition | null {
  // Seulement ces trois-là : ni « Je veux… » ni la mémoire des idées ne changent le circuit du jour.
  const { largeur, piece, ecartes } = opt
  const bannis = new Set(ecartes ?? [])
  const permis = (p: Proposition) => !bannis.has(p.circuit.id)
  const lots = new Map<number, Proposition[]>()
  const lotDe = (tirage: number) => {
    let lot = lots.get(tirage)
    if (!lot) {
      lot = melanger(creerAlea(tirage), proposer(inv, cat, { largeur, piece, graine: tirage, essais: 2500, nombre: JOURS_PAR_TIRAGE }))
      lots.set(tirage, lot)
    }
    return lot
  }
  const duJour = (jour: number): Proposition | null => {
    const tirage = Math.floor(jour / JOURS_PAR_TIRAGE)
    const rang = jour - tirage * JOURS_PAR_TIRAGE
    const lot = lotDe(tirage)
    // Tout le lot est écarté : on en cherche un qui ne l'est pas.
    if (!lot.some(permis)) return proposer(inv, cat, { largeur, piece, ecartes, graine: jour, essais: 2500, nombre: 1 })[0] ?? null
    const restants = lot.filter(permis)
    // Rangés par signature : le lot suivant, mélangé autrement, continue la même alternance.
    if (restants.length === 2) return restants.sort((a, b) => (a.circuit.id < b.circuit.id ? -1 : 1))[jour % 2]!
    const prevu = lot[rang % lot.length]!
    // D'un jour au suivant, le lot ne se répète pas ; d'un lot au suivant, il faut regarder la veille.
    if (permis(prevu) && rang > 0) return prevu
    const veille = duJour(jour - 1)?.circuit.id
    if (permis(prevu) && prevu.circuit.id !== veille) return prevu
    const demain = lot[(rang + 1) % lot.length]!.circuit.id
    const autres = lot.map((_, i) => lot[(rang + (lot.length >> 1) + i) % lot.length]!).filter(permis)
    return autres.find((p) => p.circuit.id !== veille && p.circuit.id !== demain) ?? autres.find((p) => p.circuit.id !== veille) ?? autres[0]!
  }
  return duJour(jourCalendaire(instant))
}
