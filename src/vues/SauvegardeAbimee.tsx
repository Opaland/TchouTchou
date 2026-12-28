import { useState } from 'react'
import { useMagasin } from '../etat/magasin'
import { lireVues, noterVues, sauvegardesDeCote } from './abimees'
import { typo } from './typo'

/**
 * Une sauvegarde abîmée a été mise de côté : la caisse peut paraître vide, sans que personne pense à
 * aller voir dans Réglages. Il se ferme pour de bon, et ne revient que pour une nouvelle copie.
 */
export function SauvegardeAbimee() {
  const aller = useMagasin((s) => s.aller)
  const copies = sauvegardesDeCote().length
  const [ferme, setFerme] = useState(lireVues)
  if (copies <= ferme) return null
  const fermer = () => {
    setFerme(copies)
    noterVues(copies)
  }
  return (
    <div className="avis sauvegarde-signalee" role="status">
      <p>{typo('Une sauvegarde abîmée a été mise de côté : des rails, des circuits, des étoiles ou des réglages peuvent manquer. Vous pouvez l’enregistrer depuis les Réglages.')}</p>
      <div className="actions">
        <button
          type="button"
          className="bouton"
          onClick={() => {
            fermer()
            aller('reglages')
          }}
        >
          Voir dans les Réglages
        </button>
        <button type="button" className="bouton discret" onClick={fermer}>
          Fermer
        </button>
      </div>
    </div>
  )
}
