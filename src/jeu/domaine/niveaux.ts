/**
 * Les dix niveaux, dessinés avec les longueurs des vrais rails : grandes courbes, droites et rampes. Un
 * aiguillage est ici une droite et une courbe parties du même point ; la vraie pièce a d'autres cotes, pas
 * encore relevées : ces niveaux ne sont pas des plans de montage.
 * Une pièce nouvelle par niveau, pas plus. Chaque niveau a son test qui le réussit (jeu-niveaux.test.ts).
 */
import type { Circuit, Element } from '../../domaine/circuit'
import type { DefSegment } from './reseau'
import { MARGE_QUAI, type DefGare, type DefTrain, type Forme, type Niveau } from './partie'
import { longueurDe, LONGUEURS } from './trains'

const L: Element = { piece: 'droite-longue' }
const C: Element = { piece: 'droite-courte' }
const G: Element = { piece: 'courbe-grande', sens: 1 }
const D: Element = { piece: 'courbe-grande', sens: -1 }
const MONTE: Element = { piece: 'rampe', sens: 1 }
const DESCEND: Element = { piece: 'rampe', sens: -1 }
const DEMI_TOUR = [G, G, G, G]
/** La voie d'évitement : elle s'écarte vers l'intérieur et revient, sur la longueur de quatre droites courtes. */
const EVITEMENT = [G, D, D, G]
const QUATRE_COURTES = [C, C, C, C]

const seg = (id: string, de: string, vers: string, elements: Element[]): DefSegment => ({ id, de, cote: 'avant', vers, elements })

/** Le grand ovale : deux lignes droites et deux demi-tours. */
const ovale = (bas: Element[], haut: Element[]) => ({
  depart: 'a',
  segments: [seg('bas', 'a', 'b', bas), seg('est', 'b', 'c', DEMI_TOUR), seg('haut', 'c', 'd', haut), seg('ouest', 'd', 'a', DEMI_TOUR)],
})

/** L'ovale avec un évitement en bas et, si `double`, un autre en haut. */
const avecEvitements = (double: boolean, cul?: Element[]) => ({
  depart: 'a',
  segments: [
    seg('bas-ouest', 'a', 'p', [L]),
    seg('bas', 'p', 'q', QUATRE_COURTES),
    seg('evitement', 'p', 'q', EVITEMENT),
    seg('bas-est', 'q', 'b', [L]),
    seg('est', 'b', 'c', DEMI_TOUR),
    ...(double
      ? [seg('haut-est', 'c', 'r', [L]), seg('haut', 'r', 's', QUATRE_COURTES), seg('evitement-haut', 'r', 's', EVITEMENT), seg('haut-ouest', 's', 'd', [L])]
      : [seg('haut', 'c', 'd', [L, ...QUATRE_COURTES, L])]),
    seg('ouest', 'd', 'a', DEMI_TOUR),
    ...(cul ? [seg('cul-de-sac', 'q', 'e', cul)] : []),
  ],
})

/** Deux boucles : une traverse en demi-cercle coupe l'ovale en deux. */
const deuxBoucles = (cul?: Element[]) => ({
  depart: 'a',
  segments: [
    seg('bas-ouest', 'a', 'm', [L, L]),
    seg('bas-est', 'm', 'b', [L, L]),
    seg('est', 'b', 'c', DEMI_TOUR),
    seg('haut-est', 'c', 'n', [L, L]),
    seg('traverse', 'm', 'n', DEMI_TOUR),
    seg('haut-ouest', 'n', 'd', [L, L]),
    seg('ouest', 'd', 'a', DEMI_TOUR),
    ...(cul ? [seg('cul-de-sac', 'b', 'e', cul)] : []),
  ],
})

/** Chaque gare a sa couleur et sa forme : on les reconnaît sans lire et sans voir les couleurs. */
const GARES: Record<string, { nom: string; couleur: string; forme: Forme }> = {
  ville: { nom: 'Ville', couleur: '#d63a2f', forme: 'rond' },
  plage: { nom: 'Plage', couleur: '#2a5fb0', forme: 'carre' },
  ferme: { nom: 'Ferme', couleur: '#f2b632', forme: 'triangle' },
  foret: { nom: 'Forêt', couleur: '#1f7a4d', forme: 'etoile' },
  colline: { nom: 'Colline', couleur: '#8a4fbf', forme: 'losange' },
}

const gare = (id: keyof typeof GARES, s: string, d: number): DefGare => ({ id, ...GARES[id]!, seg: s, s: d })

