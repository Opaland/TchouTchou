/** Les niveaux au menu : un chemin de rails qui serpente d'une table à l'autre, et un train là où l'on en est. */
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import type { Catalogue } from '../../domaine/circuit'
import { NIVEAUX } from '../domaine/niveaux'
import { niveauCourant, ouvert, type Etoiles } from '../progression'
import { useJeuTranquille } from '../../etat/jeuTranquille'
import { gainVoix, dire } from '../../etat/voix'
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
  const tranquille = useJeuTranquille()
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
    const attente = requestAnimationFrame(() => {
      ici.current?.scrollIntoView({ block: 'nearest' })
      // Le titre qui avait le focus est parti vers le haut : au clavier, on repart du niveau à jouer.
      const la = document.activeElement
      if (la?.tagName === 'H1' && la.getBoundingClientRect().bottom <= 0) ici.current?.querySelector('button')?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(attente)
  }, [viser, arrivee])

  // Une table fermée répond : elle dit laquelle réussir d'abord, sur elle-même et à voix haute.
  const [ferme, setFerme] = useState<number | null>(null)
  useEffect(() => {
    if (ferme === null) return
    const t = setTimeout(() => setFerme(null), 5000)
    return () => clearTimeout(t)
  }, [ferme])
  const refuser = (i: number) => {
    setFerme(i)
    dire(`D’abord, réussis le niveau ${courant + 1}.`, gainVoix())
  }

  return (
    <div className="jeu-chemin">
      <ol className="jeu-niveaux">
        {NIVEAUX.map((n, i) => {
          const acces = ouvert(ids, etoiles, i, recus)
          const e = etoiles[n.id] ?? 0
          return (
            <li key={n.id} ref={i === courant ? ici : undefined} className={e > 0 ? 'fait' : undefined} style={{ '--rang': Math.floor(i / 2) + 1 } as CSSProperties}>
              <button type="button" aria-disabled={!acces || undefined} className={ferme === i && !acces ? 'secoue' : undefined} aria-current={i === courant ? 'step' : undefined} onClick={() => (acces ? choisir(i) : refuser(i))} aria-label={`Niveau ${i + 1}, ${n.nom}${!acces ? ', fermé' : tranquille ? '' : `, ${e} étoiles sur 3`}`}>
                <b>{i + 1}</b>
                <Vignette niveau={n} cat={cat} roule={i !== courant ? null : calme ? 'pose' : 'anime'} />
                {ferme === i && !acces ? <span role="alert">D’abord le niveau {courant + 1} !</span> : <span>{n.nom}</span>}
                {/* Fermé, il n’y a pas d’étoiles à montrer : le cadenas prend leur ligne, et ne cache rien de la table. */}
                {!acces ? <Cadenas /> : !tranquille && <span className="jeu-etoiles">{'★'.repeat(e)}<span>{'☆'.repeat(3 - e)}</span></span>}
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
