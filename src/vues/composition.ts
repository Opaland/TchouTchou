import { dejaPoses, emprise, tracer, type Catalogue, type Circuit } from '../domaine/circuit'
import { droitesPrises, ouPoserLesTunnels } from '../domaine/decor'
import { situerAvec, type DecorPose } from '../domaine/decor-pose'
import type { Inventaire } from '../domaine/pieces'
import { couches, niveaux } from '../domaine/relief'
import { appuisPoses } from '../domaine/validation'

interface Demande {
  circuit: Circuit
  cat: Catalogue
  largeur: number
  tunnel?: boolean | number
  caisse: Inventaire
  decors?: readonly DecorPose[]
  origine: Circuit
}

/** Tout ce que montre un plan, et où : les rails dans l'ordre où on les peint, les appuis, les tunnels, les passages et les décors posés. Le plan et les images à imprimer le lisent ici. */
export function composer({ circuit, cat, largeur, tunnel, caisse, decors, origine }: Demande) {
  const { poses } = tracer(circuit, cat)
  const niv = niveaux(circuit, cat)
  const rangee = couches(circuit, cat)
  const e = emprise(circuit, cat, largeur)
  const deja = dejaPoses(circuit.elements)
  const pieces = circuit.elements
    .map((el, i) => ({ el, rang: i, depart: poses[i]!, niveau: niv[i]!, ordre: rangee[i]! }))
    // Un croisement repasse sur ses Y : ils ne se dessinent qu'une fois.
    .filter(({ rang }) => !deja.has(rang))
    .sort((a, b) => a.ordre - b.ordre)
  const appuis = appuisPoses(circuit, cat, caisse, largeur)
  const portent = appuis.filter((p) => p.par === 'tunnel')
  const situes = situerAvec(decors ?? [], circuit, cat, largeur, origine)
  const passages = situes.flatMap(({ decor, rang }) => (decor.genre === 'passage' ? [{ ...decor, rang: rang! }] : []))
  const couverts = situes.filter(({ decor }) => decor.genre === 'tunnel').map(({ decor }) => decor)
  const pris = droitesPrises(circuit, cat, poses, situes.map((s) => s.decor))
  // Les tunnels posés à la main sont ceux de la caisse : on n'en montre d'autres que s'il en reste.
  const restent = Math.max(0, Number(tunnel ?? 0) - couverts.length)
  const abris = [...couverts, ...(restent > 0 ? ouPoserLesTunnels(circuit, cat, restent, pris) : [])]
  const figures = situes.flatMap(({ decor, pose }) => (decor.genre === 'gare' || decor.genre === 'arbre' || decor.genre === 'animal' ? [{ ...decor, genre: decor.genre, tour: pose.tour ?? 0 }] : []))
  return { pieces, e, poses, piliers: appuis.filter((p) => p.par === 'pilier'), portent, abris, passages, figures }
}
