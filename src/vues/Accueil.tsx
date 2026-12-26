import { lazy, Suspense, useMemo, useState } from 'react'
import type { Circuit } from '../domaine/circuit'
import { decoder } from '../domaine/partage'
import { catalogue, indexer } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'
import { DessinLoco } from './DessinLoco'
import { Icone } from './Icone'

// three.js ne se charge qu'ici et dans la fiche d'un circuit.
const Vue3D = lazy(() => import('./Vue3D').then((m) => ({ default: m.Vue3D })))

/** Le circuit de démonstration : un huit avec son pont, qui se monte avec un coffret de 45 pièces. */
export const DEMONSTRATION: Circuit = { id: 'demonstration', nom: 'Le huit', elements: decoder('LCCCGGCGGCGGMLNDDCDDCDD') ?? [] }

/**
 * Le premier écran de qui n'a encore rien saisi : le nom, une phrase, et un train qui roule déjà.
 * Un enfant qui ne lit pas a de quoi regarder et conduire ; un parent comprend ce qu'on lui propose.
 */
export function Accueil() {
  const cotes = useMagasin((s) => s.cotes)
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const [dedans, setDedans] = useState(false)
  return (
    <div className="accueil">
      <p className="enseigne">
        <DessinLoco modele="electrique" visage />
        <span>TchouTchou</span>
      </p>
      <p className="chapo">Des idées de circuits pour vos rails en bois, à monter pour de vrai.</p>
      <div className="tapis">
        <Suspense fallback={<p className="avis">On pose les rails…</p>}>
          <Vue3D circuit={DEMONSTRATION} cat={cat} largeur={cotes.largeur} vue={dedans ? 'locomotive' : 'ensemble'} sonAuGeste />
        </Suspense>
      </div>
      <div className="actions">
        <button type="button" className="bouton grand" aria-pressed={dedans} onClick={() => setDedans((d) => !d)}>
          <Icone nom={dedans ? 'relief' : 'locomotive'} />
          {dedans ? 'Regarder le train d’en haut' : 'Monter dans la locomotive'}
        </button>
      </div>
    </div>
  )
}
