import { useMemo } from 'react'
import { catalogue, indexer } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'
import { BoutonInventer } from './BoutonInventer'
import { Plan2D } from './Plan2D'

export function Favoris() {
  const { favoris, cotes, ouvrir, aller, basculerFavori } = useMagasin()
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  return (
    <section className="page">
      <h1>Mes circuits</h1>
      {favoris.length === 0 ? (
        <>
          <p className="avis">Aucun circuit gardé pour l’instant. Touchez « Garder » sur un circuit qui vous plaît, ou inventez le vôtre.</p>
          <div className="actions">
            <button type="button" className="bouton principal" onClick={() => aller('idees')}>
              Voir les idées
            </button>
            <BoutonInventer />
          </div>
        </>
      ) : (
        <>
        {/* En tête de liste : on n'a pas à défiler tous ses circuits pour en inventer un autre. */}
        <div className="actions entree-atelier">
          <BoutonInventer />
        </div>
        <ul className="idees">
          {favoris.map(({ circuit }) => (
            <li key={circuit.id} className="idee">
              <button type="button" className="apercu" onClick={() => ouvrir(circuit)} aria-label={`Ouvrir le circuit ${circuit.nom}`}>
                <Plan2D circuit={circuit} cat={cat} largeur={cotes.largeur} titre={`Plan du circuit ${circuit.nom}`} />
              </button>
              <div className="resume">
                <h2>{circuit.nom}</h2>
                <p>{circuit.elements.length} rails</p>
              </div>
              <button type="button" className="coeur" aria-pressed aria-label={`Ne plus garder le circuit ${circuit.nom}`} onClick={() => basculerFavori(circuit)}>
                Ne plus garder
              </button>
            </li>
          ))}
        </ul>
        </>
      )}
    </section>
  )
}
