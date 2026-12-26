import { lazy, Suspense, useMemo, useState } from 'react'
import { compter, emprise, piliersRequis, type Circuit } from '../domaine/circuit'
import { catalogue, indexer } from '../domaine/pieces'
import { niveaux } from '../domaine/relief'
import { manquantes, restantes } from '../domaine/validation'
import { useMagasin } from '../etat/magasin'
import { cm } from './Idees'
import { Montage } from './Montage'
import { Partage } from './Partage'
import { Picto } from './Picto'
import { Legende, Plan2D } from './Plan2D'

// three.js ne se charge qu'à la première vue en relief.
const Vue3D = lazy(() => import('./Vue3D').then((m) => ({ default: m.Vue3D })))

type Mode = 'plan' | 'ensemble' | 'locomotive'
const MODES: Array<{ id: Mode; nom: string }> = [
  { id: 'plan', nom: 'Plan' },
  { id: 'ensemble', nom: 'En relief' },
  { id: 'locomotive', nom: 'Dans la locomotive' },
]

export function FicheCircuit({ circuit }: { circuit: Circuit }) {
  const { cotes, inventaire, favoris, basculerFavori, ouvrir } = useMagasin()
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const [mode, setMode] = useState<Mode>('plan')
  const [montage, setMontage] = useState(false)
  const aime = favoris.some((f) => f.circuit.id === circuit.id)

  const infos = useMemo(() => {
    const besoin = compter(circuit)
    const piliers = piliersRequis(circuit, cat)
    if (piliers > 0) besoin['pilier'] = piliers
    return {
      besoin,
      total: Object.values(besoin).reduce((s, q) => s + q, 0),
      taille: emprise(circuit, cat, cotes.largeur),
      manque: manquantes(circuit, cat, inventaire),
      reste: restantes(circuit, cat, inventaire),
      presents: new Set<string>(niveaux(circuit, cat)),
    }
  }, [circuit, cat, cotes.largeur, inventaire])

  const liste = (inv: Record<string, number>) => (
    <ul className="liste-pieces">
      {Object.entries(inv).map(([id, q]) => (
        <li key={id}>
          <Picto id={id} />
          <strong>{q}</strong> {cat.get(id)?.nom ?? id}
        </li>
      ))}
    </ul>
  )
  const manque = Object.keys(infos.manque).length > 0
  if (montage) return <Montage circuit={circuit} fermer={() => setMontage(false)} />

  return (
    <section className="page fiche">
      <button type="button" className="retour" onClick={() => ouvrir(null)}>
        Retour aux circuits
      </button>
      <h1>{circuit.nom}</h1>
      <p className="chapo">
        {infos.total} pièces, {cm(infos.taille.largeur)} sur {cm(infos.taille.profondeur)} au sol.
      </p>

      <div className="modes" role="tablist" aria-label="Façon de voir le circuit">
        {MODES.map((m) => (
          <button key={m.id} type="button" role="tab" aria-selected={mode === m.id} onClick={() => setMode(m.id)}>
            {m.nom}
          </button>
        ))}
      </div>

      <div className="tapis">
        {mode === 'plan' ? (
          <Plan2D circuit={circuit} cat={cat} largeur={cotes.largeur} titre={`Plan du circuit ${circuit.nom}`} />
        ) : (
          <Suspense fallback={<p className="avis">On pose les rails…</p>}>
            <Vue3D circuit={circuit} cat={cat} largeur={cotes.largeur} vue={mode} />
          </Suspense>
        )}
      </div>
      <Legende presents={infos.presents} />

      {manque && (
        <div className="avis alerte" role="status">
          <h2>Il manque des pièces dans la caisse</h2>
          {liste(infos.manque)}
        </div>
      )}

      <h2>Les pièces à sortir</h2>
      {liste(infos.besoin)}

      {!manque && Object.keys(infos.reste).length > 0 && (
        <>
          <h2>Ce qui reste dans la caisse</h2>
          {liste(infos.reste)}
        </>
      )}

      <div className="actions">
        <button type="button" className="bouton principal" onClick={() => setMontage(true)}>
          Monter ce circuit
        </button>
        <button type="button" className="bouton" aria-pressed={aime} onClick={() => basculerFavori(circuit)}>
          {aime ? 'Retirer des favoris' : 'Garder ce circuit'}
        </button>
      </div>
      <Partage circuit={circuit} />
    </section>
  )
}
