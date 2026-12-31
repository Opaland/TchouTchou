import '../styles/parents.css'
import { useMemo } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { phrasesDesParents } from '../domaine/parents'
import { typo } from './typo'

/** Pour l'adulte à côté de l'enfant : trois phrases à dire, repliées tant qu'on ne les demande pas. */
export function CoinParents({ circuit, cat, largeur }: { circuit: Circuit; cat: Catalogue; largeur: number }) {
  const phrases = useMemo(() => phrasesDesParents(circuit, cat, largeur), [circuit, cat, largeur])
  if (phrases.length === 0) return null
  return (
    <details className="parents">
      <summary>{typo('Pour l’adulte : quoi dire pendant le montage')}</summary>
      <ul className="parents-phrases">
        {phrases.map(({ geste, phrase, reponse }) => (
          <li key={phrase}>
            <p>
              {typo(`${geste} : `)}
              <strong>{typo(`« ${phrase} »`)}</strong>
            </p>
            <p className="parents-reponse">{typo(`Réponse : ${reponse}.`)}</p>
          </li>
        ))}
      </ul>
    </details>
  )
}
