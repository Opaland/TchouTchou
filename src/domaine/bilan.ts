import type { Catalogue } from './circuit'
import { empechement } from './couverture'
import { maximum, pas } from './demande'
import { PAIRES } from './equivalences'
import { MAX_PIECES } from './partage'
import { additionner, dansLOrdre, totalVoie, type Inventaire } from './pieces'
import { proposer, type GeantsDessines, type OptionsSolveur, type Proposition } from './solveur'
import { aSortir, manquantes } from './validation'

/**
 * Le bilan de la caisse (issue 78) : ce qui dort, et ce qui empêche le reste de servir. Tout vient de circuits
 * vraiment trouvés par le moteur : rien n'est déduit d'une règle, et ce qui n'a pas été essayé ne se dit pas.
 */
export interface Bilan {
  /** Combien de circuits différents, faisables avec la caisse d'aujourd'hui, ont été comparés. */
  essayes: number
  /** Les rails du plus fourni d'entre eux ; 0 si aucun circuit ne se referme. */
  record: number
  /** Les rails de la caisse. */
  voie: number
  /**
   * Les sortes qu'aucun de ces circuits n'emploie en entier, même en les demandant toutes comme « Je veux… » :
   * `sert` est le plus qu'un seul d'entre eux en emploie.
   * `raison` : ce qui l'empêche à coup sûr, quand on le sait.
   */
  dorment: Array<{ id: string; ai: number; sert: number; raison?: string }>
  /** L'ajout qui réveille le plus de rails de la caisse, et le circuit le plus fourni qu'il permet. */
  blocage: { ajout: Inventaire; rails: number; reveille: number } | null
  /** Les sortes dont quelques-unes de plus n'ont pas agrandi le plus grand circuit. */
  sansEffet: string[]
  /** La caisse dépasse ce qu'un circuit de l'application peut porter : aucun ajout n'a été essayé. */
  tropGrosse: boolean
}

const ORDINAIRES = ['droite-longue', 'droite-courte', 'courbe-grande', 'courbe-petite']
/** Quelques pièces d'une sorte : ce qu'un cousin prête. */
const QUELQUES = 4
/** Au-delà, une passe prend une demi-seconde sur un ordinateur, et plusieurs sur un téléphone : une seule par essai. */
const GROSSE = 200
/** Les sortes dont toutes les pièces n'entrent pas : combien de nombres plus petits on essaie en tout, et sur une grosse caisse. */
const MOINDRES = 6
const MOINDRES_GROSSE = 1

/** Les ajouts à essayer : les quatre rails ordinaires, et le partenaire de ce qui ne sert jamais seul. */
function ajouts(inv: Inventaire, n: number): Inventaire[] {
  const paires = PAIRES.flatMap(([a, b]) => {
    const ecart = (inv[a] ?? 0) - (inv[b] ?? 0)
    return ecart === 0 ? [] : [{ [ecart > 0 ? b : a]: Math.min(n, Math.abs(ecart)) }]
  })
  return [...ORDINAIRES.map((id) => ({ [id]: n })), ...paires, ...((inv['rampe'] ?? 0) >= 2 ? [{ pilier: 2 }] : [])]
}

