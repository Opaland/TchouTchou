/** Les niveaux au menu : un chemin de rails qui serpente d'une table à l'autre, et un train là où l'on en est. */
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import type { Catalogue } from '../../domaine/circuit'
import { NIVEAUX } from '../domaine/niveaux'
import { niveauCourant, ouvert, type Etoiles } from '../progression'
import { Vignette } from './Vignette'
import '../menu.css'

const CALME = '(prefers-reduced-motion: reduce)'
const guetter = (changer: () => void) => {
  const guet = window.matchMedia(CALME)
  guet.addEventListener('change', changer)
  return () => guet.removeEventListener('change', changer)
}
const estCalme = () => window.matchMedia(CALME).matches

function Cadenas() {
  return (
    <svg className="jeu-cadenas" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#17251f" strokeWidth="2.4" strokeLinecap="round">
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      <rect x="5" y="11" width="14" height="10" rx="2.5" fill="#fbf1d8" />
      <path d="M12 15v2" />
    </svg>
  )
}

export function CheminNiveaux({ cat, etoiles, recus, choisir, viser }: { cat: Catalogue; etoiles: Etoiles; recus: readonly string[]; choisir: (i: number) => void; viser: boolean }) {
  const calme = useSyncExternalStore(guetter, estCalme)
  const ids = NIVEAUX.map((n) => n.id)
  const courant = niveauCourant(ids, etoiles)
  const ici = useRef<HTMLLIElement>(null)
  // Revenu d'une partie, on retrouve son train sans chercher. Après le titre, qui prend le focus.
  // Seulement à l'arrivée : changer de joueur au menu ne doit pas emporter son animal hors de l'écran.
  const [arrivee] = useState(courant)
  useEffect(() => {
    // Rien à chercher pour qui n’a encore rien réussi : défiler lui cacherait « Retour » et le titre.
    if (!viser || arrivee === 0) return
    const attente = requestAnimationFrame(() => ici.current?.scrollIntoView({ block: 'nearest' }))
    return () => cancelAnimationFrame(attente)
  }, [viser, arrivee])

  return (
    <div className="jeu-chemin">
      <ol className="jeu-niveaux">
        {NIVEAUX.map((n, i) => {
          const acces = ouvert(ids, etoiles, i, recus)
          const e = etoiles[n.id] ?? 0
          return (
            <li key={n.id} ref={i === courant ? ici : undefined} className={e > 0 ? 'fait' : undefined} style={{ '--rang': Math.floor(i / 2) + 1 } as CSSProperties}>
              <button type="button" disabled={!acces} aria-current={i === courant ? 'step' : undefined} onClick={() => choisir(i)} aria-label={`Niveau ${i + 1}, ${n.nom}${acces ? `, ${e} étoiles sur 3` : ', fermé'}`}>
                <b>{i + 1}</b>
                <Vignette niveau={n} cat={cat} roule={i !== courant ? null : calme ? 'pose' : 'anime'} />
                <span>{n.nom}</span>
                {/* Fermé, il n’y a pas d’étoiles à montrer : le cadenas prend leur ligne, et ne cache rien de la table. */}
                {acces ? <span className="jeu-etoiles">{'★'.repeat(e)}<span>{'☆'.repeat(3 - e)}</span></span> : <Cadenas />}
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
