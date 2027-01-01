import { version } from '../../package.json'
import nouveautes from '../nouveautes.json'
import { typo } from './typo'

/** « 2026-12-28 » devient « 28 décembre 2026 », et le premier du mois « 1er janvier 2027 ». */
export function dateEnToutesLettres(jour: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(jour)).replace(/^1 /, '1er ')
}

/** Le numéro de version, discret au bas de Réglages ; au clic, les trois nouveautés à retenir. */
export function Version() {
  return (
    <details
      className="version"
      // Ouvert tout en bas de la page, le journal passerait sous le menu : on l'amène à l'écran.
      onToggle={(e) => {
        if (e.currentTarget.open) e.currentTarget.scrollIntoView({ block: 'nearest' })
      }}
    >
      <summary>Version {version} · Quoi de neuf&#x202f;?</summary>
      <p className="note">
        <time dateTime={nouveautes.date}>{dateEnToutesLettres(nouveautes.date)}</time>
      </p>
      <ul aria-label={`Nouveautés de la version ${version}`}>
        {nouveautes.points.map((p) => (
          <li key={p}>{typo(p)}</li>
        ))}
      </ul>
    </details>
  )
}
