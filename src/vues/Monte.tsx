import { useRef, useState } from 'react'
import type { Circuit } from '../domaine/circuit'
import { libelleMonte, trouver } from '../domaine/montes'
import type { Monte } from '../domaine/sauvegarde'
import { useMagasin } from '../etat/magasin'
import { Icone } from './Icone'

/** Deux appuis plus rapprochés que cela comptent pour un seul : sinon un petit doigt marque puis démarque. */
const DELAI_DOUBLE_APPUI = 450

/** La marque « déjà monté » : un drapeau et des mots, jamais la couleur seule. */
export function MarqueMonte({ monte, court = false }: { monte: Monte; court?: boolean }) {
  const [maintenant] = useState(() => Date.now())
  return (
    <p className="marque-monte">
      <Icone nom="drapeau" />
      {court ? 'Déjà monté' : libelleMonte(monte, maintenant)}
    </p>
  )
}

/** Le gros bouton de la fiche : on le touche quand le circuit est monté, on le retouche pour l'enlever. */
export function BoutonMonte({ circuit }: { circuit: Circuit }) {
  const { favoris, marquerMonte, retirerMonte } = useMagasin()
  // L'heure d'un appui se compte depuis l'ouverture de la page : zéro ferait ignorer un appui très tôt.
  const dernierAppui = useRef(Number.NEGATIVE_INFINITY)
  const monte = trouver(favoris, circuit)?.monte
  const basculer = (instant: number) => {
    if (instant - dernierAppui.current < DELAI_DOUBLE_APPUI) return
    dernierAppui.current = instant
    if (monte) retirerMonte(circuit)
    else marquerMonte(circuit)
  }
  return (
    <button type="button" className="bouton monte" aria-pressed={Boolean(monte)} onClick={(e) => basculer(e.timeStamp)}>
      <Icone nom={monte ? 'pose' : 'drapeau'} />
      On l’a monté !
    </button>
  )
}

/**
 * La petite fête qui suit « On l'a monté ! », avec de quoi se rattraper.
 * Le cadre annoncé reste en place : c'est son contenu qui change. Après
 * « Annuler », le cadre garde sa taille : ce qui est dessous ne remonte pas
 * sous le doigt. `annonce` à faux quand un parent l'annonce déjà (le bilan du montage).
 */
export function Fete({ circuit, annonce = true }: { circuit: Circuit; annonce?: boolean }) {
  const { marquage, annulerMarquage } = useMagasin()
  const ici = marquage?.id === circuit.id ? marquage : null
  return (
    <div role={annonce ? 'status' : undefined} className={ici ? 'avis bravo fete' : 'fete'}>
      {ici && (
        <>
          {ici.sens === 'monte' && (
            <div className="defile" aria-hidden="true">
              {!ici.annule && <Icone nom="locomotive" />}
            </div>
          )}
          <p>
            <strong>{ici.annule ? 'C’est annulé.' : ici.sens === 'monte' ? 'Bravo, tu l’as monté !' : 'Tu as enlevé le drapeau.'}</strong>
            {ici.sens === 'monte' && !ici.annule && ' Il est rangé dans « Mes circuits ».'}
          </p>
          <button type="button" className="bouton" disabled={ici.annule} onClick={annulerMarquage}>
            Annuler
          </button>
        </>
      )}
    </div>
  )
}
