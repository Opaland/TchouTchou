import { useMemo } from 'react'
import { compteur, ranger } from '../domaine/montes'
import { catalogue, indexer } from '../domaine/pieces'
import type { Favori } from '../domaine/sauvegarde'
import { useMagasin } from '../etat/magasin'
import { Icone } from './Icone'
import { MarqueMonte } from './Monte'
import { Plan2D } from './Plan2D'

export function Favoris() {
  const { favoris, cotes, ouvrir, aller, basculerFavori } = useMagasin()
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const piles = useMemo(() => ranger(favoris), [favoris])

  const pile = (titre: string, contenu: Favori[]) =>
    contenu.length > 0 && (
      <>
        <h2>{titre}</h2>
        <ul className="idees" aria-label={titre}>
          {contenu.map(({ circuit, monte }) => (
            <li key={circuit.id} className="idee">
              <button type="button" className="apercu" onClick={() => ouvrir(circuit)} aria-label={`Ouvrir le circuit ${circuit.nom}`}>
                <Plan2D circuit={circuit} cat={cat} largeur={cotes.largeur} titre={`Plan du circuit ${circuit.nom}`} />
              </button>
              <div className="resume">
                <h3>{circuit.nom}</h3>
                <p>{circuit.elements.length} rails</p>
                {monte && <MarqueMonte monte={monte} />}
              </div>
              <button type="button" className="coeur" aria-pressed aria-label={`Ne plus garder le circuit ${circuit.nom}`} onClick={() => basculerFavori(circuit)}>
                Ne plus garder
              </button>
            </li>
          ))}
        </ul>
      </>
    )

  return (
    <section className="page">
      <h1>Mes circuits</h1>
      {favoris.length === 0 ? (
        <>
          <p className="avis">Aucun circuit gardé pour l’instant. Touchez « Garder » sur un circuit qui vous plaît.</p>
          <button type="button" className="bouton principal" onClick={() => aller('idees')}>
            Voir les idées
          </button>
        </>
      ) : (
        <>
          <p className="chapo bilan-montes">
            <Icone nom="drapeau" />
            {compteur(favoris)}
          </p>
          {pile('À monter', piles.aMonter)}
          {pile('Déjà montés', piles.montes)}
        </>
      )}
    </section>
  )
}