const rouge = (s: string, d: number, extra: Partial<DefTrain> = {}): DefTrain => ({ id: 'rouge', nom: 'Train rouge', couleur: '#d63a2f', seg: s, s: d, sens: 1, vehicules: ['locomotive', 'wagon'], ...extra })
const bleu = (s: string, d: number, extra: Partial<DefTrain> = {}): DefTrain => ({ id: 'bleu', nom: 'Train bleu', couleur: '#2a5fb0', seg: s, s: d, sens: 1, vehicules: ['locomotive', 'wagon'], ...extra })
const fantome = (s: string, d: number, sens: 1 | -1): DefTrain => ({ id: 'gris', nom: 'Train gris', couleur: '#7d8a84', seg: s, s: d, sens, vehicules: ['locomotive', 'wagon'], pilote: 'auto', cran: 1 })
const wagonSeul = (id: string, s: string, d: number): DefTrain => ({ id, nom: 'Wagon oublié', couleur: '#f2b632', seg: s, s: d, sens: 1, vehicules: ['wagon'], pilote: 'wagon' })

const fois = (n: number, de: string, vers: string): Array<[string, string]> => Array.from({ length: n }, () => [de, vers])

export const NIVEAUX: Niveau[] = [
  {
    id: 'depart',
    nom: 'Premier départ',
    consigne: 'Emmène les voyageurs à la plage.',
    reseau: ovale([L, L], [L, L]),
    gares: [gare('ville', 'bas', 205), gare('plage', 'haut', 205)],
    trains: [rouge('ouest', 500)],
    voyageurs: fois(2, 'ville', 'plage'),
    temps: 45,
  },
  {
    id: 'trois-gares',
    nom: 'Trois gares',
    consigne: 'Chacun veut sa gare : regarde sa forme.',
    reseau: ovale([L, L, L], [L, L, L]),
    gares: [gare('ville', 'bas', 307), gare('plage', 'haut', 307), gare('ferme', 'ouest', 322)],
    trains: [rouge('est', 500)],
    voyageurs: [...fois(2, 'ville', 'plage'), ...fois(2, 'plage', 'ferme'), ...fois(2, 'ferme', 'ville')],
    temps: 90,
  },
  {
    id: 'colline',
    nom: 'La colline',
    consigne: 'Monte chercher ceux de la colline.',
    reseau: ovale([L, L, C], [MONTE, C, DESCEND]),
    gares: [gare('ville', 'bas', 278), gare('colline', 'haut', 278)],
    trains: [rouge('ouest', 500)],
    voyageurs: [...fois(3, 'ville', 'colline'), ...fois(3, 'colline', 'ville')],
    temps: 75,
  },
  {
    id: 'aiguillage',
    nom: 'L’aiguillage',
    consigne: 'Touche l’aiguillage pour aller à la ferme.',
    reseau: avecEvitements(false),
    gares: [gare('ville', 'haut', 497), gare('ferme', 'evitement', 322)],
    trains: [rouge('ouest', 500)],
    voyageurs: [...fois(3, 'ville', 'ferme'), ...fois(3, 'ferme', 'ville')],
    dAbord: 'p:avant',
    temps: 90,
  },
  {
    id: 'wagon-oublie',
    nom: 'Le wagon oublié',
    consigne: 'Va chercher le wagon, puis les voyageurs.',
    reseau: avecEvitements(false, [D, L]),
    gares: [gare('ville', 'haut', 497), gare('foret', 'ouest', 322)],
    trains: [rouge('bas-ouest', 150, { vehicules: ['locomotive'] }), wagonSeul('wagon', 'cul-de-sac', 366)],
    voyageurs: fois(6, 'ville', 'foret'),
    aAtteler: 1,
    temps: 120,
  },
  {
    id: 'deux-boucles',
    nom: 'Les deux boucles',
    consigne: 'Deux boucles : choisis ton chemin.',
    reseau: deuxBoucles(),
    gares: [gare('ville', 'ouest', 322), gare('plage', 'est', 322), gare('ferme', 'traverse', 322)],
    trains: [rouge('bas-ouest', 300)],
    voyageurs: [...fois(3, 'ville', 'plage'), ...fois(3, 'plage', 'ferme'), ...fois(2, 'ferme', 'ville')],
    temps: 120,
  },
  {
    id: 'train-lent',
    nom: 'Le train pressé',
    consigne: 'Gare-toi de côté et laisse passer le train gris.',
    reseau: avecEvitements(true),
    gares: [gare('ville', 'evitement', 322), gare('plage', 'evitement-haut', 322)],
    trains: [rouge('ouest', 500), fantome('bas-est', 200, 1)],
    voyageurs: [...fois(3, 'ville', 'plage'), ...fois(3, 'plage', 'ville')],
    temps: 150,
  },
  {
    id: 'croisement',
    nom: 'Le croisement',
    consigne: 'Le train gris arrive en face : gare-toi !',
    reseau: avecEvitements(true),
    gares: [gare('ville', 'evitement', 322), gare('plage', 'evitement-haut', 322)],
    trains: [rouge('ouest', 500), fantome('est', 320, -1)],
    voyageurs: fois(4, 'ville', 'plage'),
    temps: 120,
  },
  {
    id: 'deux-trains',
    nom: 'Deux trains à toi',
    consigne: 'Conduis les deux trains, l’un après l’autre.',
    reseau: avecEvitements(true),
    gares: [gare('ville', 'evitement', 322), gare('plage', 'evitement-haut', 322), gare('ferme', 'est', 322), gare('foret', 'ouest', 322)],
    trains: [rouge('bas-ouest', 150), bleu('haut-est', 150)],
    voyageurs: [...fois(3, 'ville', 'ferme'), ...fois(3, 'plage', 'foret')],
    temps: 120,
  },
  {
    id: 'chef-de-gare',
    nom: 'Chef de gare',
    consigne: 'Deux trains, un wagon, quatre gares : à toi !',
    reseau: avecEvitements(true, [D, L]),
    gares: [gare('ville', 'evitement', 322), gare('plage', 'evitement-haut', 322), gare('ferme', 'est', 322), gare('foret', 'ouest', 322)],
    trains: [rouge('bas-ouest', 150, { vehicules: ['locomotive'] }), bleu('evitement-haut', 430), wagonSeul('wagon', 'cul-de-sac', 366)],
    voyageurs: [...fois(3, 'ville', 'ferme'), ...fois(3, 'plage', 'foret'), ...fois(2, 'ferme', 'ville')],
    aAtteler: 1,
    temps: 240,
  },
]

