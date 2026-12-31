/**
 * Les jouets en bois autour de la voie, écrits une seule fois pour les deux vues en relief et le jeu : formes simples
 * et rondes, bois nu et couleurs franches. Sans moteur 3D. Mêmes axes que `decors.ts` ; un véhicule avance vers +x.
 */
import type { GenreJouet, Jouet } from '../domaine/coffret'
import { boule, CUBE, piece, poser, tourner, tronc, VITRE, type Gabarit } from './atelier'
import type { Repere } from './decors'
import type { Matiere, Solide, V3 } from './solides'

const BOIS = '#e6c88f'
const BOIS_FONCE = '#b98a52'
// Ni le rouge du pont ni le bleu des piliers : sur la voie, ils ont un sens. Seuls les pompiers restent rouges, c'est leur couleur.
const FRAMBOISE = '#c2407a'
const TURQUOISE = '#22a39f'
const POMPIERS = '#d63a2f'
const FEU_ROUGE = '#e0352b'
const JAUNE = '#f2b632'
const VERT = '#3f9a55'
const SOMBRE = '#2b3138'
const BLANC = '#fff8ea'

// Peu de facettes : le budget de triangles de la vue est petit, et ces jouets sont petits à l'écran.
const ROND = tronc(1, 8)
const TIGE = tronc(1, 6, true)
const BOULE = boule(8, 6)
const CONE = tronc(0, 8, true)
const PYRAMIDE = tourner(tronc(0, 4, true), Math.PI / 4)
const FUT = tronc(0.6, 8)

/** Ni roues, ni yeux, ni vitres dans l'ombre : chaque ombre redessine la forme, et le budget est petit. */
const forme = (g: Gabarit, m: Matiere | string, taille: V3, lieu: V3, tour?: { x: number } | { y: number } | { z: number }): Solide => piece(g, m, taille, lieu, { ombre: m !== VITRE && Math.max(...taille) >= 14, tour })
/** Boîte posée : `y` est sa base. */
const bloc = (couleur: string, l: number, h: number, p: number, x: number, y: number, z: number) => forme(CUBE, couleur, [l, h, p], [x, y + h / 2, z])
const fenetre = (l: number, h: number, p: number, x: number, y: number, z: number) => forme(CUBE, VITRE, [l, h, p], [x, y, z])
const cube = (couleur: string, c: number, x: number, y: number, z: number) => forme(CUBE, couleur, [c, c, c], [x, y, z])

/** Deux essieux de roues en bois, chacune avec son moyeu sombre. */
const roues = (demi: number, large: number) =>
  [-demi, demi].flatMap((x) => [-large, large].flatMap((z) => [forme(ROND, BOIS_FONCE, [8, 5, 8], [x, 8, z], { x: Math.PI / 2 }), bloc(SOMBRE, 4, 4, 6.4, x, 6, z)]))

const vitres = (x: number, y: number, l: number, large: number) => [-large, large].map((z) => fenetre(l, 9, 1.2, x, y, z))

/** Un bonhomme de bois tourné, tête ronde ; le grand a un chapeau. */
const personne = (x: number, z: number, t: number, teinte: string) => [
  forme(FUT, teinte, [9 * t, 25 * t, 9 * t], [x, 12.5 * t, z]),
  forme(BOULE, BOIS, [7.5 * t, 7.5 * t, 7.5 * t], [x, 31 * t, z]),
  ...[-2.6, 2.6].map((dx) => cube(SOMBRE, 1.87 * t, x + dx * t, 32 * t, z + 7 * t)),
  ...(t === 1 ? [forme(ROND, SOMBRE, [8.5, 1.6, 8.5], [x, 36.5, z]), forme(ROND, SOMBRE, [5.5, 7, 5.5], [x, 40, z])] : []),
]

