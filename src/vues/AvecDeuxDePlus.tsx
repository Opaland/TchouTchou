import { useEffect, useMemo, useState } from 'react'
import { aEcarter } from '../domaine/montes'
import type { Piece } from '../domaine/piece'
import { additionner, catalogue, indexer, type Cotes, type Inventaire } from '../domaine/pieces'
import { renfort, type Renfort } from '../domaine/renfort'
import { useMagasin } from '../etat/magasin'
import type { Demande, Reponse } from '../solveur.worker'
import { Icone } from './Icone'
import { combien } from './JeVeux'
import { Picto } from './Picto'
import { Plan2D } from './Plan2D'
import { typo } from './typo'

/**
 * La caisse a presque tout donné : quelles pièces, deux au plus, ouvriraient de nouveaux
 * circuits, avec un exemple. On ne dit rien tant qu'on ne sait pas, ni si rien n'y change.
 */
export function AvecDeuxDePlus({ inventaire, cotes, piece, apresAjout }: { inventaire: Inventaire; cotes: Cotes; piece: Piece | null; apresAjout: (pieces: string) => void }) {
  const { ouvrir, ajouter } = useMagasin()
  const [trouve, setTrouve] = useState<Renfort | null>(null)
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  useEffect(() => {
    const { dejaVus, favoris } = useMagasin.getState()
    const options = { essais: 800, largeur: cotes.largeur, piece: piece ?? undefined, dejaVus: aEcarter(dejaVus, favoris) }
    const secours = () => setTrouve(renfort(inventaire, cat, options))
    let w: Worker | null = null
    try {
      w = new Worker(new URL('../solveur.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (e: MessageEvent<Reponse>) => setTrouve(e.data.resultat as Renfort | null)
      w.onerror = secours
      w.postMessage({ numero: 0, inventaire, cotes, options: { ...options, graine: 1, nombre: 1 }, renfort: true } satisfies Demande)
    } catch {
      secours()
    }
    return () => w?.terminate()
  }, [inventaire, cotes, piece, cat])

  if (!trouve) return null
  const pieces = Object.entries(trouve.ajout).map(([id, n]) => combien(id, n)).join(' et ')
  const { circuit, etiquette } = trouve.exemple
  const avec = additionner(inventaire, trouve.ajout)
  return (
    <section className="renfort" aria-labelledby="titre-renfort">
      <div className="apercu">
        <Plan2D circuit={circuit} cat={cat} largeur={cotes.largeur} titre={`Plan du circuit ${etiquette}`} vignette caisse={avec} />
      </div>
      <div className="resume">
        <h2 id="titre-renfort">{typo(`Avec ${pieces} de plus`)}</h2>
        {/* Une image par pièce à trouver : de quoi la chercher sans lire. */}
        <div className="en-plus" aria-hidden="true">
          {Object.entries(trouve.ajout).flatMap(([id, n]) => Array.from({ length: n }, (_, i) => <Picto key={`${id}${i}`} id={id} />))}
        </div>
        <p>{typo(trouve.nouveaux > 1 ? `Au moins ${trouve.nouveaux} circuits nouveaux. En voici un.` : 'Ce circuit nouveau devient possible.')}</p>
        <div className="actions">
          <button type="button" className="bouton" onClick={() => ouvrir(circuit)}>
            <Icone nom="plan" />
            Voir ce circuit
          </button>
          <button
            type="button"
            className="bouton"
            onClick={() => {
              ajouter(trouve.ajout)
              apresAjout(pieces)
            }}
          >
            <Icone nom="caisse" />
            Je les ai : les ajouter
          </button>
        </div>
      </div>
    </section>
  )
}
