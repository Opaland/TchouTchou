import { useEffect, useRef, useState } from 'react'
import type { Circuit } from '../domaine/circuit'
import { libelleMonte } from '../domaine/montes'
import { FAVORIS_MAX, type Monte } from '../domaine/sauvegarde'
import { useMagasin } from '../etat/magasin'
import { Icone } from './Icone'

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

/**
 * Le gros bouton. Il ne retire jamais rien : un petit doigt qui retape dessus,
 * vite ou lentement, ne perd ni le drapeau ni le compte des fois.
 * Juste après l'appui il reste en place, enfoncé et sans effet ; à la visite
 * suivante il dit « Monté encore une fois », et le retrait passe par un lien discret.
 */
export function BoutonMonte({ circuit, monte }: { circuit: Circuit; monte: Monte | undefined }) {
  const { marquage, marquerMonte, retirerMonte } = useMagasin()
  const vientDeMarquer = marquage?.id === circuit.id && marquage.sens === 'monte' && !marquage.annule
  const encore = Boolean(monte) && !vientDeMarquer
  return (
    <>
      <button
        type="button"
        className="bouton monte"
        aria-disabled={vientDeMarquer || undefined}
        onClick={() => {
          if (!vientDeMarquer) marquerMonte(circuit)
        }}
      >
        <Icone nom={vientDeMarquer ? 'pose' : 'drapeau'} />
        {encore ? 'Monté encore une fois' : 'On l’a monté !'}
      </button>
      {encore && (
        <button type="button" className="bouton discret" onClick={() => retirerMonte(circuit)}>
          Enlever le drapeau
        </button>
      )}
    </>
  )
}

const BOITE_PLEINE = `La boîte est pleine : ${FAVORIS_MAX} circuits gardés.`

/**
 * La petite fête qui suit « On l'a monté ! », avec de quoi se rattraper.
 * Le cadre annoncé est toujours là, vide : c'est son contenu qui change, et
 * « Annuler » reste hors de lui pour ne pas être lu avec le bravo. Après
 * « Annuler », le cadre garde sa taille : ce qui est dessous ne remonte pas
 * sous le doigt. `montrer` : la fête défile jusque dans l'écran quand elle arrive.
 */
export function Fete({ circuit, montrer = false }: { circuit: Circuit; montrer?: boolean }) {
  const { marquage, annulerMarquage } = useMagasin()
  const ici = marquage?.id === circuit.id ? marquage : null
  const cadre = useRef<HTMLDivElement>(null)
  const etat = ici ? `${ici.sens}-${ici.annule}` : ''
  useEffect(() => {
    if (montrer && etat) cadre.current?.scrollIntoView({ block: 'nearest' })
  }, [montrer, etat])
  return (
    <div ref={cadre} className={ici ? `avis fete ${ici.sens === 'plein' ? 'alerte' : 'bravo'}` : 'fete'}>
      <div role="status">
        {ici?.sens === 'monte' && (
          <div className="defile" aria-hidden="true">
            {!ici.annule && <Icone nom="locomotive" />}
          </div>
        )}
        {ici && (
          <p>
            <strong>
              {ici.sens === 'plein' ? BOITE_PLEINE : ici.annule ? 'C’est annulé.' : ici.sens === 'monte' ? 'Bravo, tu l’as monté !' : 'Tu as enlevé le drapeau.'}
            </strong>
            {ici.sens === 'plein' && ' Enlève-en un dans « Mes circuits » pour garder celui-ci.'}
            {ici.sens === 'monte' && !ici.annule && ' Il est rangé dans « Mes circuits ».'}
          </p>
        )}
      </div>
      {ici && ici.sens !== 'plein' && (
        <button type="button" className="bouton" disabled={ici.annule} onClick={annulerMarquage}>
          Annuler
        </button>
      )}
    </div>
  )
}
