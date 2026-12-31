import { etage, tracer, avancer, type Catalogue, type Circuit } from './circuit'

/** D'où l'on regarde le circuit, en millimètres du plan (`z` : la hauteur) : la même chose pour les deux vues en relief, le temps de les comparer. */
export interface Regard {
  oeil: { x: number; y: number; z: number }
  cible: { x: number; y: number; z: number }
}

/** Code couleur du relief : chaque niveau a une couleur et un nom lisible. `enRelief` : sans les flèches ni les traits blancs, qui n'existent que sur le plan. */
export type Niveau = 'sol' | 'pente' | 'haut' | 'haut2' | 'haut3'

export const NIVEAUX: Record<Niveau, { couleur: string; bord: string; nom: string; enRelief: string }> = {
  sol: { couleur: '#e6c88f', bord: '#a97f3f', nom: 'Au sol', enRelief: 'Au sol' },
  pente: { couleur: '#f39a2b', bord: '#8a4a05', nom: 'Ça monte : les flèches montrent le haut', enRelief: 'Ça monte' },
  haut: { couleur: '#e2483d', bord: '#7d160e', nom: 'Tout en haut, sur le pont : trait blanc', enRelief: 'Tout en haut, sur le pont' },
  haut2: { couleur: '#b01cb0', bord: '#520b52', nom: 'Au 2e étage : 2 traits blancs', enRelief: 'Au 2e étage' },
  haut3: { couleur: '#6d3fb0', bord: '#2e145c', nom: 'Au 3e étage : 3 traits blancs', enRelief: 'Au 3e étage' },
}

/** Le nom du premier étage quand le circuit en a d'autres : « tout en haut » ne serait plus vrai. */
export const PREMIER_ETAGE = { nom: 'Au 1er étage : 1 trait blanc', enRelief: 'Au 1er étage' }

/** Les traits blancs d'un rail en hauteur, un par étage : leur place en travers de la voie, en part de sa largeur. */
export const TRAITS: Partial<Record<Niveau, readonly number[]>> = { haut: [0], haut2: [-0.2, 0.2], haut3: [-0.3, 0, 0.3] }

const EN_HAUT: Niveau[] = ['sol', 'haut', 'haut2', 'haut3']

export function niveaux(c: Circuit, cat: Catalogue): Niveau[] {
  const { poses } = tracer(c, cat)
  return c.elements.map((e, i) => {
    const debut = poses[i]!
    const fin = avancer(debut, e, cat)
    if (Math.abs(fin.z - debut.z) > 1) return 'pente'
    return EN_HAUT[Math.max(0, Math.min(3, etage(debut.z, cat)))]!
  })
}

/** Dans quel ordre peindre les rails, du sol vers le haut : une rampe passe entre les deux étages qu'elle relie. */
export function couches(c: Circuit, cat: Catalogue): number[] {
  const { poses } = tracer(c, cat)
  return c.elements.map((e, i) => {
    const [a, b] = [etage(poses[i]!.z, cat), etage(avancer(poses[i]!, e, cat).z, cat)]
    return a === b ? 2 * a : 2 * Math.max(a, b) - 1
  })
}

/** À partir de ce côté, en mm, un circuit vu en entier paraît minuscule : la 3D propose alors de s'approcher. */
export const GRAND_CIRCUIT = 4000
