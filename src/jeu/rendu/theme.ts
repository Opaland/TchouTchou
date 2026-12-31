/**
 * Ce que chaque décor change : le ciel, le sol, le relief et ce qui est posé autour du circuit. Les rails, les
 * gares et la vie autour d'elles restent les mêmes. Tout est en jouet de bois, fait de formes simples.
 * La campagne est le paysage d'origine (`paysage.ts`) : ses objets y restent.
 */
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { Ambiance } from '../ambiance'
import type { Theme } from '../theme'
import { TEMPS, type Temps } from './ciel'
import { anneau, bloc, boule, peinture, pignon, rouleau, tourne, unie } from './outils'
import type { Motif } from './textures'

const DEDANS: Partial<Temps> = { nuages: 0, neige: 0, mouille: 0, rayons: false }

const CIELS: Record<Theme, (t: Temps, a: Ambiance) => Partial<Temps>> = {
  campagne: () => ({}),
  ville: () => ({ terre: '#8b8a86' }),
  metro: () => ({ ...DEDANS, haut: '#2a2320', horizon: '#a8906e', terre: '#5a5048', etoiles: 0, brume: 0.0014 }),
  farwest: (_, a) => ({ terre: '#a5683c', ...(a === 'beau' ? { haut: '#4f93d6', horizon: '#f2d3a0' } : {}) }),
  espace: () => ({ ...DEDANS, haut: '#04051a', horizon: '#2b2456', terre: '#4a4660', etoiles: 1, brume: 0.0006 }),
}

/** Le temps choisi, tel qu'il est sous ce ciel-là. */
export const tempsDuTheme = (theme: Theme, a: Ambiance): Temps => ({ ...TEMPS[a], ...CIELS[theme](TEMPS[a], a) })

export interface Sol {
  /** Quatre tons qui se fondent. */
  tons: [string, string, string, string]
  /** La terre sous la voie, et le bord des étangs. */
  sable: string
  /** Le haut et le lointain des collines. */
  roche: string
  loin: string
  motif?: Motif
  /** La hauteur des collines, en part de celles de la campagne. */
  relief: number
  eau: boolean
}

export const SOLS: Record<Theme, Sol> = {
  campagne: { tons: ['#6f9f3f', '#80ad45', '#5f9238', '#94b350'], sable: '#d9c590', roche: '#8b8470', loin: '#4f7d46', relief: 1, eau: true },
  ville: { tons: ['#8e8d8a', '#9d9b94', '#7d9a58', '#8fae6a'], sable: '#6c6a66', roche: '#a9a49a', loin: '#8d9486', motif: 'murs', relief: 0.08, eau: true },
  metro: { tons: ['#c4bcab', '#d3ccbb', '#b5ad9d', '#ded7c6'], sable: '#8a8172', roche: '#c4bcab', loin: '#c4bcab', motif: 'murs', relief: 0, eau: false },
  farwest: { tons: ['#d9a35c', '#e3b56c', '#c98e4d', '#e8c580'], sable: '#f0d49a', roche: '#b5603a', loin: '#c2774a', relief: 0.3, eau: true },
  espace: { tons: ['#8d89a3', '#a19db6', '#6f6b87', '#b7b3c9'], sable: '#c9c5da', roche: '#5d5876', loin: '#4d4869', relief: 0.45, eau: false },
}

/** Un modèle : son nom, et ses pièces, à fondre par matière. */
type Modele = [nom: string, pieces: () => Mesh[]]

export interface Objets {
  /** Trois sortes près de la voie, en proportions deux, deux, une. */
  proches: [Modele, Modele, Modele]
  /** Deux sortes au loin, très simples. */
  loin: [Modele, Modele]
  /** Au lieu d'être semés sur les collines, ceux du lointain font le tour, comme un mur. */
  mur?: boolean
  /** Le petit semis du sol : combien de touffes d'herbe (0 : aucune), et leur couleur. */
  touffes: { nombre: number; couleur: string }
  /** Les petits objets par bouquets de quatre, en trois teintes. */
  petits: { nom: string; teintes: [string, string, string]; pieces: (couleur: string) => Mesh[] }
}