/** La place du train qui roule seul : sa locomotive et son wagon. */
const LONGUEUR_GRIS = LONGUEURS.locomotive + LONGUEURS.wagon

/** Le jeu libre : n'importe quel circuit fermé, avec une gare à chaque bout et, au choix, un train qui roule seul. */
export function niveauLibre(circuit: Circuit, avecTrain: boolean, longueur: number, fiche?: { ville: number; plage: number; train: readonly string[]; echelle?: number }): Niveau {
  const tour: DefSegment = seg('tour', 'a', 'a', circuit.elements)
  const vehicules = fiche?.train.map((v) => (v === 'locomotive' ? 'locomotive' as const : 'wagon' as const))
  const place = vehicules ? longueurDe({ vehicules, echelle: fiche!.echelle }) : 0
  const sur = (s: number) => ((s % longueur) + longueur) % longueur
  // Sur le circuit de la famille, le train attend entre les deux gares, du côté où elles sont le plus écartées :
  // jamais déjà à quai quand la place le permet. Le train gris est au milieu de ce qui reste libre.
  let nez = longueur * 0.02 + 210
  let gris = longueur * 0.5 + 105
  if (fiche) {
    const avantVille = sur(fiche.ville - fiche.plage)
    const [cible, arc] = avantVille >= longueur / 2 ? [fiche.ville, avantVille] : [fiche.plage, longueur - avantVille]
    nez = sur(cible - Math.max(MARGE_QUAI + 10, (arc - place) / 2))
    gris = sur(nez - place - (longueur - place - LONGUEUR_GRIS) / 2)
  }
  return {
    id: 'libre',
    nom: circuit.nom,
    consigne: 'Ton circuit : emmène tout le monde.',
    reseau: { depart: 'a', segments: [tour] },
    // La première gare est celle de la fiche, et le train a ses wagons.
    gares: [gare('ville', 'tour', fiche?.ville ?? longueur * 0.25), gare('plage', 'tour', fiche?.plage ?? longueur * 0.75)],
    trains: [rouge('tour', nez, vehicules ? { vehicules, echelle: fiche!.echelle } : {}), ...(avecTrain ? [fantome('tour', gris, 1)] : [])],
    voyageurs: [...fois(3, 'ville', 'plage'), ...fois(3, 'plage', 'ville')],
    temps: Math.round((longueur * 4) / 200),
  }
}
