import { useEffect, useRef } from 'react'
import { aLaPlaceDe, type Remplacement } from '../domaine/remplacer'
import { Icone } from './Icone'
import { Picto } from './Picto'
import { direRails } from './rails'
import { typo } from './typo'
import '../styles/remplacer.css'

interface Props {
  propositions: Remplacement[]
  /** Le rail surligné sur le plan : son début et sa fin, exclue. */
  bloc: readonly [number, number]
  choisir: (r: Remplacement) => void
  fermer: () => void
}

/** « Remplace ce rail par… » (issue 67) : les échanges qui laissent la boucle fermée, avec la caisse. */
export function RemplacerRail({ propositions, bloc, choisir, fermer }: Props) {
  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => titre.current?.focus(), [])
  return (
    <section className="remplacer" aria-labelledby="remplacer-titre">
      <h2 id="remplacer-titre" ref={titre} tabIndex={-1}>
        {typo('Remplacer par…')}
      </h2>
      <ul>
        {propositions.map((r) => (
          <li key={r.cle}>
            <button type="button" className="remplacer-choix" onClick={() => choisir(r)}>
              <span className="remplacer-images" aria-hidden="true">
                {r.pieces.map((e, i) => (
                  <Picto key={i} id={e.piece} sens={e.sens} />
                ))}
              </span>
              <strong>{r.pont ? 'Un pont' : direRails(r.pieces)}</strong>
              <span>{aLaPlaceDe(r, bloc)}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="bouton remplacer-fermer" onClick={fermer}>
        <Icone nom="retour" />
        Revenir aux pièces
      </button>
    </section>
  )
}