const DESSINER: Record<GenreJouet, (variante: number) => Solide[]> = {
  grue: () => [
    // Socle en bois, mât jaune, flèche, contrepoids et crochet qui tient une caisse.
    bloc(BOIS, 44, 10, 44, -14, 0, 0),
    bloc(BOIS_FONCE, 26, 6, 26, -14, 10, 0),
    bloc(JAUNE, 11, 118, 11, -14, 16, 0),
    bloc(FRAMBOISE, 24, 20, 22, -14, 110, 0),
    fenetre(1.2, 9, 14, -1.6, 122, 0),
    bloc(JAUNE, 62, 8, 8, 24, 134, 0),
    bloc(JAUNE, 22, 8, 8, -36, 134, 0),
    bloc(SOMBRE, 16, 16, 16, -44, 118, 0),
    forme(CONE, FRAMBOISE, [7, 14, 7], [-14, 149, 0]),
    bloc(SOMBRE, 1.6, 66, 1.6, 46, 68, 0),
    cube(SOMBRE, 6.8, 46, 66, 0),
    bloc(BOIS, 20, 17, 20, 46, 45, 0),
    ...[47, 57].map((h) => bloc(BOIS_FONCE, 21, 3, 21, 46, h, 0)),
    // Au pied, les caisses qui attendent leur tour.
    bloc(TURQUOISE, 18, 14, 18, 24, 0, 18),
    bloc(FRAMBOISE, 18, 14, 18, 30, 0, -16),
    bloc(BOIS, 15, 13, 15, 30, 14, -16),
  ],
  eglise: () => [
    bloc(BLANC, 40, 36, 30, 8, 0, 0),
    forme(PYRAMIDE, FRAMBOISE, [30, 22, 23], [8, 47, 0]),
    bloc(BOIS, 22, 62, 22, -18, 0, 0),
    forme(PYRAMIDE, TURQUOISE, [18, 36, 18], [-18, 80, 0]),
    cube(JAUNE, 5.95, -18, 100, 0),
    forme(ROND, BLANC, [7, 2, 7], [-18, 50, 11.5], { x: Math.PI / 2 }),
    bloc(SOMBRE, 1.4, 5.5, 1, -18, 50, 12.8),
    bloc(BOIS_FONCE, 11, 18, 1.5, -18, 0, 11.6),
    ...[0, 17].map((x) => fenetre(8, 16, 1.5, x, 19, 15.6)),
  ],
  boutique: () => [
    // La boulangerie, son store rayé et son pain en enseigne.
    bloc(BOIS, 46, 38, 30, 0, 0, 0),
    bloc(BOIS_FONCE, 52, 6, 36, 0, 38, 0),
    ...Array.from({ length: 6 }, (_, i) => forme(CUBE, i % 2 ? BLANC : FRAMBOISE, [7.6, 3, 14], [-19 + i * 7.6, 27, 20], { x: 0.35 })),
    fenetre(24, 15, 1.5, -8, 13, 15.6),
    bloc(TURQUOISE, 11, 21, 1.5, 14, 0, 15.6),
    forme(BOULE, '#d9952f', [14, 7, 6], [0, 50, 12]),
  ],
  voiture: (variante) => [
    bloc([FRAMBOISE, TURQUOISE, VERT, JAUNE][variante % 4]!, 50, 13, 24, 0, 8, 0),
    bloc(BOIS, 26, 14, 22, -4, 21, 0),
    ...vitres(-4, 28, 17, 11.3),
    ...[8, -8].map((z) => cube(BLANC, 4.42, 25, 15, z)),
    ...roues(15, 13),
  ],
  camion: () => [
    // Le camion de bois : trois rondins sanglés derrière la cabine.
    bloc(BOIS_FONCE, 66, 7, 24, 0, 9, 0),
    bloc(VERT, 20, 24, 24, 23, 16, 0),
    ...vitres(25, 31, 11, 12.3),
    ...([[22, -7], [22, 7], [34, 0]] as const).flatMap(([y, z]) => [
      forme(ROND, BOIS, [6.5, 42, 6.5], [-11, y, z], { z: Math.PI / 2 }),
      forme(ROND, BOIS_FONCE, [4, 43, 4], [-11, y, z], { z: Math.PI / 2 }),
    ]),
    ...[-26, 4].map((x) => forme(CUBE, SOMBRE, [3, 26, 2], [x, 29, 0])),
    ...roues(22, 14),
  ],
  bus: () => [
    bloc(JAUNE, 68, 32, 26, 0, 8, 0),
    bloc(BLANC, 64, 5, 24, 0, 40, 0),
    ...[-21, -5, 11].flatMap((x) => vitres(x, 30, 12, 13.3)),
    ...vitres(27, 26, 9, 13.3),
    fenetre(1.2, 12, 20, 34.3, 30, 0),
    ...roues(22, 14),
  ],
  pompiers: () => [
    bloc(POMPIERS, 62, 18, 26, 0, 8, 0),
    bloc(POMPIERS, 20, 16, 26, 21, 26, 0),
    ...vitres(23, 35, 12, 13.3),
    // La grande échelle, couchée.
    ...[-7, 7].map((z) => forme(CUBE, BOIS, [52, 3, 3], [-8, 34, z], { z: 0.12 })),
    ...[-30, -21, -12, -3, 6].map((x) => forme(CUBE, BOIS, [2.4, 2.4, 14], [x, 34 + (x + 8) * 0.12, 0])),
    forme(CUBE, TURQUOISE, [6.8, 7.65, 6.8], [22, 45, 0]),
    ...roues(20, 14),
  ],
  promeneurs: (variante) => {
    // Un grand et un petit.
    const teintes = [FRAMBOISE, TURQUOISE, VERT, JAUNE, '#e8739a']
    return [...personne(-7, 0, 1, teintes[variante % 5]!), ...personne(10, 3, 0.7, teintes[(variante + 2) % 5]!)]
  },
  sapin: (variante) => [
    // Des disques de plus en plus petits, enfilés sur une tige, sur son pied rond.
    forme(ROND, BOIS, [12, 5, 12], [0, 2.5, 0]),
    forme(TIGE, BOIS_FONCE, [3, 14, 3], [0, 11, 0]),
    ...([[17, 20], [13, 34], [9, 47]] as const).map(([r, y]) => forme(CONE, variante % 2 ? '#2f8f4e' : '#4fae4f', [r, 18, r], [0, y, 0])),
  ],
  boule: (variante) => [
    forme(ROND, BOIS, [12, 5, 12], [0, 2.5, 0]),
    forme(TIGE, BOIS_FONCE, [3.5, 30, 3.5], [0, 20, 0]),
    forme(BOULE, ['#6dbf57', '#4fae4f', '#f0a43a'][variante % 3]!, [17, 19, 17], [0, 46, 0]),
  ],
  feu: () => [
    forme(ROND, BOIS, [9, 5, 9], [0, 2.5, 0]),
    bloc(SOMBRE, 3.5, 34, 3.5, 0, 5, 0),
    bloc(SOMBRE, 11, 26, 8, 0, 36, 0),
    ...([[FEU_ROUGE, 57], [JAUNE, 49], ['#46c65a', 41]] as const).map(([teinte, y]) => forme(CUBE, teinte, [5.78, 5.78, 4.08], [0, y, 4.2])),
  ],
  banc: () => [
    ...[-11, 11].map((x) => bloc(SOMBRE, 3, 8, 12, x, 0, 0)),
    bloc(BOIS, 30, 3, 13, 0, 8, 0),
    bloc(BOIS_FONCE, 30, 9, 2.5, 0, 13, -6),
  ],
}

/** Un jouet, à sa place. */
export const jouet = (j: Jouet): Solide[] => poser(DESSINER[j.genre](j.variante), [j.x, 0, -j.y], (j.cap * Math.PI) / 180)

/** Sous quel nom chaque jouet se signale aux parcours, et à quelle hauteur on le regarde. */
const VISEES: Record<GenreJouet, [string, number]> = {
  grue: ['grue', 70],
  eglise: ['village', 30],
  boutique: ['village', 24],
  voiture: ['vehicule', 18],
  camion: ['vehicule', 18],
  bus: ['vehicule', 24],
  pompiers: ['vehicule', 20],
  promeneurs: ['promeneur', 18],
  sapin: ['arbre-jouet', 30],
  boule: ['arbre-jouet', 44],
  feu: ['feu', 40],
  banc: ['banc', 8],
}

export const reperesDesJouets = (jouets: readonly Jouet[]): Repere[] => jouets.map((j) => ({ niveau: VISEES[j.genre][0], point: [j.x, VISEES[j.genre][1], -j.y] }))
