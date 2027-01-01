import '../styles/plateau.css'
import type { ReactNode, RefObject } from 'react'
import type { Catalogue } from '../domaine/circuit'
import { dansLOrdre, type Inventaire } from '../domaine/pieces'
import { Icone } from './Icone'
import { Picto } from './Picto'
import { typo } from './typo'

/** Avant la première pièce (issue 63) : sortir juste les pièces du circuit, chacune avec son dessin et son nombre. */
export function PlateauPret({ pieces, cat, titre, apres, pret }: { pieces: Inventaire; cat: Catalogue; titre: RefObject<HTMLHeadingElement | null>; apres?: ReactNode; pret: (instant: number) => void }) {
  return (
    <>
      <h1 ref={titre} tabIndex={-1}>
        Prépare ton plateau
      </h1>
      <ul className="plateau" aria-label="Les pièces du plateau">
        {dansLOrdre(pieces).map(([id, q]) => (
          <li key={id}>
            <Picto id={id} />
            <strong>× {q}</strong>
            <span>{cat.get(id)?.nom ?? id}</span>
          </li>
        ))}
      </ul>
      {/* Sous les pièces : à très grand texte, ce sont elles qu'on voit d'abord. */}
      <p className="plateau-consigne">{typo('Sors juste ces pièces. À la fin, il ne doit rien rester.')}</p>
      <div className="plateau-pret">
        <button type="button" className="bouton principal" onClick={(e) => pret(e.timeStamp)}>
          <Icone nom="pose" />
          Mon plateau est prêt
        </button>
      </div>
      {apres}
    </>
  )
}
