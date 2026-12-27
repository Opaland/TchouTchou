import { useState, type ReactNode } from 'react'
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
  /**
   * Où poser le plan et son bouton. Le bouton ne se pose jamais sur le dessin : sur un téléphone, il
   * y cachait la voie, donc le train qu'il commande.
   */
  children: (plan: ReactNode, bouton: ReactNode) => ReactNode
}

/**
 * Le plan avec son petit train qui fait le tour, et le bouton pour l'arrêter : ce qui bouge tout seul
 * doit pouvoir s'arrêter, et le rester. Si l'appareil demande moins d'animations, le train attend
 * qu'on le lance.
 */
export function PlanAnime({ circuit, cat, largeur, titre, vignette, tunnel, children }: Props) {
  const [roule, setRoule] = useState(() => !sansAnimation() && !trainDuPlanArrete())
  const basculer = () => {
    garderTrainDuPlan(!roule)
    setRoule(!roule)
  }
  // Pas de tour à faire, pas de train : le bouton ne commanderait rien.
  if (!aUnTour(circuit, cat)) return children(<Plan2D circuit={circuit} cat={cat} largeur={largeur} titre={titre} vignette={vignette} tunnel={tunnel} />, null)
  return children(
    <Plan2D circuit={circuit} cat={cat} largeur={largeur} titre={titre} vignette={vignette} tunnel={tunnel} train={{ roule }} />,
    <button type="button" className="bouton-train" aria-label={roule ? 'Arrêter le petit train' : 'Faire rouler le petit train'} onClick={basculer}>
      <Icone nom={roule ? 'pause' : 'rouler'} />
    </button>,
  )
}
