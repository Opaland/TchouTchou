import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { locomotive } from '../domaine/locomotives'
import { creerTrajet, type PointDeTrajet } from '../domaine/trajet'
import { lirePreferences } from '../etat/preferences'

/** Allure du petit train sur le plan, en millimètres par seconde : celle de « doucement » en relief. */
const ALLURE = 150
/** Sur un très grand circuit, il presse le pas : un tour ne dure jamais plus que cela, en secondes. */
const TOUR_MAX = 45

function place(p: PointDeTrajet): string {
  return `translate(${p.x.toFixed(1)} ${(-p.y).toFixed(1)}) rotate(${(-p.cap).toFixed(1)})`
}

/**
 * Le petit train vu de dessus : une locomotive et deux wagons aux couleurs de la locomotive choisie.
 * Il est dessiné deux fois, sous les ponts et par-dessus tout : chaque véhicule ne se montre que dans
 * la couche où il roule, pour passer sous le pont quand il est au sol et dessus quand il y est monté.
 */
export function useTrainPlan(circuit: Circuit, cat: Catalogue, largeur: number, roule: boolean): { bas: ReactNode; haut: ReactNode } {
  const trajet = useMemo(() => creerTrajet(circuit, cat), [circuit, cat])
  const [modele] = useState(() => locomotive(lirePreferences().modele))
  const distance = useRef(0)
  const couches = useRef<{ bas: SVGGElement | null; haut: SVGGElement | null }>({ bas: null, haut: null })

  const large = largeur * 0.8
  // Longueur de chaque véhicule, et recul de son milieu par rapport au nez de la locomotive.
  const { longs, reculs } = useMemo(() => {
    const longs = [largeur * 1.7, largeur * 1.45, largeur * 1.45]
    const reculs: number[] = []
    let nez = 0
    for (const l of longs) {
      reculs.push(nez + l / 2)
      nez += l + largeur * 0.22
    }
    return { longs, reculs }
  }, [largeur])

  useEffect(() => {
    const placer = () => {
      reculs.forEach((recul, i) => {
        const p = trajet.a(distance.current - recul)
        for (const nom of ['bas', 'haut'] as const) {
          const voiture = couches.current[nom]?.children[i] as SVGGElement | undefined
          if (!voiture) continue
          voiture.setAttribute('transform', place(p))
          voiture.style.display = (nom === 'haut') === p.enLAir ? '' : 'none'
        }
      })
    }
    placer()
    if (!roule || trajet.total === 0) return
    const allure = Math.max(ALLURE, trajet.total / TOUR_MAX)
    let avant = performance.now()
    let image = requestAnimationFrame(function pas(t) {
      // Un onglet revenu au premier plan ne fait pas bondir le train.
      distance.current = (distance.current + allure * Math.min(0.1, (t - avant) / 1000)) % trajet.total
      avant = t
      placer()
      image = requestAnimationFrame(pas)
    })
    return () => cancelAnimationFrame(image)
  }, [trajet, roule, reculs])

  if (trajet.total === 0) return { bas: null, haut: null }

  const voitures = (nom: 'bas' | 'haut') => (
    <g
      className="train-plan"
      data-couche={nom}
      data-roule={roule ? 'oui' : 'non'}
      aria-hidden="true"
      ref={(g) => {
        couches.current[nom] = g
      }}
    >
      {reculs.map((recul, i) => {
        const p = trajet.a(distance.current - recul)
        const l = longs[i]!
        const teinte = i === 0 ? modele.caisse : modele.wagons[i - 1]!
        return (
          <g key={i} data-voiture={i === 0 ? 'locomotive' : 'wagon'} transform={place(p)} style={{ display: (nom === 'haut') === p.enLAir ? undefined : 'none' }}>
            <rect x={-l / 2} y={-large / 2} width={l} height={large} rx={large * 0.28} fill={teinte} stroke="#17251f" strokeWidth={largeur * 0.09} />
            {i === 0 ? (
              <>
                <rect x={-l * 0.36} y={-large * 0.3} width={l * 0.4} height={large * 0.6} rx={large * 0.12} fill={modele.toit} stroke="#17251f" strokeWidth={largeur * 0.05} />
                <circle cx={l * 0.36} r={large * 0.13} fill="#fff7c2" stroke="#17251f" strokeWidth={largeur * 0.05} />
              </>
            ) : (
              <rect x={-l * 0.3} y={-large * 0.22} width={l * 0.6} height={large * 0.44} rx={large * 0.1} fill="#ffffff" fillOpacity={0.55} />
            )}
          </g>
        )
      })}
    </g>
  )
  return { bas: voitures('bas'), haut: voitures('haut') }
}
