import '../styles/mission.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { lieuxDuCircuit, missions } from '../domaine/missions'
import { useMagasin } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import { sansRepetition, useSansDoubleAppui } from './appui'
import { Icone } from './Icone'
import { Picto } from './Picto'
import { useTapis } from './sorties'
import { typo } from './typo'

/** Le train et le tour ne sont pas des pièces de la caisse : ils ont l'image des boutons. */
function Image({ nom }: { nom: string }) {
  if (nom !== 'train' && nom !== 'tour') return <Picto id={nom} />
  return (
    <span className="mission-signe">
      <Icone nom={nom === 'train' ? 'locomotive' : 'tour'} />
    </span>
  )
}

/** Une fiche à jouer avec le vrai train : trois ou quatre étapes en images, qu'on coche à l'écran ou au crayon. */
export function Mission({ circuit, suivi, cat, fermer }: { circuit: Circuit; suivi: Circuit; cat: Catalogue; fermer: () => void }) {
  useRetour(true, fermer)
  const { inventaire, materiel } = useMagasin()
  const { rangement, monte, sorties } = useTapis(circuit, suivi, cat)
  const toutes = useMemo(() => missions(lieuxDuCircuit(monte, cat, inventaire, sorties, rangement?.manque), materiel), [monte, cat, inventaire, sorties, rangement, materiel])
  // La première au hasard : on ne rejoue pas la même chaque samedi. Les suivantes, à la file, sans se répéter.
  const [depart] = useState(() => Math.random())
  const [{ rang, faites }, setJeu] = useState<{ rang: number; faites: number[] }>({ rang: 0, faites: [] })
  const mission = toutes[(Math.floor(depart * toutes.length) + rang) % toutes.length]!
  const fini = faites.length === mission.length
  const sansDouble = useSansDoubleAppui()

  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
  }, [rang])
  const fin = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (fini) fin.current?.scrollIntoView({ block: 'nearest' })
  }, [fini])

  return (
    <section className="page fiche mission">
      <button type="button" className="retour" onClick={fermer}>
        <Icone nom="retour" />
        Retour au circuit
      </button>
      <h1 ref={titre} tabIndex={-1}>
        Ta mission
      </h1>
      <p className="chapo">{typo(`À jouer avec ton vrai train, sur « ${circuit.nom} ».`)}</p>
      <ol className="mission-etapes">
        {mission.map((e, i) => {
          const faite = faites.includes(i)
          return (
            <li key={`${rang}-${i}`}>
              <button type="button" aria-pressed={faite} onKeyDown={sansRepetition} onClick={(ev) => sansDouble(ev, () => setJeu((j) => ({ ...j, faites: faite ? j.faites.filter((x) => x !== i) : [...j.faites, i] })))}>
                <span className="mission-numero">{i + 1}</span>
                <span className="mission-quoi">
                  <span className="mission-images" aria-hidden="true">
                    {e.images.map((nom, k) => (
                      <Image key={k} nom={nom} />
                    ))}
                  </span>
                  <span className="mission-texte">{typo(e.texte)}</span>
                </span>
                <span className="mission-case" aria-hidden="true">
                  {faite && <Icone nom="pose" />}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
      <div ref={fin} className="mission-fin">
        <div role="status">
          {fini && (
            <div className="avis bravo">
              <span className="image-bravo" aria-hidden="true">
                <Icone nom="etoile" />
              </span>
              <h2>{typo('Mission accomplie, bravo !')}</h2>
            </div>
          )}
        </div>
        <div className="actions">
          {toutes.length > 1 && (
            <button type="button" className={fini ? 'bouton principal' : 'bouton'} onClick={(e) => sansDouble(e, () => setJeu((j) => ({ rang: j.rang + 1, faites: [] })))}>
              <Icone nom="suivant" />
              Une autre mission
            </button>
          )}
          <button type="button" className="bouton" onClick={() => window.print()}>
            Imprimer la fiche
          </button>
        </div>
      </div>
    </section>
  )
}
