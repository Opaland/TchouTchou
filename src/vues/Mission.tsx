import '../styles/mission.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { lieuxDuCircuit, missions } from '../domaine/missions'
import { useJeuTranquille } from '../etat/jeuTranquille'
import { useMagasin } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import { direSurCircuit } from '../etat/titre'
import { sansRepetition, useGardeVisible, useSansDoubleAppui } from './appui'
import { HautParleur } from './HautParleur'
import { Icone } from './Icone'
import { ImageMission } from './ImageMission'
import { lireEtape, useLecture } from './lecture'
import { useTapis } from './sorties'
import { typo } from './typo'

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
  // La dernière coche fait défiler la page jusqu'à la fin : les boutons qui arrivent sous le doigt n'obéissent pas à son second appui.
  const garde = useGardeVisible()
  const tranquille = useJeuTranquille()
  const bilan = tranquille ? 'La mission est finie.' : 'Mission accomplie, bravo !'
  // La voix dit l'étape à faire : la première pas encore cochée. Cochée, elle passe à la suivante.
  const aFaire = mission.findIndex((_, i) => !faites.includes(i))
  const phrase = fini ? bilan : lireEtape(aFaire + 1, mission[aFaire]!.texte)
  const lecture = useLecture(`${rang}|${aFaire}`, phrase, phrase)

  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
  }, [rang])
  useEffect(() => direSurCircuit('Mission'), [])
  const fin = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (fini) fin.current?.scrollIntoView({ block: 'nearest' })
  }, [fini])

  const cocher = (i: number, instant: number) => {
    const suivantes = faites.includes(i) ? faites.filter((x) => x !== i) : [...faites, i]
    if (suivantes.length === mission.length) garde.partir(instant)
    setJeu({ rang, faites: suivantes })
  }

  return (
    <section className="page fiche mission">
      <div className="haut-montage">
        <button type="button" className="retour" onClick={fermer}>
          <Icone nom="retour" />
          Retour au circuit
        </button>
        <HautParleur lecture={lecture} sansDouble={sansDouble} />
      </div>
      <h1 ref={titre} tabIndex={-1}>
        Ta mission
      </h1>
      <p className="chapo">{typo(`À jouer avec ton vrai train, sur « ${circuit.nom} ».`)}</p>
      <ol className="mission-etapes">
        {mission.map((e, i) => {
          const faite = faites.includes(i)
          return (
            <li key={`${rang}-${i}`}>
              <button type="button" aria-pressed={faite} onKeyDown={sansRepetition} data-lue={(lecture.parle && i === aFaire) || undefined} onClick={(ev) => sansDouble(ev, () => cocher(i, ev.timeStamp))}>
                <span className="mission-numero">{i + 1}</span>
                <span className="mission-quoi">
                  <span className="mission-images" aria-hidden="true">
                    {e.images.map((nom, k) => (
                      <ImageMission key={k} nom={nom} />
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
        <div role="status" aria-live={lecture.parle ? 'off' : undefined}>
          {fini && (
            <div className="avis bravo">
              <span className="image-bravo" aria-hidden="true">
                <Icone nom={tranquille ? 'locomotive' : 'etoile'} />
              </span>
              <h2>{typo(bilan)}</h2>
            </div>
          )}
        </div>
        <div className="actions">
          {toutes.length > 1 && (
            <button type="button" className={fini ? 'bouton principal' : 'bouton'} aria-disabled={garde.eteint || undefined} onClick={(e) => !garde.tropTot(e.timeStamp) && sansDouble(e, () => setJeu((j) => ({ rang: j.rang + 1, faites: [] })))}>
              <Icone nom="suivant" />
              Une autre mission
            </button>
          )}
          <button type="button" className="bouton" aria-disabled={garde.eteint || undefined} onClick={(e) => !garde.tropTot(e.timeStamp) && window.print()}>
            Imprimer la fiche
          </button>
        </div>
      </div>
    </section>
  )
}
