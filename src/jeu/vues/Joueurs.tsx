/** Qui joue ? Un gros animal par joueur : un enfant qui ne lit pas retrouve le sien. */
import { JOUEURS, type Joueur } from '../progression'

export function Joueurs({ joueur, choisir }: { joueur: Joueur; choisir: (j: Joueur) => void }) {
  return (
    <div className="jeu-joueurs" role="group" aria-label="Qui joue ?">
      {JOUEURS.map((j) => (
        <button key={j.id} type="button" aria-label={j.nom} aria-pressed={j.id === joueur} onClick={() => choisir(j.id)}>
          {j.dessin}
        </button>
      ))}
    </div>
  )
}
