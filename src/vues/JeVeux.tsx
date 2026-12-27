import { useState } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { contient, demandables, maximum, type Voulu } from '../domaine/demande'
import { RANGEMENT, type Inventaire } from '../domaine/pieces'
import type { Cause } from '../domaine/solveur'
import { useMagasin } from '../etat/magasin'
import { Picto } from './Picto'
import { typo } from './typo'

/** Le nom de chaque sorte dans une phrase : « 1 tunnel », « 5 tunnels ». */
const SORTES: Record<string, [string, string]> = {
  'droite-longue': ['droite longue', 'droites longues'],
  'droite-courte': ['droite courte', 'droites courtes'],
  'droite-108': ['petite droite', 'petites droites'],
  'droite-72': ['très petite droite', 'très petites droites'],
  'droite-54-trous': ['mini-droite à deux creux', 'mini-droites à deux creux'],
  'droite-54-tenons': ['mini-droite à deux boutons', 'mini-droites à deux boutons'],
  'courbe-grande': ['grande courbe', 'grandes courbes'],
  'courbe-petite': ['petite courbe', 'petites courbes'],
  rampe: ['rampe de pont', 'rampes de pont'],
  'pont-arcs': ['petit pont à arcs', 'petits ponts à arcs'],
  tunnel: ['tunnel', 'tunnels'],
  'aiguillage-gauche': ['aiguillage à gauche', 'aiguillages à gauche'],
  'aiguillage-droit': ['aiguillage à droite', 'aiguillages à droite'],
  'passage-a-niveau': ['passage à niveau', 'passages à niveau'],
  'clochette-brio': ['rail à clochette', 'rails à clochette'],
}

export function combien(id: string, n: number): string {
  const [un, plusieurs] = SORTES[id] ?? [id, id]
  return `${n}\u00a0${n > 1 ? plusieurs : un}`
}

const liste = (voulu: Voulu) => Object.entries(voulu).map(([id, n]) => combien(id, n)).join(', ')

/** « Je veux… » : la demande en une phrase, et le panneau pour la changer. `demande` est déjà bornée à la caisse. */
export function JeVeux({ inventaire, cat, demande }: { inventaire: Inventaire; cat: Catalogue; demande: Voulu }) {
  const definirVoulu = useMagasin((s) => s.definirVoulu)
  const [ouvert, setOuvert] = useState(false)
  const sortes = demandables(inventaire, cat)
  const posee = Object.keys(demande).length > 0

  const regler = (id: string, n: number) => {
    const suite = { ...demande }
    if (n > 0) suite[id] = n
    else delete suite[id]
    definirVoulu(suite)
  }

  return (
    <div className="je-veux">
      {posee && <p className="demande-posee">{typo(`Je veux au moins : ${liste(demande)}.`)}</p>}
      <div className="actions">
        <button type="button" className="bouton" aria-expanded={ouvert} aria-controls="panneau-je-veux" onClick={() => setOuvert(!ouvert)}>
          {ouvert ? 'Fermer « Je veux… »' : 'Je veux…'}
        </button>
        {posee && (
          <button type="button" className="bouton" onClick={() => definirVoulu({})}>
            Tout autoriser
          </button>
        )}
      </div>
      {ouvert && (
        <div id="panneau-je-veux" className="panneau">
          <p className="note">{typo('Chaque idée contiendra au moins ce que vous choisissez. Le reste de la caisse reste permis.')}</p>
          {RANGEMENT.map((rayon) => {
            const ids = rayon.pieces.filter((id) => sortes.includes(id))
            if (ids.length === 0) return null
            return (
              <div key={rayon.nom} className="rayon" role="group" aria-label={rayon.nom}>
                <h3>{rayon.nom}</h3>
                <ul className="pieces">
                  {ids.map((id) => {
                    const nom = cat.get(id)?.nom ?? id
                    const q = demande[id] ?? 0
                    const max = maximum(inventaire, id)
                    return (
                      <li key={id} className="piece" data-sorte={id}>
                        <Picto id={id} />
                        <span className="nom">
                          {nom}
                          <small>{`${max} dans la caisse`}</small>
                        </span>
                        <span className="compteur">
                          <button type="button" aria-label={`En vouloir une de moins : ${nom}`} disabled={q === 0} onClick={() => regler(id, q - 1)}>
                            −
                          </button>
                          <output aria-label={`Nombre voulu : ${nom}`}>{q}</output>
                          <button type="button" aria-label={`En vouloir une de plus : ${nom}`} disabled={q >= max} onClick={() => regler(id, q + 1)}>
                            +
                          </button>
                        </span>
                        <button type="button" className="bouton toutes" aria-label={`Utiliser toutes mes pièces de cette sorte : ${nom}`} disabled={q >= max} onClick={() => regler(id, max)}>
                          Tout utiliser
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** Sur une carte d'idée : ce qui était demandé, et combien le circuit en a. */
export function Contient({ circuit, cat, demande }: { circuit: Circuit; cat: Catalogue; demande: Voulu }) {
  if (Object.keys(demande).length === 0) return null
  return (
    <p className="contient">
      {Object.entries(demande).map(([id, n]) => (
        <span key={id}>{`${combien(id, contient(circuit, cat, id, n))} ✓`}</span>
      ))}
    </p>
  )
}

/** Aucun circuit ne respecte la demande : pourquoi, et le plus proche qu'on sache faire. */
export function RienAvecDemande({ demande, proche, dansLaPiece }: { demande: Voulu; proche: Voulu; dansLaPiece: boolean }) {
  const definirVoulu = useMagasin((s) => s.definirVoulu)
  const trouve = Object.keys(proche).length > 0
  const lieu = dansLaPiece ? ' dans cette pièce' : ''
  const obtenu = Object.keys(demande).map((id) => combien(id, proche[id] ?? 0)).join(', ')
  return (
    <div className="rien">
      <p className="avis" role="status">
        {typo(
          `Avec vos rails, je n’ai pas trouvé de circuit${lieu} avec au moins ${liste(demande)}. ` +
            (trouve ? `Le plus proche que j’arrive à faire : ${obtenu}.` : 'Je n’arrive à placer aucune des pièces demandées.') +
            ('tunnel' in demande ? ' Un tunnel se pose sur une droite au sol, à l’écart des autres voies.' : ''),
        )}
      </p>
      <div className="actions">
        {trouve && (
          <button type="button" className="bouton principal" onClick={() => definirVoulu(proche)}>
            {typo(`Chercher avec ${liste(proche)}`)}
          </button>
        )}
        <button type="button" className={trouve ? 'bouton' : 'bouton principal'} onClick={() => definirVoulu({})}>
          Tout autoriser
        </button>
      </div>
    </div>
  )
}

export type Explication = { cause: Cause; proche: Voulu }
