import { useMemo } from 'react'
import type { Circuit } from '../domaine/circuit'
import { catalogue, indexer } from '../domaine/pieces'
import { decoder, signature } from '../domaine/solveur'
import { useMagasin } from '../etat/magasin'
import { Plan2D } from './Plan2D'

export function Favoris() {
  const { favoris, faits, cotes, ouvrir, aller, basculerFavori, basculerFait } = useMagasin()
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const montes = useMemo(() => new Set(faits.map((f) => f.cle)), [faits])
  // Les circuits gardés d'abord ; puis ceux qu'on a montés sans les garder, du plus récent au plus ancien.
  const gardes = useMemo(() => favoris.map(({ circuit }) => ({ circuit, cle: signature(circuit) })), [favoris])
  const autres = useMemo(() => {
    const dejaLa = new Set(gardes.map((g) => g.cle))
    return faits
      .filter((f) => !dejaLa.has(f.cle))
      .map((f) => ({ circuit: decoder(f.cle, f.nom), cle: f.cle }))
      .reverse()
  }, [faits, gardes])

  const carte = ({ circuit, cle }: { circuit: Circuit; cle: string }, garde: boolean) => (
    <li key={cle} className="idee" data-signature={cle}>
      <button type="button" className="apercu" onClick={() => ouvrir(circuit)} aria-label={`Ouvrir le circuit ${circuit.nom}`}>
        <Plan2D circuit={circuit} cat={cat} largeur={cotes.largeur} titre={`Plan du circuit ${circuit.nom}`} />
      </button>
      <div className="resume">
        <h2>{circuit.nom}</h2>
        <p>{circuit.elements.length} rails</p>
        {montes.has(cle) && <span className="marque monte">Déjà monté</span>}
      </div>
      {garde ? (
        <button type="button" className="coeur" aria-pressed aria-label={`Ne plus garder le circuit ${circuit.nom}`} onClick={() => basculerFavori(circuit)}>
          Ne plus garder
        </button>
      ) : (
        <button type="button" className="coeur" aria-label={`Retirer le circuit ${circuit.nom} des circuits montés`} onClick={() => basculerFait(circuit)}>
          Pas encore monté
        </button>
      )}
    </li>
  )

  return (
    <section className="page">
      <h1>Mes circuits</h1>
      {gardes.length === 0 && (
        <>
          <p className="avis">Aucun circuit gardé pour l’instant. Touchez « Garder » sur un circuit qui vous plaît.</p>
          <button type="button" className="bouton principal" onClick={() => aller('idees')}>
            Voir les idées
          </button>
        </>
      )}
      {gardes.length > 0 && <ul className="idees">{gardes.map((g) => carte(g, true))}</ul>}
      {autres.length > 0 && (
        <>
          <h2>Déjà montés</h2>
          <ul className="idees">{autres.map((a) => carte(a, false))}</ul>
        </>
      )}
    </section>
  )
}
