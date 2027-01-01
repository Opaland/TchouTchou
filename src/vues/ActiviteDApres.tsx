import '../styles/depot.css'
import { ACTIVITE_MAX, useApres } from '../etat/apres'
import { typo } from './typo'

/** Pour le grand, au début et s'il veut (issue 38) : ce qu'on fera après, rappelé à la fin. Rien n'est proposé d'office. */
export function ActiviteDApres() {
  const { activite, choisir } = useApres()
  return (
    <details className="activite-apres">
      <summary>{typo('Choisir l’activité d’après')}</summary>
      <label>
        {typo('Après, on fait quoi ?')}
        <input type="text" autoComplete="off" enterKeyHint="done" maxLength={ACTIVITE_MAX} value={activite} onChange={(e) => choisir(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      </label>
    </details>
  )
}
