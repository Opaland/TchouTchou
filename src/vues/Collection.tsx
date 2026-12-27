import { useMemo } from 'react'
import { planches } from '../domaine/collection'
import { parForme } from '../domaine/montes'
import { catalogue, indexer, totalVoie } from '../domaine/pieces'
import { signature } from '../domaine/solveur'
import { manquantes } from '../domaine/validation'
import { useMagasin } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import { Icone } from './Icone'
import { combien } from './JeVeux'
import { Plan2D } from './Plan2D'
import { typo } from './typo'

const enMots = (inv: Record<string, number>) => Object.entries(inv).map(([id, n]) => combien(id, n)).join(' et ')

/** La planche à cocher : tous les circuits à plat des coffrets de départ, pas un de moins. */
export function Collection() {
  const { cotes, inventaire, favoris, ouvrir, montrerCollection } = useMagasin()
  useRetour(true, () => montrerCollection(false))
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const pages = useMemo(() => planches(cat, cotes.largeur), [cat, cotes.largeur])
  const formes = useMemo(() => parForme(favoris), [favoris])
  const monte = (cle: string) => Boolean(formes.get(cle)?.monte)
  const caisseConnue = totalVoie(inventaire, cat) > 0
  const tour = Math.round(360 / cotes.angleGrande)

  return (
    <section className="page">
      <button type="button" className="retour" onClick={() => montrerCollection(false)}>
        <Icone nom="retour" />
        Retour
      </button>
      <h1>Ma collection</h1>
      <p className="chapo">{typo('Monte un circuit, touche « On l’a monté ! » : son étoile s’allume.')}</p>
      {pages.map(({ rails, circuits }, page) => {
        if (circuits.length === 0) return null
        const faits = circuits.filter((c) => monte(c.id)).length
        const total = page === 0 ? circuits.length : pages.slice(0, page + 1).reduce((s, p) => s + p.circuits.length, 0)
        const plusGrand = circuits[circuits.length - 1]!
        const manque = Object.entries(rails).flatMap(([id, n]) => (n > (inventaire[id] ?? 0) ? [[id, n - (inventaire[id] ?? 0)] as const] : []))
        return (
          <section key={page} className="planche" aria-label={`Planche ${page + 1}`}>
            <h2>{typo(`Avec ${enMots(rails)}`)}</h2>
            <p>
              {typo(page === 0 ? `Il existe ${total} circuits à plat. Pas un de plus !` : `${circuits.length} circuits de plus : ${total} en tout.`)}{' '}
              <strong>{typo(faits === 0 ? 'Aucun monté pour l’instant.' : faits === circuits.length ? `Les ${faits} sont montés, bravo !` : `${faits} sur ${circuits.length} ${faits > 1 ? 'montés' : 'monté'}.`)}</strong>
            </p>
            {caisseConnue && manque.length > 0 && Object.keys(manquantes(plusGrand, cat, inventaire)).length > 0 && (
              <p className="note">{typo(`Pour les faire tous, il te manque ${enMots(Object.fromEntries(manque))}.`)}</p>
            )}
            <ul className="vignettes">
              {circuits.map((c) => {
                const garde = formes.get(signature(c))
                const fait = Boolean(garde?.monte)
                const numero = c.nom.replace('Circuit ', '')
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      className={fait ? 'vignette-collection faite' : 'vignette-collection'}
                      // Déjà gardé : on ouvre le sien, avec son nom et ses dates.
                      onClick={() => ouvrir(garde?.circuit ?? c)}
                      aria-label={typo(`${c.nom}, ${c.elements.length} rails${fait ? ', monté' : ''}`)}
                    >
                      <Plan2D circuit={c} cat={cat} largeur={cotes.largeur} titre="" vignette />
                      <span className="pied">
                        {typo(numero)}
                        <span className={fait ? 'gagnee' : ''} aria-hidden="true">
                          <Icone nom="etoile" />
                        </span>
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
        <p>{typo(`Pourquoi au moins ${tour} courbes ? Une grande courbe fait un petit bout de tour. Il en faut ${tour} pour faire le tour entier et revenir au départ.`)}</p>
        <p>{typo('Comment être sûr qu’il n’en manque pas ? L’application a passé en revue toutes les façons de mettre ces rails bout à bout.')}</p>
        <p>{typo('Un circuit tourné ou retourné compte pour le même. Les ponts, eux, ne sont pas comptés.')}</p>
      </details>
    </section>
  )
}
