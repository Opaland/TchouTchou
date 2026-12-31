import { tracer, avancer, type Catalogue, type Circuit } from './circuit'

/** D'où l'on regarde le circuit, en millimètres du plan (`z` : la hauteur) : la même chose pour les deux vues en relief, le temps de les comparer. */
export interface Regard {
  oeil: { x: number; y: number; z: number }
  cible: { x: number; y: number; z: number }
}

/** Code couleur du relief : chaque niveau a une couleur et un nom lisible. `enRelief` : sans les flèches ni le trait blanc, qui n'existent que sur le plan. */
export type Niveau = 'sol' | 'pente' | 'haut'

export const NIVEAUX: Record<Niveau, { couleur: string; bord: string; nom: string; enRelief: string }> = {
  sol: { couleur: '#e6c88f', bord: '#a97f3f', nom: 'Au sol', enRelief: 'Au sol' },
  pente: { couleur: '#f39a2b', bord: '#8a4a05', nom: 'Ça monte : les flèches montrent le haut', enRelief: 'Ça monte' },
  haut: { couleur: '#e2483d', bord: '#7d160e', nom: 'Tout en haut, sur le pont : trait blanc', enRelief: 'Tout en haut, sur le pont' },
}

export function niveaux(c: Circuit, cat: Catalogue): Niveau[] {
  const { poses } = tracer(c, cat)
  return c.elements.map((e, i) => {
    const debut = poses[i]!
    const fin = avancer(debut, e, cat)
    if (Math.abs(fin.z - debut.z) > 1) return 'pente'
    return debut.z > 1 ? 'haut' : 'sol'
  })
}

/** À partir de ce côté, en mm, un circuit vu en entier paraît minuscule : la 3D propose alors de s'approcher. */
export const GRAND_CIRCUIT = 4000
