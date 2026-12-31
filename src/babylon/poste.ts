/** Le poste de conduite, commun aux deux vues en relief : où est l'œil, et ce qu'il voit de sa locomotive. Sans dessin. */
import type { ModeleLoco } from '../domaine/locomotives'

/** L'œil du conducteur dans le repère de la locomotive [côté gauche, hauteur, avant], en millimètres : au-dessus du capot, sous le tablier du pont. */
export const OEIL: Record<ModeleLoco, [number, number, number]> = {
  electrique: [0, 45, -2],
  // Penché à la fenêtre, assez dehors et assez haut pour que la chaudière ne barre pas la voie.
  vapeur: [19, 45, 2],
  // La diesel se conduit derrière son pare-brise en retrait : on voit son museau, comme de la vraie cabine.
  diesel: [0, 38, 4],
  grandeVitesse: [0, 45, -6],
  tramtrain: [0, 40, 2],
  regional: [0, 40, 10],
  marchandises: [0, 45, 10],
  autorail: [0, 44, 6],
}

/** Angle, en degrés sous l'axe de la locomotive, où l'œil voit le bord du capot. Mesuré sur des captures. */
export const CAPOT: Record<ModeleLoco, number> = { electrique: 26.5, vapeur: 28, diesel: 26.5, grandeVitesse: 24.5, tramtrain: 27, regional: 25.5, marchandises: 24.5, autorail: 26.5 }
