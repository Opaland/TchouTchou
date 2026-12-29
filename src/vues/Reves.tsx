import { useMemo } from 'react'
import { emprise } from '../domaine/circuit'
import { additionner, catalogue, indexer, type Inventaire } from '../domaine/pieces'
import { classerReves, reves } from '../domaine/reves'
import { useMagasin } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import { Icone } from './Icone'
import { cm } from './Idees'
import { combien } from './JeVeux'
import { Plan2D } from './Plan2D'
import { typo } from './typo'

/** Jusqu'à trois pièces, on est tout près : au-delà, « il ne manque que » ne serait plus vrai. */
const PRESQUE = 3

function direManque(manque: Inventaire): string {
  const lignes = Object.entries(manque).map(([id, n]) => combien(id, n))
  if (lignes.length === 0) return 'Tout est dans la caisse !'
  const debut = Object.values(manque).reduce((s, n) => s + n, 0) <= PRESQUE ? 'Il ne manque que' : 'Il manque'
  const liste = lignes.length > 1 ? `${lignes.slice(0, -1).join(', ')} et ${lignes.at(-1)}` : lignes[0]
  return `${debut} : ${liste}.`
}

/** De grands circuits à admirer, et ce qu'il faudrait de plus que dans la caisse (issue 447). */
export function Reves() {
  const { cotes, inventaire, montrerReves, ouvrir } = useMagasin()
  useRetour(true, () => montrerReves(false))
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const liste = useMemo(() => classerReves(reves(cat, cotes.largeur), cat, inventaire), [cat, cotes.largeur, inventaire])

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
          const taille = emprise(circuit, cat, cotes.largeur)
          return (
            <li key={cle} className="reve" data-carte={circuit.id}>
              {/* Le plan se touche, comme celui des autres cartes ; au clavier, « Voir ce circuit » suffit. */}
              <button type="button" className="apercu" tabIndex={-1} aria-hidden="true" onClick={() => ouvrir(circuit)}>
                <Plan2D circuit={circuit} cat={cat} largeur={cotes.largeur} titre={`Plan du circuit ${circuit.nom}`} vignette caisse={additionner(inventaire, manque)} />
              </button>
              <div className="resume">
                <h2>{typo(circuit.nom)}</h2>
                <p>{typo(`${circuit.elements.length} rails, ${cm(taille.largeur)} sur ${cm(taille.profondeur)}.`)}</p>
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
