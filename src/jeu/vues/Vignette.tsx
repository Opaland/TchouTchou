/** La table d'un niveau en petit : ses rails, ses gares, et au niveau à jouer un train qui en fait le tour. */
import { useEffect, useMemo, useRef } from 'react'
import type { Catalogue } from '../../domaine/circuit'
import { creerPartie, type Niveau } from '../domaine/partie'
import { poseSur } from '../domaine/reseau'
import { poseDuTrain } from '../domaine/trains'
import { cadre, grandeBoucle, trace } from '../domaine/vignette'
import { DESSINS } from './Forme'

/** Millimètres par seconde : un tour se suit des yeux. */
const ALLURE = 260
/** Au menu laissé ouvert, le petit train s'arrête au bout de ce temps, en millisecondes : le téléphone se repose. */
const REPOS = 30_000
/** Entre le milieu de la locomotive et celui du wagon. */
const ATTELAGE = 250

function Vehicule({ couleur, loco }: { couleur: string; loco: boolean }) {
  return (
    <g fill={couleur} stroke="#17251f" strokeWidth="18" strokeLinejoin="round">
      <rect x="-105" y="-70" width="210" height="140" rx={loco ? 60 : 24} />
      {loco && <circle cx="40" cy="0" r="34" fill="#fbf1d8" />}
    </g>
  )
}

export function Vignette({ niveau, cat, roule, marge = 130 }: { niveau: Niveau; cat: Catalogue; roule: 'anime' | 'pose' | null; marge?: number }) {
  const dessin = useRef<SVGSVGElement>(null)
  // Il repart au premier geste, et ne roule pas non plus hors de l'écran.
  useEffect(() => {
    const svg = dessin.current
    if (roule !== 'anime' || !svg?.pauseAnimations) return
    let attente = 0
    let vu = true
    const arreter = () => svg.pauseAnimations()
    const repartir = () => {
      window.clearTimeout(attente)
      if (!vu) return
      if (svg.animationsPaused()) svg.unpauseAnimations()
      attente = window.setTimeout(arreter, REPOS)
    }
    const guet = new IntersectionObserver(([e]) => {
      vu = e!.isIntersecting
      if (vu) repartir()
      else arreter()
    })
    guet.observe(svg)
    const gestes = ['pointerdown', 'keydown', 'scroll'] as const
    for (const g of gestes) window.addEventListener(g, repartir, { capture: true, passive: true })
    return () => {
      window.clearTimeout(attente)
      guet.disconnect()
      for (const g of gestes) window.removeEventListener(g, repartir, { capture: true })
    }
  }, [roule])
  // La partie telle qu'elle commence : ses trains sont posés sur la voie comme au jeu.
  const { reseau, rames } = useMemo(() => creerPartie(niveau, cat), [niveau, cat])
  const voies = [...reseau.segments.keys()]
  const boucle = grandeBoucle(niveau.reseau)
  const chemin = trace(reseau, boucle)
  const duree = boucle.reduce((s, id) => s + reseau.segments.get(id)!.longueur, 0) / ALLURE
  const train = niveau.trains[0]!
  const rails = voies.map((id) => trace(reseau, [id])).join('')
  return (
    <svg ref={dessin} className="jeu-vignette" viewBox={cadre(reseau, marge)} aria-hidden="true">
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={rails} stroke="#8a6436" strokeWidth="100" />
        <path d={rails} stroke="#f0d29a" strokeWidth="72" />
        <path d={rails} stroke="#9c7440" strokeWidth="16" />
      </g>
      {niveau.gares.map((g) => {
        const p = poseSur(reseau.segments.get(g.seg)!, g.s)
        return (
          <g key={g.id} className="jeu-gare" transform={`translate(${p.x} ${p.y}) scale(8.8) translate(-12 -12)`} fill={g.couleur} stroke="#17251f" strokeWidth="1.8" strokeLinejoin="round">
            {DESSINS[g.forme]}
          </g>
        )
      })}
      {/* Les autres trains, à leur place du départ : deux tables aux mêmes rails ne se confondent pas. */}
      {rames
        .slice(1)
        // Pendant que le petit train roule, on ôte de son tour ceux qu'il traverserait.
        .filter((r) => roule !== 'anime' || !r.chemin.some((t) => boucle.includes(t.seg)))
        .flatMap((r) =>
          r.vehicules.map((genre, rang) => {
            const p = poseDuTrain(reseau, r, 105 + rang * ATTELAGE)
            return (
              <g key={`${r.id}-${rang}`} className="jeu-autre-train" transform={`translate(${p.x} ${p.y}) rotate(${p.cap})`}>
                <Vehicule couleur={r.couleur} loco={genre === 'locomotive'} />
              </g>
            )
          }),
        )}
      {roule &&
        train.vehicules.map((genre, rang) => {
          // Posé : là où le train attend au début de la partie. Animé : le wagon suit la locomotive d'un attelage.
          const p = poseDuTrain(reseau, rames[0]!, 105 + rang * ATTELAGE)
          return (
            <g key={`${roule}-${rang}`} className="jeu-petit-train" transform={roule === 'pose' ? `translate(${p.x} ${p.y}) rotate(${p.cap})` : undefined}>
              <Vehicule couleur={train.couleur} loco={genre === 'locomotive'} />
              {roule === 'anime' && <animateMotion path={chemin} dur={`${duree}s`} begin={`-${rang === 0 ? 0 : duree - (rang * ATTELAGE) / ALLURE}s`} rotate="auto" repeatCount="indefinite" />}
            </g>
          )
        })}
    </svg>
  )
}
