/** Le tableau des joueurs de cet appareil, niveau par niveau. Rien ne part ailleurs. */
import type { Niveau } from '../domaine/partie'
import { JOUEURS, lireJeu, type Joueur } from '../progression'
import { Etoiles } from './Etoiles'

export function Scores({ niveaux, joueur }: { niveaux: Niveau[]; joueur: Joueur }) {
  const jeu = lireJeu()
  // Celui qui joue, et ceux qui ont déjà des étoiles.
  const colonnes = JOUEURS.filter((j) => j.id === joueur || jeu[j.id])
  return (
    <details className="jeu-scores">
      <summary><span aria-hidden="true">🏆</span> Scores</summary>
      <div>
        <table aria-label="Les étoiles de chaque joueur">
          <thead>
            <tr>
              <th scope="col">Niveau</th>
              {colonnes.map((j) => (
                <th key={j.id} scope="col">
                  <span role="img" aria-label={j.nom}>{j.dessin}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {niveaux.map((n, i) => (
              <tr key={n.id}>
                <th scope="row" aria-label={`${i + 1}, ${n.nom}`}>{i + 1}</th>
                {colonnes.map((j) => (
                  <td key={j.id}><Etoiles n={jeu[j.id]?.[n.id] ?? 0} label={j.nom} /></td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              {colonnes.map((j) => (
                <td key={j.id}>{niveaux.reduce((s, n) => s + (jeu[j.id]?.[n.id] ?? 0), 0)} ★</td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="note">Pour remettre des étoiles à zéro : « Réglages », avec un adulte.</p>
    </details>
  )
}
