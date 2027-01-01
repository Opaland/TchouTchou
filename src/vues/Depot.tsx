import '../styles/depot.css'
import { useEffect, useRef, useState } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import type { DecorPose } from '../domaine/decor-pose'
import { activiteDite, useApres } from '../etat/apres'
import { useRetour } from '../etat/retour'
import { lirePreferences } from '../etat/preferences'
import { direSurCircuit } from '../etat/titre'
import { taire, useGainVoix, useVoixFrancaise } from '../etat/voix'
import { DessinLoco } from './DessinLoco'
import { Icone } from './Icone'
import { direAuPetit } from './lecture'
import { Plan2D } from './Plan2D'
import { aUnTour, dureeDuTour, positionDuTrain } from './TrainPlan'
import { typo } from './typo'

const PHRASE = 'À toi de jouer avec tes rails'

interface Props {
  circuit: Circuit
  suivi: Circuit
  cat: Catalogue
  largeur: number
  tunnel: number
  decors: DecorPose[]
  fermer: () => void
}

/**
 * « On arrête » (issue 38) : le petit train finit son tour et rentre au dépôt, la lumière baisse, une seule phrase.
 * Pas de minuterie, et rien ne s'enchaîne : seul un toucher fait quelque chose.
 */
export function Depot({ circuit, suivi, cat, largeur, tunnel, decors, fermer }: Props) {
  // Moins d'animations, ou pas de tour à faire : le train est déjà rentré.
  const [roule] = useState(() => aUnTour(suivi, cat) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [rentre, setRentre] = useState(!roule)
  // Le train finit le tour commencé : il part d'où il roulait.
  const [depuis] = useState(() => positionDuTrain(suivi, cat))
  useEffect(() => {
    if (!roule) return
    const fin = window.setTimeout(() => setRentre(true), dureeDuTour(suivi, cat, depuis))
    return () => window.clearTimeout(fin)
  }, [roule, suivi, cat, depuis])
  useRetour(true, fermer)
  useEffect(() => direSurCircuit('Au dépôt'), [])
  const [modele] = useState(() => lirePreferences().modele)
  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
  }, [rentre])
  const activite = activiteDite(useApres((s) => s.activite))
  const voix = useVoixFrancaise()
  const audible = useGainVoix() > 0
  useEffect(() => taire, [])
  return (
    <section className="page depot" data-nuit={rentre || undefined}>
      <button type="button" className="retour" onClick={fermer}>
        <Icone nom="retour" />
        Retour au circuit
      </button>
      <div className="tapis">
        <Plan2D circuit={suivi} origine={circuit} cat={cat} largeur={largeur} titre={`Plan du circuit ${circuit.nom}`} tunnel={tunnel} decors={decors} train={rentre ? undefined : { roule: true, depuis }} />
      </div>
      <div className="hangar" aria-hidden="true">
        {rentre && <DessinLoco modele={modele} visage />}
      </div>
      <h1 ref={titre} tabIndex={-1}>
        {rentre ? typo(PHRASE) : typo('Le train rentre au dépôt…')}
      </h1>
      {rentre && activite && <p className="apres">{typo(`Après : ${activite}`)}</p>}
      {rentre && voix && audible && (
        <button type="button" className="bouton principal ecouter-fin" onClick={() => direAuPetit(`${PHRASE}.${activite ? ` Après : ${activite}.` : ''}`)}>
          <Icone nom="son" />
          Écouter
        </button>
      )}
    </section>
  )
}
