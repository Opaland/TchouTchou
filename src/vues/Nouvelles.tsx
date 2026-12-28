import { version } from '../../package.json'
import { useAssistant } from '../etat/assistant'
import { useComptage } from '../etat/comptage'
import { appliquer, useMaj } from '../etat/maj'
import { toutVu, useVue } from '../etat/vue'
import nouveautes from '../nouveautes.json'
import { typo } from './typo'

/**
 * Ce qui est nouveau : la version qui attend, et ce qu'a apporté celle qui
 * vient d'arriver. Sur les onglets seulement : jamais au milieu d'un montage.
 */
export function Nouvelles() {
  const prete = useMaj((s) => s.prete)
  const nouveau = useVue((s) => s.nouveau)
  // Des photos choisies ne survivent pas à un rechargement, et une réponse en route serait perdue.
  const occupe = useComptage((c) => c.photos.length > 0 || c.etape === 'attente')
  const attendClaude = useAssistant((a) => a.etape === 'attente')
  const attendre = occupe || attendClaude
  const conseils = useAssistant((a) => a.choix.length > 0)
  return (
    <>
      {prete && (
        <section className="avis nouvelle-version" aria-label="Nouvelle version">
          <p role="status">{attendre ? typo('Une nouvelle version est prête. Terminez d’abord ce qui est en cours.') : 'Une nouvelle version est prête.'}</p>
          {conseils && !attendre && <p>La mise à jour effacera les conseils de Claude.</p>}
          <button type="button" className="bouton principal" disabled={attendre} onClick={appliquer}>
            Mettre à jour
          </button>
        </section>
      )}
      {!prete && nouveau && (
        <section className="avis quoi-de-neuf" aria-label="Quoi de neuf">
          {/* Repliée : elle ne doit pas pousser le premier train hors de l'écran. */}
          <details>
            <summary>{typo(`Quoi de neuf dans la version ${version} ?`)}</summary>
            <ul>
              {nouveautes.points.map((p) => (
                <li key={p}>{typo(p)}</li>
              ))}
            </ul>
            <button type="button" className="bouton" onClick={toutVu}>
              J’ai vu
            </button>
          </details>
        </section>
      )}
    </>
  )
}
