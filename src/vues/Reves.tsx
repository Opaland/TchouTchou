import { useMemo } from 'react'
import { emprise } from '../domaine/circuit'
import type { Circuit } from '../domaine/circuit'
import { trouver } from '../domaine/montes'
import { additionner, catalogue, indexer } from '../domaine/pieces'
import { classerReves, reves } from '../domaine/reves'
import { estA } from '../domaine/profils'
import { useMagasin } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import { Icone } from './Icone'
import { direManque } from './manque'
import { Plan2D } from './Plan2D'
import { taille } from './PlanPiece'
import { poseDe } from './pose'
import { typo } from './typo'

/** De grands circuits à admirer, et ce qu'il faudrait de plus que dans la caisse (issue 447). */
export function Reves() {
  const { cotes, inventaire, favoris, piece, montrerReves, ouvrir, profil, profils } = useMagasin()
  useRetour(true, () => montrerReves(false))
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const liste = useMemo(() => classerReves(reves(cat, cotes.largeur), cat, inventaire), [cat, cotes.largeur, inventaire])

  const garde = (circuit: Circuit) => {
    const f = trouver(favoris, circuit)
    return Boolean(f && estA(f, profil, profils))
  }
  return (
    <section className="page">
      <button type="button" className="retour" onClick={() => montrerReves(false)}>
        <Icone nom="retour" />
        Retour
      </button>
      <h1>Circuits de rêve</h1>
      <p className="chapo">
        {typo(
          liste.length === 0
            ? 'Avec les longueurs de vos rails, aucun de ces circuits ne se referme.'
            : 'De grands circuits à regarder ensemble. Rien ne presse : un rail prêté fait aussi l’affaire.',
        )}
      </p>
      <ul className="reves">
        {liste.map(({ cle, circuit, manque }) => {
          const place = emprise(circuit, cat, cotes.largeur)
          return (
            <li key={cle} className="reve" data-carte={circuit.id}>
              {/* Le plan se touche, comme celui des autres cartes ; au clavier, « Voir ce circuit » suffit. */}
              <button type="button" className="apercu" tabIndex={-1} aria-hidden="true" onClick={() => ouvrir(circuit)}>
                <Plan2D circuit={circuit} cat={cat} largeur={cotes.largeur} titre={`Plan du circuit ${circuit.nom}`} vignette caisse={additionner(inventaire, manque)} />
              </button>
              <div className="resume">
                <h2>{typo(circuit.nom)}</h2>
                <p>{typo(`${circuit.elements.length} rails, ${taille(place.largeur, place.profondeur)}.`)}</p>
                {piece && <p className="dans-piece">{poseDe(circuit, cat, piece, cotes.largeur).pose ? 'Il tient dans votre pièce.' : 'Trop grand pour votre pièce, telle que vous l’avez dessinée.'}</p>}
                {garde(circuit) && <p className="marque">Déjà gardé</p>}
                <p className="manque">{typo(direManque(manque))}</p>
                <div className="actions">
                  <button type="button" className="bouton" aria-label={typo(`Voir ce circuit : ${circuit.nom}`)} onClick={() => ouvrir(circuit)}>
                    <Icone nom="plan" />
                    Voir ce circuit
                  </button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      <p className="note">
        {typo('Certaines pièces viennent d’autres coffrets compatibles : avant d’en emprunter une, vérifiez qu’elle s’emboîte avec vos rails. Ces circuits n’ont pas encore été montés avec de vrais rails.')}
      </p>
    </section>
  )
}