export function bilan(inv: Inventaire, cat: Catalogue, opt: Pick<OptionsSolveur, 'essais' | 'largeur'>): Bilan {
  const voie = totalVoie(inv, cat)
  const graines = voie > GROSSE ? [1] : [1, 2]
  // Une vingtaine de recherches sur presque la même caisse : les géants ne se dessinent qu'une fois.
  const dessines = new Map<string, GeantsDessines>()
  const connus = new Map<string, Proposition>()
  let record = 0
  /** Ce que la caisse sait déjà faire enrichit le bilan, même trouvé en essayant un ajout. */
  const retenir = (lot: Proposition[]): Proposition[] =>
    lot.filter((p) => {
      if (Object.keys(manquantes(p.circuit, cat, inv)).length > 0) return true
      connus.set(p.circuit.id, p)
      record = Math.max(record, p.rails)
      return false
    })
  const chercher = (caisse: Inventaire, plus: Partial<OptionsSolveur>) => retenir(proposer(caisse, cat, { ...opt, graine: 1, nombre: 6, dessines, ...plus }))

  for (const graine of graines) {
    chercher(inv, { graine, grand: true })
    chercher(inv, { graine })
  }

  // Une passe par ajout ; seuls comptent les circuits que la caisse d'aujourd'hui ne sait pas faire.
  const tentes: Array<{ ajout: Inventaire; rails: number }> = []
  const essayer = (ajout: Inventaire) => {
    const avec = additionner(inv, ajout)
    const rails = graines.flatMap((graine) => chercher(avec, { graine, grand: true })).reduce((m, p) => Math.max(m, p.rails), 0)
    tentes.push({ ajout, rails })
  }
  /** Les rails qui dormaient et que cet ajout met dans le circuit : ceux de l'ajout lui-même ne comptent pas. */
  const reveille = (t: { ajout: Inventaire; rails: number }) => t.rails - record - totalVoie(t.ajout, cat)
  const meilleur = () =>
    tentes.reduce<(typeof tentes)[number] | null>((m, t) => {
      if (t.rails === 0 || reveille(t) <= 0) return m
      return !m || reveille(t) > reveille(m) || (reveille(t) === reveille(m) && totalAjout(t.ajout) < totalAjout(m.ajout)) ? t : m
    }, null)

  const tropGrosse = voie >= MAX_PIECES
  if (!tropGrosse && voie > 0) {
    for (const ajout of ajouts(inv, QUELQUES)) essayer(ajout)
    const premier = meilleur()
    // Le nombre se cherche autour du premier trouvé ; rien trouvé, on double la mise une seule fois.
    if (premier) {
      const [id] = Object.keys(premier.ajout)
      if (id && ORDINAIRES.includes(id)) for (const n of [QUELQUES / 2, QUELQUES * 2]) essayer({ [id]: n })
    } else for (const id of ORDINAIRES) essayer({ [id]: QUELQUES * 2 })
  }

  const employees = () => {
    const plus: Inventaire = {}
    for (const p of connus.values()) for (const [id, n] of Object.entries(aSortir(p.circuit, cat, inv))) plus[id] = Math.max(plus[id] ?? 0, n)
    return plus
  }
  // Le tunnel se pose sur n'importe quelle droite, à la main : il ne dort jamais vraiment.
  const suivies = dansLOrdre(inv).filter(([id, n]) => n > 0 && (cat.get(id)?.voie || id === 'pilier'))
  let sert = employees()
  /** Demande `n` pièces de cette sorte, comme « Je veux… » : ce que le hasard laisse de côté a souvent sa place. */
  const demander = (id: string, n: number): boolean => {
    // Les plus grands circuits d'abord : ils portent beaucoup d'une sorte, et répondent vite.
    // La recherche ordinaire, dont l'échec coûte cher, ne vient qu'après ; jamais sur une très grosse caisse.
    for (const plus of voie > GROSSE ? [{ grand: true, bref: true }] : [{ grand: true, bref: true }, { bref: true }]) {
      chercher(inv, { nombre: 1, voulu: { [id]: n }, ...plus })
      sert = employees()
      if ((sert[id] ?? 0) >= n) return true
    }
    return false
  }
  if (record > 0) {
    /** Le plus petit nombre demandé en vain, pour chaque sorte qui n'entre pas toute. */
    const plafonds = new Map<string, number>()
    for (const [id] of suivies) {
      const toutes = cat.get(id)?.voie ? maximum(inv, id) : 0
      if ((sert[id] ?? 0) >= toutes) continue
      // Plus de pièces qu'un circuit n'en porte : les demander toutes ne donnerait rien.
      if (toutes < MAX_PIECES) {
        if (demander(id, toutes)) continue
        plafonds.set(id, toutes)
      }
      if (!sert[id]) demander(id, pas(id))
    }
    // Pas toutes, mais peut-être davantage : on resserre, une fois chacune, puis une seconde fois s'il reste des essais.
    let restants = voie > GROSSE ? MOINDRES_GROSSE : MOINDRES
    for (let tour = 0; tour < 2; tour++) {
      for (const [id, plafond] of plafonds) {
        const bas = sert[id] ?? 0
        const n = Math.ceil((bas + plafond) / 2 / pas(id)) * pas(id)
        if (bas === 0 || n <= bas || n >= plafond || restants-- <= 0) continue
        if (!demander(id, n)) plafonds.set(id, n)
      }
    }
  }

  const choisi = meilleur()
  return {
    essayes: connus.size,
    record,
    voie,
    dorment: suivies.flatMap(([id, ai]) => {
      const n = sert[id] ?? 0
      const raison = n === 0 ? empechement(id, inv) : null
      return ai > n ? [{ id, ai, sert: n, ...(raison ? { raison } : {}) }] : []
    }),
    blocage: choisi && { ajout: choisi.ajout, rails: choisi.rails, reveille: reveille(choisi) },
    sansEffet: record === 0 ? [] : ORDINAIRES.filter((id) => {
      const siens = tentes.filter((t) => id in t.ajout)
      return siens.length > 0 && siens.every((t) => t.rails <= record)
    }),
    tropGrosse,
  }
}

const totalAjout = (a: Inventaire) => Object.values(a).reduce((s, n) => s + n, 0)
