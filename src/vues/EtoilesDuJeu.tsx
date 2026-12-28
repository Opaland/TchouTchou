/**
 * Remettre à zéro les étoiles d'un joueur du jeu. C'est dans Réglages, derrière la porte des grands,
 * et il faut deux appuis : un doigt d'enfant n'efface rien.
 */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useMagasin } from '../etat/magasin'
import { effacerEtoiles, JOUEURS, lireJeu, type Joueur } from '../jeu/progression'
import { useSansDoubleAppui } from './appui'
import { typo } from './typo'

/** Le temps de lire la question avant que le bouton se désarme. */
const DUREE_QUESTION = 5000

/** Une touche tenue enfoncée ne compte pas pour le second appui. */
const sansRepetition = (e: KeyboardEvent) => {
  if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault()
}

export function EtoilesDuJeu() {
  // Reprendre une copie, ou l'annuler, change aussi les étoiles : on les relit alors.
  useMagasin((s) => s.avantCopie)
  const jeu = lireJeu()
  const retour = useRef<HTMLParagraphElement>(null)
  const [arme, setArme] = useState<Joueur | null>(null)
  const [message, setMessage] = useState('')
  const sansDoubleAppui = useSansDoubleAppui()
  useEffect(() => {
    if (!arme) return
    const fin = window.setTimeout(() => setArme(null), DUREE_QUESTION)
    return () => window.clearTimeout(fin)
  }, [arme])

  const joueurs = JOUEURS.filter((j) => jeu[j.id])
  const total = (j: Joueur) => Object.values(jeu[j] ?? {}).reduce((s, n) => s + n, 0)

  return (
    <div className="etoiles-du-jeu">
      <p>{typo(joueurs.length ? 'Remettre un joueur à zéro referme aussi ses niveaux, sauf le premier. Les autres joueurs ne changent pas.' : 'Aucune étoile gagnée au jeu pour l’instant.')}</p>
      <div className="actions">
        {joueurs.map((j) => (
          <button
            key={j.id}
            type="button"
            className="bouton"
            onKeyDown={sansRepetition}
            onClick={(e) =>
              sansDoubleAppui(e, () => {
                if (arme !== j.id) {
                  setArme(j.id)
                  setMessage(`Appuyez encore pour effacer les étoiles : ${j.nom}.`)
                  return
                }
                effacerEtoiles(j.id)
                setArme(null)
                setMessage(`${j.nom} repart de zéro.`)
                // Le bouton disparaît : le clavier passe à la réponse, pas au début de la page.
                retour.current?.focus()
              })
            }
          >
            <span aria-hidden="true">{j.dessin}</span> {arme === j.id ? `Oui, effacer ${total(j.id)} ★` : `Remettre ${j.nom} à zéro (${total(j.id)} ★)`}
          </button>
        ))}
      </div>
      <p ref={retour} className="note" role="status" tabIndex={-1}>{message && typo(message)}</p>
    </div>
  )
}
