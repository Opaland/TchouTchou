import { useState, type ReactNode } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { Icone } from './Icone'
import { Plan2D } from './Plan2D'

const sansAnimation = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

interface Props {
  circuit: Circuit
  cat: Catalogue
  largeur: number
  titre: string
  vignette?: boolean
  /** Ce qui entoure le plan : sur une carte d'idée, le bouton qui ouvre le circuit. */
  cadre?: (plan: ReactNode) => ReactNode
}

/**
 * Le plan avec son petit train qui fait le tour, et le bouton pour l'arrêter : ce qui bouge tout seul
 * doit pouvoir s'arrêter. Si l'appareil demande moins d'animations, le train attend qu'on le lance.
 */
export function PlanAnime({ circuit, cat, largeur, titre, vignette, cadre }: Props) {
  const [roule, setRoule] = useState(() => !sansAnimation())
  const plan = <Plan2D circuit={circuit} cat={cat} largeur={largeur} titre={titre} vignette={vignette} train={{ roule }} />
  return (
    <div className="plan-anime">
      {cadre ? cadre(plan) : plan}
      <button type="button" className="bouton-train" aria-label={roule ? 'Arrêter le petit train' : 'Faire rouler le petit train'} onClick={() => setRoule(!roule)}>
        <Icone nom={roule ? 'pause' : 'rouler'} />
      </button>
    </div>
  )
}
