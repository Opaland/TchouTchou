import { useState } from 'react'
import { useMagasin } from '../etat/magasin'
import { sauvegardesDeCote } from './abimees'
import { typo } from './typo'

/** Combien de sauvegardes abîmées ont déjà été signalées : une de plus, et l'avis revient. */
const vues = (cle: string) => {
  try {
    return Number(window.localStorage.getItem(cle)) || 0
  } catch {
    return 0
  }
}

/**
 * Une sauvegarde abîmée a été mise de côté : la caisse peut paraître vide, sans que personne pense à
 * aller voir dans Réglages. Il se ferme pour de bon, et ne revient que pour une nouvelle copie.
 */
export function SauvegardeAbimee() {
  const aller = useMagasin((s) => s.aller)
  const nom = useMagasin.persist.getOptions().name!
  const cle = `${nom}-abime-vu`
  const copies = sauvegardesDeCote().length
  const [ferme, setFerme] = useState(() => vues(cle))
  if (copies <= ferme) return null
  const fermer = () => {
    setFerme(copies)
    try {
      window.localStorage.setItem(cle, String(copies))
    } catch {
      // Mémoire refusée : l'avis reste fermé le temps de la visite.
    }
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
