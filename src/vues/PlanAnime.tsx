import { useState, type ComponentProps, type ReactNode } from 'react'
import type { DecorPose } from '../domaine/decor-pose'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { garderTrainDuPlan, trainDuPlanArrete } from '../etat/preferences'
import { Icone } from './Icone'
import { Plan2D } from './Plan2D'
import { aUnTour } from './TrainPlan'

const sansAnimation = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

interface Props {
  circuit: Circuit
  cat: Catalogue
  largeur: number
  titre: string
  vignette?: boolean
  /** Les tunnels à montrer sur le plan : le train passe dessous. */
  tunnel?: boolean | number
  /** L'enfant vient de réussir : le train part à coup sûr. */
  fete?: boolean
  decors?: DecorPose[]
  origine?: Circuit
  /** Dans l'atelier : le même cadre et le même drapeau de départ qu'avant que la boucle se ferme. Voir `Plan2D`. */
  atelier?: ComponentProps<typeof Plan2D>['atelier']
  /** Le rail qu'on tire hors du plan : voir `Plan2D`. */
  tire?: [number, number]
  /**
   * Où poser le plan et son bouton. Le bouton ne se pose jamais sur le dessin : sur un téléphone, il
   * y cachait la voie, donc le train qu'il commande.
   */
  children: (plan: ReactNode, bouton: ReactNode) => ReactNode
}

/**
 * Le petit train et son bouton : ce qui bouge tout seul doit pouvoir s'arrêter, et le rester. Si
 * l'appareil demande moins d'animations, le train attend qu'on le lance.
 * `fete` : l'enfant vient de réussir. Le train part même si on l'avait arrêté ailleurs ou la fois
 * d'avant, et l'arrêter ici ne l'arrête pas partout.
 * `nom` : ce que le bouton commande, tel qu'il est dit.
 */
export function useTrain(present: boolean, fete = false, nom = 'le petit train') {
  const depart = () => !sansAnimation() && (fete || !trainDuPlanArrete())
  const [roule, setRoule] = useState(depart)
  const [etait, setEtait] = useState(present)
  if (present !== etait) {
    setEtait(present)
    if (present) setRoule(depart())
  }
  const basculer = () => {
    if (!fete) garderTrainDuPlan(!roule)
    setRoule(!roule)
  }
  // Pas de tour à faire, pas de train : le bouton ne commanderait rien.
  if (!present) return { train: undefined, bouton: null }
  return {
    train: { roule },
    bouton: (
      <button type="button" className="bouton-train" aria-label={`${roule ? 'Arrêter' : 'Faire rouler'} ${nom}`} onClick={basculer}>
        <Icone nom={roule ? 'pause' : 'rouler'} />
      </button>
    ),
  }
}

/** Le plan avec son petit train qui fait le tour, et le bouton pour l'arrêter. */
export function PlanAnime({ circuit, cat, largeur, titre, vignette, tunnel, fete, decors, origine, atelier, tire, children }: Props) {
  const { train, bouton } = useTrain(aUnTour(circuit, cat), fete)
  return children(<Plan2D circuit={circuit} cat={cat} largeur={largeur} titre={titre} vignette={vignette} tunnel={tunnel} train={train} decors={decors} origine={origine} atelier={atelier} tire={tire} />, bouton)
}
