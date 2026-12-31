import { useState } from 'react'
import { useMagasin } from '../etat/magasin'
import { useRetrouvees } from '../etat/refus'
import { lireVues, noterVues, sauvegardesDeCote } from './abimees'
import { viserSection } from '../etat/section'
import { typo } from './typo'

/**
 * Une sauvegarde abîmée a été mise de côté : la caisse peut paraître vide, sans que personne pense à
 * aller voir dans Réglages. Il se ferme pour de bon, et ne revient que pour une nouvelle copie.
 */
export function SauvegardeAbimee() {
  const aller = useMagasin((s) => s.aller)
  const copies = sauvegardesDeCote().length
  const [ferme, setFerme] = useState(lireVues)
  const { caisse, autres } = useRetrouvees()
  const deCote = copies > ferme
  if (!deCote && caisse === null) return null
  const fermer = () => {
    useRetrouvees.setState({ caisse: null })
    setFerme(copies)
    noterVues(copies)
  }
  return (
    <div className="avis sauvegarde-signalee" role="status">
      {deCote && <p>{typo('Une sauvegarde abîmée a été mise de côté : il peut manquer des rails, des circuits ou des étoiles.')}</p>}
      {caisse !== null && (
        <p>
          {typo(
            `${deCote ? '' : 'Une partie de ce que gardait cet appareil a disparu. '}${autres > 1 ? 'Vos autres caisses sont revenues. ' : autres === 1 ? 'Votre autre caisse est revenue. ' : ''}Les rails de « ${caisse} », eux, ne sont pas revenus : comptez-les de nouveau, ou reprenez votre copie de secours dans les Réglages.`,
          )}
        </p>
      )}
      <div className="actions">
        <button
          type="button"
          className="bouton"
          onClick={() => {
            fermer()
            viserSection('copie')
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
