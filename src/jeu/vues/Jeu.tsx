/** Le jeu « Chef de gare » : le choix du niveau, puis la partie. Chargé à la demande, avec son moteur 3D. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { longueurTotale, type Circuit } from '../../domaine/circuit'
import { catalogue, COTES_DEFAUT, indexer } from '../../domaine/pieces'
import { useRetour } from '../../etat/retour'
import { useMagasin } from '../../etat/magasin'
import { jouable } from '../domaine/libre'
import { NIVEAUX, niveauLibre } from '../domaine/niveaux'
import { choisirJoueur, garderEtoiles, JOUEURS, lireEtoiles, lireJoueur, ouvert, type Joueur } from '../progression'
import { useJeu } from '../etat'
import { Joueurs } from './Joueurs'
import { PartieEcran } from './PartieEcran'
import { Scores } from './Scores'
import '../jeu.css'

type Choix = { niveau: number } | { libre: Circuit; avecTrain: boolean } | null

export function Jeu({ circuit }: { circuit: Circuit | null }) {
  const quitter = useJeu((s) => s.quitter)
  const { favoris, cotes } = useMagasin()
  const [joueur, setJoueur] = useState(lireJoueur)
  const [etoiles, setEtoiles] = useState(() => lireEtoiles(joueur))
  const changerDeJoueur = (j: Joueur) => {
    choisirJoueur(j)
    setJoueur(j)
    setEtoiles(lireEtoiles(j))
  }
  const [choix, setChoix] = useState<Choix>(circuit ? { libre: circuit, avecTrain: false } : null)
  // Les niveaux sont faits pour les rails Lillabo ; le jeu libre suit les mesures de l'appareil.
  const catNiveaux = useMemo(() => indexer(catalogue(COTES_DEFAUT)), [])
  const catLibre = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const libre = choix && 'libre' in choix ? choix : null
  const niveauDuCircuit = useMemo(
    () => (libre && jouable(libre.libre, catLibre, cotes.largeur) ? niveauLibre(libre.libre, libre.avecTrain, longueurTotale(libre.libre, catLibre)) : null),
    [libre, catLibre, cotes.largeur],
  )
  // Au clavier, chaque écran du jeu commence à son titre, pas au début de nulle part.
  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (choix === null) titre.current?.focus()
  }, [choix])
  // Le « retour » du téléphone referme la partie, puis le jeu.
  useRetour(true, quitter)
  useRetour(choix !== null && libre?.libre !== circuit, () => setChoix(null))
  const ids = NIVEAUX.map((n) => n.id)
  // Venu d'une fiche, « retour » y ramène ; d'une partie, au menu du jeu ; du menu, il sort du jeu.
  const revenir = () => (choix === null || (circuit && libre?.libre === circuit) ? quitter() : setChoix(null))

  if (choix && 'niveau' in choix) {
    const i = choix.niveau
    const n = NIVEAUX[i]!
    return (
      <PartieEcran
        key={n.id}
        niveau={n}
        cat={catNiveaux}
        numero={i + 1}
        joueur={JOUEURS.find((j) => j.id === joueur)!}
        gagne={(e) => setEtoiles(garderEtoiles(n.id, e, joueur))}
        suivant={i + 1 < NIVEAUX.length ? () => setChoix({ niveau: i + 1 }) : undefined}
        retour={revenir}
      />
    )
  }
  if (libre && niveauDuCircuit) {
    return (
      <PartieEcran
        key={`libre-${libre.avecTrain}`}
        niveau={niveauDuCircuit}
        cat={catLibre}
        gagne={() => undefined}
        retour={revenir}
        autreTrain={{ present: libre.avecTrain, changer: () => setChoix({ ...libre, avecTrain: !libre.avecTrain }) }}
      />
    )
  }

  return (
    <section className="page jeu-menu">
      <button type="button" className="retour" onClick={revenir}>Retour</button>
      <h1 ref={titre} tabIndex={-1}>Chef de gare</h1>
      <p className="chapo">Conduis les trains, bascule les aiguillages, emmène chaque voyageur à sa gare.</p>
      {/* Le bouton du circuit est tout en bas du menu : sans cela, le refus s’écrit hors de l’écran. */}
      {libre && <p className="avis alerte" role="alert" ref={(p) => p?.scrollIntoView({ block: 'nearest' })}>Ce circuit est trop petit pour jouer, ou ne se monte pas tel quel.</p>}
      <Joueurs joueur={joueur} choisir={changerDeJoueur} />
      <ol className="jeu-niveaux">
        {NIVEAUX.map((n, i) => {
          const libreAcces = ouvert(ids, etoiles, i)
          const e = etoiles[n.id] ?? 0
          return (
            <li key={n.id}>
              <button type="button" disabled={!libreAcces} onClick={() => setChoix({ niveau: i })} aria-label={`Niveau ${i + 1}, ${n.nom}${libreAcces ? `, ${e} étoiles sur 3` : ', fermé'}`}>
                <b>{libreAcces ? i + 1 : '🔒'}</b>
                <span>{n.nom}</span>
                <span className="jeu-etoiles">{'★'.repeat(e)}<span>{'☆'.repeat(3 - e)}</span></span>
              </button>
            </li>
          )
        })}
      </ol>
      <Scores niveaux={NIVEAUX} joueur={joueur} />
      <h2>Jeu libre</h2>
      {favoris.length === 0 ? (
        <p className="note">Garde d’abord un circuit (bouton « Garder ») : il apparaîtra ici.</p>
      ) : (
        <>
          <ul className="jeu-libres">
            {favoris.map((f) => (
              <li key={f.ajoute}>
                <button type="button" className="bouton" onClick={() => setChoix({ libre: f.circuit, avecTrain: false })}>{f.circuit.nom}</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
