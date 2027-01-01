import { useEffect, useRef } from 'react'
import { echantillonner, type Catalogue, type Circuit, type Point } from '../domaine/circuit'
import { branches } from '../domaine/decor'
import type { VoieDeGarage as Voie } from '../domaine/garage'
import { useRetour } from '../etat/retour'
import { Icone } from './Icone'
import { Picto } from './Picto'
import { typo } from './typo'
import '../styles/garage.css'

const trace = (points: readonly Point[]) => points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${(-p.y).toFixed(1)}`).join('')

/** Le circuit en pâle, la voie de garage en couleur, un numéro par rail : le même que dans la liste dessous. */
function Dessin({ circuit, cat, largeur, voie }: { circuit: Circuit; cat: Catalogue; largeur: number; voie: Voie }) {
  const tour = echantillonner(circuit, cat, largeur * 0.6)
  const fourches = branches(circuit, cat)
  const m = largeur * 1.5
  const cadre = (points: ReadonlyArray<{ x: number; y: number }>) => {
    const xs = points.map((p) => p.x)
    const ys = points.map((p) => -p.y)
    const [x, y] = [Math.min(...xs) - m, Math.min(...ys) - m]
    return { x, y, l: Math.max(...xs) + m - x, h: Math.max(...ys) + m - y }
  }
  const tout = [...tour, ...fourches, ...voie.points]
  const nu = cadre(tout)
  // Des numéros d'au moins 22 points, même dans le plus petit dessin (environ 280 × 170). Posés à côté de la voie, d'un
  // côté puis de l'autre, ils ne se recouvrent pas, même sur des rails courts.
  const r = Math.min(140, Math.max(largeur * 0.9, 11 * Math.max(nu.l / 280, nu.h / 170)))
  const fourche = fourches.filter((p) => p.element === voie.aiguillage)
  const numeros = voie.elements.map((_, i) => {
    const p = voie.points.filter((q) => q.element === i)
    const milieu = p[Math.floor(p.length / 2)]!
    const cote = (milieu.cap + (i % 2 ? -90 : 90)) * (Math.PI / 180)
    return { x: milieu.x + Math.cos(cote) * r * 1.25, y: milieu.y + Math.sin(cote) * r * 1.25 }
  })
  const { x, y, l, h } = cadre([...tout, ...numeros])
  return (
    <svg className="dessin-garage" viewBox={`${x} ${y} ${l} ${h}`} role="img" aria-label="Le circuit et sa voie de garage">
      <g fill="none" strokeWidth={largeur} strokeLinejoin="round">
        <path d={`${trace(tour)}Z`} stroke="#d9b98a" />
        <path data-garage d={trace([...fourche, ...voie.points])} stroke="#2a5fb0" />
      </g>
      {numeros.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${-p.y})`}>
          <circle r={r} fill="#fff" stroke="#2a5fb0" strokeWidth={r * 0.16} />
          <text textAnchor="middle" dominantBaseline="central" fontSize={r * 1.35} fontWeight={700}>
            {i + 1}
          </text>
        </g>
      ))}
    </svg>
  )
}

/** Un écran à part, comme « Décorer » : le dessin et les rails à sortir se voient ensemble. */
export function VoieDeGarage({ circuit, cat, largeur, voie, fermer }: { circuit: Circuit; cat: Catalogue; largeur: number; voie: Voie; fermer: () => void }) {
  const titre = useRef<HTMLHeadingElement>(null)
  useRetour(true, fermer)
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
  }, [])
  const cote = voie.cote === 'gauche' ? 'à gauche' : 'à droite'
  return (
    <section className="page ecran-garage">
      <button type="button" className="retour" onClick={fermer}>
        <Icone nom="retour" />
        Retour au circuit
      </button>
      <h1 ref={titre} tabIndex={-1}>
        Voie de garage
      </h1>
      <div className="garage-corps">
        <Dessin circuit={circuit} cat={cat} largeur={largeur} voie={voie} />
        <div>
          <p>{typo(`Posez à la sortie libre de l’aiguillage ${cote} :`)}</p>
          <ol className="garage-rails" aria-label="Les rails à poser, dans l’ordre">
            {voie.elements.map((e, i) => (
              <li key={i}>
                <span className="garage-numero" aria-hidden="true">
                  {i + 1}
                </span>
                <Picto id={e.piece} />
                <span className="garage-nom">
                  {cat.get(e.piece)?.nom ?? e.piece}
                  {e.piece === 'courbe-grande' && `, qui tourne ${e.sens === 1 ? 'à gauche' : 'à droite'}`}
                  {e.piece === 'rampe' && `, ${voie.appui === 'pilier' ? 'un pilier' : 'le tunnel'} au bout`}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <p className="note">{typo('La rampe du bout remplace le butoir : garez les wagons sur le rail juste avant. Elle dépasse du circuit : vérifiez qu’elle a la place.')}</p>
      <p className="note">{typo('La sortie de l’aiguillage n’a pas été mesurée : la vôtre peut partir un peu autrement.')}</p>
    </section>
  )
}
