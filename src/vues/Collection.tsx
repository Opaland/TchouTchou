import { Fragment, useEffect, useMemo, useRef } from 'react'
import { planches } from '../domaine/collection'
import { formesMontees, parForme } from '../domaine/montes'
import { catalogue, indexer, totalVoie } from '../domaine/pieces'
import { manquantes } from '../domaine/validation'
import { useMagasin } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import { Icone } from './Icone'
import { combien } from './JeVeux'
import { Picto } from './Picto'
import { Plan2D } from './Plan2D'
import { typo } from './typo'

const enMots = (inv: Record<string, number>) => Object.entries(inv).map(([id, n]) => combien(id, n)).join(' et ')

/** La planche à cocher : tous les circuits à plat des coffrets de départ, pas un de moins. */
export function Collection() {
  const { cotes, inventaire, favoris, montesRetires, vignette, ouvrir, montrerCollection } = useMagasin()
  useRetour(true, () => montrerCollection(false))
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const pages = useMemo(() => planches(cotes), [cotes])
  const formes = useMemo(() => parForme(favoris), [favoris])
  const montes = useMemo(() => new Set(formesMontees(favoris, montesRetires)), [favoris, montesRetires])
  // Au retour d'un circuit : la planche là où on l'avait laissée, et le focus sur la vignette.
  const ouverte = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    ouverte.current?.scrollIntoView({ block: 'center' })
    ouverte.current?.focus({ preventScroll: true })
  }, [])
  const caisseConnue = totalVoie(inventaire, cat) > 0

  return (
    <section className="page">
      <button type="button" className="retour" onClick={() => montrerCollection(false)}>
        <Icone nom="retour" />
        Retour
      </button>
      <h1>Ma collection</h1>
      <p className="chapo">{typo('Monte un circuit, gagne son étoile !')}</p>
      {pages.map(({ rails, cases }, page) => {
        const circuits = cases.map((c) => c.circuit)
        const faits = circuits.filter((c) => montes.has(c.id)).length
        const total = page === 0 ? circuits.length : pages.slice(0, page + 1).reduce((s, p) => s + p.cases.length, 0)
        const plusGrand = circuits[circuits.length - 1]!
        const manque = Object.entries(rails).flatMap(([id, n]) => (n > (inventaire[id] ?? 0) ? [[id, n - (inventaire[id] ?? 0)] as const] : []))
        return (
          <section key={page} className="planche" aria-label={`Planche ${page + 1}`}>
            <h2>{typo(`Avec ${enMots(rails)}`)}</h2>
            <p>
              {typo(page === 0 ? `Il existe ${total} circuits à plat. Pas un de plus !` : `${circuits.length} circuits de plus : ${total} en tout.`)}{' '}
              {faits > 0 && <strong>{typo(faits === circuits.length ? `Les ${faits} sont montés, bravo !` : `${faits} sur ${circuits.length} ${faits > 1 ? 'montés' : 'monté'}.`)}</strong>}
            </p>
            {caisseConnue && manque.length > 0 && Object.keys(manquantes(plusGrand, cat, inventaire)).length > 0 && (
              <p className="note">{typo(`Pour les faire tous, il te manque ${enMots(Object.fromEntries(manque))}.`)}</p>
            )}
            <ul className="vignettes">
              {cases.map(({ numero, circuit: c }) => {
                const garde = formes.get(c.id)
                const fait = montes.has(c.id)
                const trous = caisseConnue && !fait ? Object.entries(manquantes(c, cat, inventaire)) : []
                const retour = vignette?.cle === c.id
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      className={`vignette-collection${fait ? ' faite' : ''}${retour && fait && !vignette.monte ? ' vient' : ''}`}
                      // Déjà gardé : on ouvre le sien, avec son nom et ses dates.
                      onClick={() => {
                        useMagasin.setState({ vignette: { cle: c.id, numero, monte: fait } })
                        ouvrir(garde?.circuit ?? c)
                      }}
                      ref={retour ? ouverte : undefined}
                      aria-label={typo(`Circuit n° ${numero}, ${c.elements.length} rails${fait ? ', monté' : ''}${trous.length > 0 ? `, il manque ${enMots(Object.fromEntries(trous))}` : ''}`)}
                    >
                      <Plan2D circuit={c} cat={cat} largeur={cotes.largeur} titre="" vignette />
                      <span className="pied">
                        {typo(`n° ${numero}`)}
                        {/* Pas assez de rails : le rail qui manque, à la place de l'étoile. On peut l'ouvrir quand même. */}
                        {trous.length > 0 ? (
                          <span className="trous" aria-hidden="true">
                            {trous.map(([id, n]) => (
                              <Fragment key={id}>
                                +{n} <Picto id={id} sens={1} />
                              </Fragment>
                            ))}
                          </span>
                        ) : (
                          <span className={fait ? 'gagnee' : ''} aria-hidden="true">
                            <Icone nom="etoile" />
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
      <details className="curieux">
        <summary>Pour les curieux</summary>
        <p>{typo(`Pourquoi au moins 8 courbes ? Une grande courbe fait un petit bout de tour. Il en faut 8 pour faire le tour entier et revenir au départ.`)}</p>
        <p>{typo('Comment être sûr qu’il n’en manque pas ? L’application a passé en revue toutes les façons de mettre ces rails bout à bout.')}</p>
        <p>{typo('Un circuit tourné ou retourné compte pour le même. Les ponts, les droites courtes et les petites courbes ne sont pas comptés.')}</p>
      </details>
    </section>
  )
}
