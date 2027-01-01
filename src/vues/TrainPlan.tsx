import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { emprise, tracer, type Catalogue, type Circuit } from '../domaine/circuit'
import { locomotive } from '../domaine/locomotives'
import { couches as rangees } from '../domaine/relief'
import { creerTrajet, trainSurLaVoie, type PointDeTrajet } from '../domaine/trajet'
import { useMagasin } from '../etat/magasin'
import { lirePreferences } from '../etat/preferences'
import { useRobe } from './robe'

/** Allure du petit train sur le plan, en millimètres par seconde : celle de « doucement » en relief. */
const ALLURE = 150
/** Sur un très grand circuit, il presse le pas : un tour ne dure jamais plus que cela, en secondes. */
const TOUR_MAX = 45
/** Largeur du train, en part du plus grand côté du plan : en dessous, on ne le remarque plus. */
const GABARIT_MIN = 0.05

function place(p: PointDeTrajet): string {
  return `translate(${p.x.toFixed(1)} ${(-p.y).toFixed(1)}) rotate(${(-p.cap).toFixed(1)})`
}

export interface CouchesDuTrain {
  bas: ReactNode
  etages: ReactNode[]
  haut: ReactNode
}

/** Où le petit train d'un circuit a roulé en dernier : « On arrête » le reprend là (issue 1097). */
const dernieres = new Map<string, number>()
const cleDe = (circuit: Circuit, total: number) => `${circuit.id} ${total}`
export function positionDuTrain(circuit: Circuit, cat: Catalogue): number {
  return dernieres.get(cleDe(circuit, creerTrajet(circuit, cat).total)) ?? 0
}

/** Ce qu'il reste du tour au petit train parti de `depuis`, en millisecondes : deux secondes au moins, pour le voir rentrer. */
export function dureeDuTour(circuit: Circuit, cat: Catalogue, depuis = 0): number {
  const { total } = creerTrajet(circuit, cat)
  return Math.max(2000, ((total - depuis) / Math.max(ALLURE, total / TOUR_MAX)) * 1000)
}

/** Un circuit qui ne se referme pas n'a pas de tour à faire : le train s'y replierait sur lui-même. */
export function aUnTour(circuit: Circuit, cat: Catalogue): boolean {
  if (circuit.elements.length === 0) return false
  const { ecart } = tracer(circuit, cat)
  return ecart.distance <= 20 && ecart.angle <= 10
}

/**
 * Le petit train vu de dessus : le train choisi, avec autant de véhicules qu'en relief, à ses couleurs.
 * Il est dessiné une fois par couche (au sol, à chaque étage, par-dessus tout) : chaque véhicule ne se montre que
 * dans celle où il roule, pour passer sous les voies des étages au-dessus et sur celle qui le porte.
 * `etages` : les couches entre les deux, la première pour le 1er étage d'un circuit qui en a au moins deux.
 */