export function objetsDuTheme(scene: Scene, theme: Exclude<Theme, 'campagne'>): Objets {
  const bois = (c: string) => peinture(scene, c, { genre: 'bois' })
  const peint = (c: string) => peinture(scene, c)
  const mat = (c: string) => peinture(scene, c, { genre: 'mat' })
  /** Une boîte à six faces : au loin, les arêtes adoucies ne se voient pas. */
  const boite = (c: string, l: number, h: number, p: number, x: number, y: number, z: number) => {
    const m = MeshBuilder.CreateBox('boite', { width: l, height: h, depth: p }, scene)
    m.position.set(x, y, z)
    m.material = mat(c)
    return m
  }
  /** Une petite boule à vingt faces : semée par centaines, une boule lisse coûterait plus que toute la table. */
  const bille = (matiere: ReturnType<typeof peinture>, d: number, y: number) => {
    const m = MeshBuilder.CreateIcoSphere('bille', { radius: d / 2, subdivisions: 1, flat: false }, scene)
    m.position.y = y
    m.material = matiere
    return m
  }
  const tube = (c: string, d: number, h: number, x: number, y: number, z: number, o: { haut?: number; pans?: number } = {}) => rouleau(scene, peint(c), d, h, { x, y, z, pans: 10, ...o })
  const cube = (c: string, taille: [number, number, number], x: number, y: number, z: number) => bloc(scene, bois(c), taille, { x, y, z, rayon: 0.2 })

  if (theme === 'ville') {
    return {
      proches: [
        ['maison', () => [
          cube('#f2cf6b', [5, 4, 4.4], 0, 2, 0),
          pignon(scene, peint('#c8503e'), 5.6, 5.2, 2.4, { y: 4 }),
          boite('#2a5fb0', 1.3, 2.2, 0.2, 0, 1.1, -2.25),
          boite('#2a5fb0', 1, 1, 0.2, -1.7, 2.6, -2.25), boite('#2a5fb0', 1, 1, 0.2, 1.7, 2.6, -2.25),
          boite('#2a5fb0', 1, 1, 0.2, -1.7, 2.6, 2.25), boite('#2a5fb0', 1, 1, 0.2, 1.7, 2.6, 2.25),
        ]],
        ['immeuble', () => [
          cube('#5b93c7', [4.6, 10, 4.6], 0, 5, 0),
          ...[2.4, 4.8, 7.2].map((y) => boite('#fbf1d8', 4.8, 1.1, 4.8, 0, y, 0)),
          cube('#c8503e', [5, 0.8, 5], 0, 10.2, 0),
        ]],
        ['arbre-de-square', () => [
          cube('#c9a06a', [2.8, 1, 2.8], 0, 0.5, 0),
          tube('#7a5232', 0.9, 3.2, 0, 2.4, 0),
          boule(scene, peint('#4f9a44'), 4.4, { y: 5.6 }),
        ]],
      ],
      loin: [
        ['tour', () => [boite('#c7cfd8', 9, 26, 9, 0, 13, 0), boite('#5b7ea6', 9.3, 2, 9.3, 0, 8, 0), boite('#5b7ea6', 9.3, 2, 9.3, 0, 17, 0)]],
        ['bloc', () => [boite('#d99a6c', 14, 14, 9, 0, 7, 0), boite('#8a4f3a', 14.4, 1.4, 9.4, 0, 14.4, 0), boite('#fbf1d8', 14.2, 1.6, 9.2, 0, 7, 0)]],
      ],
      touffes: { nombre: 700, couleur: '#7fa657' },
      petits: { nom: 'lampadaires', teintes: ['#2f6b52', '#a2432f', '#35507a'], pieces: (c) => [tube(c, 0.35, 2.6, 0, 1.3, 0, { pans: 6 }), bille(peinture(scene, '#fff2c4', { genre: 'lampe' }), 0.9, 2.9)] },
    }
  }
  if (theme === 'metro') {
    return {
      proches: [
        ['pilier', () => [tube('#f4ecd8', 2.6, 11, 0, 5.5, 0), tube('#2f9d8f', 2.9, 1.4, 0, 4, 0), tube('#e0a33a', 3.4, 0.8, 0, 11.2, 0), tube('#e0a33a', 3.4, 0.8, 0, 0.4, 0)]],
        ['banc', () => [
          cube('#c58a4e', [6, 0.5, 2], 0, 1.8, 0), cube('#c58a4e', [6, 1.8, 0.4], 0, 3.1, 1),
          boite('#3a4446', 0.5, 1.6, 1.8, -2.4, 0.8, 0), boite('#3a4446', 0.5, 1.6, 1.8, 2.4, 0.8, 0),
        ]],
        // Un plan sans marque : un rond, des lignes de couleur.
        ['plan-des-lignes', () => [
          tube('#3a4446', 0.6, 4, 0, 2, 0),
          cube('#fbf1d8', [5, 3.6, 0.5], 0, 5.4, 0),
          boite('#d63a2f', 3.8, 0.4, 0.7, 0, 6.2, 0), boite('#2a78b0', 3.8, 0.4, 0.7, 0, 5.3, 0), boite('#3f8f4a', 0.4, 2.8, 0.7, 0.8, 5.4, 0),
        ]],
      ],
      loin: [
        ['mur-carrele', () => [boite('#efe6cf', 15, 15, 1.5, 0, 7.5, 0), boite('#2f9d8f', 15.2, 2.2, 1.8, 0, 6, 0), boite('#8d6a48', 15.2, 1.4, 2, 0, 15.4, 0)]],
        ['mur-a-affiche', () => [
          boite('#efe6cf', 15, 15, 1.5, 0, 7.5, 0), boite('#2f9d8f', 15.2, 2.2, 1.8, 0, 6, 0), boite('#8d6a48', 15.2, 1.4, 2, 0, 15.4, 0),
          boite('#e0a33a', 6, 4.6, 2, 0, 10.6, 0),
        ]],
      ],
      mur: true,
      touffes: { nombre: 0, couleur: '#8f8a83' },
      petits: { nom: 'clous-de-quai', teintes: ['#f2c230', '#f2c230', '#fbf1d8'], pieces: (c) => [tube(c, 0.9, 0.35, 0, 0.2, 0, { pans: 8 })] },
    }
  }
  if (theme === 'farwest') {
    const cactus = (c: string) => [
      tube(c, 1.8, 7, 0, 3.5, 0), boule(scene, peint(c), 1.8, { y: 7 }),
      cube(c, [2.6, 1.1, 1.1], -1.6, 3.4, 0), tube(c, 1.1, 2.4, -2.6, 4.4, 0), boule(scene, peint(c), 1.1, { x: -2.6, y: 5.6 }),
      cube(c, [2.4, 1.1, 1.1], 1.5, 4.4, 0), tube(c, 1.1, 2, 2.4, 5.2, 0), boule(scene, peint(c), 1.1, { x: 2.4, y: 6.2 }),
    ]
    return {
      proches: [
        ['cactus', () => cactus('#4e8f4a')],
        ['chateau-d-eau', () => [
          ...[[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].map(([x, z]) => cube('#7a5232', [0.6, 5, 0.6], x!, 2.5, z!)),
          rouleau(scene, bois('#b9793f'), 5, 4, { y: 7, pans: 12 }),
          tube('#5b3a2c', 5.4, 0.5, 0, 6, 0),
          tourne(scene, peint('#8a3f2c'), [[3, 0], [0, 2.2]], { y: 9, pans: 12 }),
        ]],
        ['tonneaux', () => {
          const roue = anneau(scene, bois('#7a5232'), 3.4, 0.5, { x: 2.4, y: 1.9, z: 0, pans: 12 })
          roue.rotation.x = Math.PI / 2
          return [
            rouleau(scene, bois('#b9793f'), 2.2, 2.8, { x: -1, y: 1.4, pans: 10 }),
            rouleau(scene, bois('#b9793f'), 2.2, 2.8, { x: -0.4, y: 1.4, z: 2.2, pans: 10 }),
            tube('#3a4446', 2.35, 0.3, -1, 2.2, 0), tube('#3a4446', 2.35, 0.3, -0.4, 2.2, 2.2), roue,
          ]
        }],
      ],
      // Des buttes au sommet plat, rayées.
      loin: [
        ['butte', () => [
          rouleau(scene, mat('#b5603a'), 20, 14, { y: 7, haut: 14, pans: 7 }),
          rouleau(scene, mat('#e0a060'), 17.4, 2, { y: 9, haut: 16.6, pans: 7 }),
        ]],
        ['grand-cactus', () => [boite('#4e8f4a', 1.6, 9, 1.6, 0, 4.5, 0), boite('#4e8f4a', 5, 1.2, 1.2, 0, 5, 0), boite('#4e8f4a', 1.2, 3, 1.2, -2.2, 6.4, 0), boite('#4e8f4a', 1.2, 3, 1.2, 2.2, 6.4, 0)]],
      ],
      touffes: { nombre: 1400, couleur: '#b8a048' },
      petits: { nom: 'fleurs-de-desert', teintes: ['#ffd23f', '#e8633c', '#fbf1d8'], pieces: (c) => [tube('#5f8a48', 0.5, 0.6, 0, 0.3, 0, { pans: 6 }), bille(peint(c), 0.6, 0.8)] },
    }
  }
  return {
    proches: [
      ['fusee', () => [
        tube('#f4f1ea', 2.8, 6.4, 0, 4.4, 0),
        tourne(scene, peint('#d63a2f'), [[1.4, 0], [0.9, 1.8], [0, 3]], { y: 7.6, pans: 12 }),
        boule(scene, peint('#2a9fd0'), 1.3, { y: 5.4, z: -1 }), boule(scene, peint('#2a9fd0'), 1.3, { y: 5.4, z: 1 }),
        ...[[-1.8, 0], [1.8, 0], [0, -1.8], [0, 1.8]].map(([x, z]) => cube('#d63a2f', [x ? 1.4 : 0.5, 2.6, z ? 1.4 : 0.5], x!, 1.6, z!)),
      ]],
      ['dome-lunaire', () => {
        const dome = boule(scene, peint('#e8e4f2'), 7, { y: 0 })
        dome.scaling.y = 0.8
        return [dome, tube('#5d5876', 7.4, 0.6, 0, 0.3, 0), cube('#2a9fd0', [2, 2.2, 1.2], 0, 1.1, -3.2), tube('#5d5876', 0.3, 2, 0, 3.6, 0), boule(scene, peint('#f2c230'), 1, { y: 4.8 })]
      }],
      ['antenne', () => [
        tube('#5d5876', 0.7, 5, 0, 2.5, 0),
        tourne(scene, peint('#e8e4f2'), [[0.3, 0], [2.4, 0.8], [3.2, 2]], { y: 4.6, pans: 14 }),
        tube('#5d5876', 0.25, 2.4, 0, 6, 0), boule(scene, peint('#d63a2f'), 0.9, { y: 7.4 }),
      ]],
    ],
    loin: [
      ['cristal', () => [rouleau(scene, mat('#7fd0d8'), 4, 9, { y: 4.5, haut: 0.3, pans: 5 }), rouleau(scene, mat('#b48ae0'), 3, 6, { x: 2.8, y: 3, haut: 0.3, pans: 5 })]],
      ['rocher-lunaire', () => [rouleau(scene, mat('#77728f'), 11, 5, { y: 2.2, haut: 6, pans: 7 })]],
    ],
    touffes: { nombre: 0, couleur: '#8d89a3' },
    petits: { nom: 'cailloux-brillants', teintes: ['#f2c230', '#7fd0d8', '#b48ae0'], pieces: (c) => [tourne(scene, peint(c), [[0, 0], [0.45, 0.4], [0, 1.2]], { pans: 9 })] },
  }
}

/** Deux planètes de bois et l'anneau de l'une, très loin, chacune de son côté : on les voit de la cabine. */
export function planetes(scene: Scene, cx: number, cz: number, loin: number): Mesh[] {
  const astre = (c: string, d: number, x: number, y: number, z: number) => boule(scene, unie(scene, c), d, { x: cx + x, y, z: cz + z })
  const cercle = anneau(scene, unie(scene, '#f2c230'), 70, 4, { x: cx - loin * 0.5, y: 55, z: cz + loin, pans: 32 })
  cercle.rotation.z = 0.35
  return [astre('#e8833c', 42, -loin * 0.5, 55, loin), astre('#5b93c7', 30, loin, 62, -loin * 0.4), cercle]
}
