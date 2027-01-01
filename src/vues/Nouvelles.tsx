import { useEffect, useLayoutEffect, useRef } from 'react'
import { version } from '../../package.json'
import { useAssistant } from '../etat/assistant'
import { useComptage } from '../etat/comptage'
import { appliquer, chercherNouvelles, useMaj } from '../etat/maj'
import { useSansJeu, useSansRelief } from '../etat/pause'
import { toutVu, useVue } from '../etat/vue'
import nouveautes from '../nouveautes.json'
import { useDeuxGestes } from './appui'
import { typo } from './typo'

/**
 * Ce qui est nouveau : la version qui attend, et ce qu'a apporté celle qui
 * vient d'arriver. Sur les onglets seulement : jamais au milieu d'un montage.
 */
export function Nouvelles() {
  const prete = useMaj((s) => s.prete)
  const nouveau = useVue((s) => s.nouveau)
  // Le relief ou « Chef de gare » en pause : la carte n'en parle plus (issue 1087).
  const sansRelief = useSansRelief()
  const sansJeu = useSansJeu()
  const points = nouveautes.points.filter((p) => !(sansRelief && /3D|relief/i.test(p)) && !(sansJeu && p.includes('Chef de gare')))
  // Des photos choisies ne survivent pas à un rechargement, et une réponse en route serait perdue.
  const photos = useComptage((c) => c.photos.length > 0)
  const compte = useComptage((c) => c.etape === 'attente')
  const attendClaude = useAssistant((a) => a.etape === 'attente')
  // Un envoi impossible parce que la version a été remplacée : sans mise à jour, les photos ne partiront jamais.
  const perimeePhotos = useComptage((c) => c.souci === 'perime')
  const perimeeClaude = useAssistant((a) => a.souci === 'perime')
  const perimee = perimeePhotos || perimeeClaude
  useEffect(() => {
    if (perimee) chercherNouvelles()
  }, [perimee])
  const attendre = (photos && !perimeePhotos) || compte || attendClaude
  const conseils = useAssistant((a) => a.message !== '')
  // Des conseils payés à l'écran : la mise à jour les efface, elle se confirme d'un second appui.
  const maj = useDeuxGestes(conseils && !attendre)
  // Il arrive en haut pendant qu'on regarde la page : elle défile d'autant, et rien ne bouge sous le doigt (issue 732).
  // Plus bas dans la page, le navigateur le fait de lui-même ; au changement d'écran, on revient en haut et on le voit.
  const annonce = useRef<HTMLElement>(null)
  const dejaLa = useRef(prete)
  useLayoutEffect(() => {
    if (!prete || dejaLa.current) return
    dejaLa.current = true
    const suite = annonce.current?.nextElementSibling
    if (window.scrollY > 0 || !annonce.current || !suite) return
    window.scrollBy({ top: suite.getBoundingClientRect().top - annonce.current.getBoundingClientRect().top + parseFloat(getComputedStyle(annonce.current).marginTop), behavior: 'instant' })
  }, [prete])
  return (
    <>
      {prete && (
        <section ref={annonce} className="avis nouvelle-version" aria-label="Nouvelle version">
          <p role="status">{attendre ? typo('Une nouvelle version est prête. Terminez d’abord ce qui est en cours.') : 'Une nouvelle version est prête.'}</p>
          {conseils && !attendre && <p>La mise à jour effacera les conseils de Claude.</p>}
          {photos && !attendre && <p>Les photos choisies seront à reprendre.</p>}
          <button type="button" className="bouton principal" disabled={attendre} onClick={(e) => maj.appuyer(e, appliquer)} {...maj.props}>
            {maj.arme ? 'Oui, mettre à jour et effacer les conseils' : 'Mettre à jour'}
          </button>
        </section>
      )}
      {!prete && nouveau && points.length > 0 && (
        <section className="avis quoi-de-neuf" aria-label="Quoi de neuf">
          {/* Repliée : elle ne doit pas pousser le premier train hors de l'écran. */}
          <details>
            <summary>{typo(`Quoi de neuf dans la version ${version} ?`)}</summary>
            <ul>
              {points.map((p) => (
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