export function useTrainPlan(circuit: Circuit, cat: Catalogue, largeur: number, roule: boolean, gabaritMin = GABARIT_MIN, depuis = 0): CouchesDuTrain {
  const trajet = useMemo(() => creerTrajet(circuit, cat), [circuit, cat])
  const [modele] = useState(() => locomotive(lirePreferences().modele))
  const materiel = useMagasin((m) => m.materiel)
  const robe = useRobe()
  const suivent = useMemo(() => trainSurLaVoie(circuit, cat, materiel, modele.id).length - 1, [circuit, cat, materiel, modele])
  const distance = useRef(depuis)
  const couches = useRef<(SVGGElement | null)[]>([])
  /** La couche la plus haute : le dernier étage, et au moins la première. */
  const sommet = useMemo(() => Math.max(1, ...rangees(circuit, cat).map((o) => Math.ceil(o / 2))), [circuit, cat])

  const ferme = useMemo(() => aUnTour(circuit, cat), [circuit, cat])
  // Le train se dessine à la taille de la voie, mais jamais plus petit qu'un vingtième du plan : sur un
  // grand circuit, la voie devient un fil et un train à l'échelle ne se verrait plus.
  const gabarit = useMemo(() => {
    const e = emprise(circuit, cat, largeur)
    return Math.max(largeur, Math.max(e.largeur, e.profondeur) * gabaritMin)
  }, [circuit, cat, largeur, gabaritMin])
  const large = gabarit * 0.8
  // Longueur de chaque véhicule, et recul de son milieu par rapport au nez de la locomotive.
  const { longs, reculs } = useMemo(() => {
    const longs = [gabarit * 1.7, ...Array<number>(suivent).fill(gabarit * 1.45)]
    const reculs: number[] = []
    let nez = 0
    for (const l of longs) {
      reculs.push(nez + l / 2)
      nez += l + gabarit * 0.22
    }
    return { longs, reculs }
  }, [gabarit, suivent])

  useEffect(() => {
    const placer = () => {
      reculs.forEach((recul, i) => {
        const p = trajet.a(distance.current - recul, longs[i]! / 2)
        for (let k = 0; k <= sommet; k++) {
          const voiture = couches.current[k]?.children[i] as SVGGElement | undefined
          if (!voiture) continue
          voiture.setAttribute('transform', place(p))
          voiture.style.display = k === Math.min(p.etage, sommet) ? '' : 'none'
        }
      })
    }
    placer()
    if (!roule || trajet.total === 0 || !ferme) return
    const allure = Math.max(ALLURE, trajet.total / TOUR_MAX)
    let avant = 0
    let image = 0
    const pas = (t: number) => {
      // Un onglet revenu au premier plan ne fait pas bondir le train.
      distance.current = (distance.current + allure * Math.min(0.1, (t - avant) / 1000)) % trajet.total
      avant = t
      dernieres.set(cleDe(circuit, trajet.total), distance.current)
      placer()
      image = requestAnimationFrame(pas)
    }
    const partir = () => {
      if (image) return
      avant = performance.now()
      image = requestAnimationFrame(pas)
    }
    const arreter = () => {
      cancelAnimationFrame(image)
      image = 0
    }
    // Hors de l'écran, le train attend : pas de batterie dépensée pour un dessin qu'on ne voit pas.
    const dessin = couches.current[0]?.ownerSVGElement
    if (!dessin || typeof IntersectionObserver === 'undefined') {
      partir()
      return arreter
    }
    const veille = new IntersectionObserver((vus) => (vus.some((v) => v.isIntersecting) ? partir() : arreter()))
    veille.observe(dessin)
    return () => {
      veille.disconnect()
      arreter()
    }
  }, [circuit, trajet, roule, longs, reculs, ferme, sommet])

  if (trajet.total === 0 || !ferme) return { bas: null, etages: [], haut: null }

  const voitures = (k: number) => (
    <g
      key={`train${k}`}
      className="train-plan"
      data-couche={k === 0 ? 'bas' : k === sommet ? 'haut' : `etage-${k}`}
      data-roule={roule ? 'oui' : 'non'}
      aria-hidden="true"
      ref={(g) => {
        couches.current[k] = g
      }}
    >
      {reculs.map((recul, i) => {
        // Place de départ : dès l'affichage, l'effet remet chaque véhicule où le train en était.
        const p = trajet.a(depuis - recul, longs[i]! / 2)
        const l = longs[i]!
        const sienne = i === 0 ? modele.caisse : modele.wagons[(i - 1) % 2]!
        const teinte = sienne === modele.caisse ? (robe ?? sienne) : sienne
        return (
          <g key={i} data-voiture={i === 0 ? 'locomotive' : 'wagon'} transform={place(p)} style={{ display: k === Math.min(p.etage, sommet) ? undefined : 'none' }}>
            {/* Un liseré clair sous le contour sombre : le train se détache du bois comme du rouge du pont. */}
            <rect x={-l / 2} y={-large / 2} width={l} height={large} rx={large * 0.28} fill="none" stroke="#ffffff" strokeWidth={gabarit * 0.3} />
            <rect x={-l / 2} y={-large / 2} width={l} height={large} rx={large * 0.28} fill={teinte} stroke="#17251f" strokeWidth={gabarit * 0.11} />
            {i === 0 ? (
              <>
                <rect x={-l * 0.36} y={-large * 0.3} width={l * 0.4} height={large * 0.6} rx={large * 0.12} fill={modele.toit} stroke="#17251f" strokeWidth={gabarit * 0.05} />
                <circle cx={l * 0.36} r={large * 0.13} fill="#fff7c2" stroke="#17251f" strokeWidth={gabarit * 0.05} />
              </>
            ) : (
              <rect x={-l * 0.3} y={-large * 0.22} width={l * 0.6} height={large * 0.44} rx={large * 0.1} fill="#ffffff" fillOpacity={0.55} />
            )}
          </g>
        )
      })}
    </g>
  )
  return { bas: voitures(0), etages: Array.from({ length: sommet - 1 }, (_, i) => voitures(i + 1)), haut: voitures(sommet) }
}
