import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { catalogue, indexer } from '../domaine/pieces'
import { useAssistant } from '../etat/assistant'
import { useCle, viserCle } from '../etat/cle'
import { useMagasin } from '../etat/magasin'
import { ENVIE_MAX } from '../ia/assistant'
import { useDeuxGestes } from './appui'
import { bonCode, tirerCode } from './codeAdulte'
import { REGLES_ANTHROPIC } from './ComptagePhoto'
import { Icone } from './Icone'
import { taille } from './PlanPiece'
import { Plan2D } from './Plan2D'
import { typo } from './typo'

type Souci = NonNullable<ReturnType<typeof useAssistant.getState>['souci']>

const SOUCIS: Record<Souci, string> = {
  cle: 'La clé a été refusée. Vérifiez‑la dans Réglages.',
  acces: 'La clé est bonne, mais ce compte Anthropic n’a pas accès au modèle demandé. Regardez les droits de la clé dans la console Anthropic.',
  credit: 'Votre compte Anthropic n’a plus de crédit.',
  limite: 'Votre compte Anthropic a atteint sa limite d’utilisation. Attendez quelques minutes.',
  surcharge: 'Le service d’Anthropic est surchargé ou en panne. Réessayez dans quelques minutes.',
  horsligne: 'Pas de réseau : la demande n’est pas partie.',
  reseau: 'La connexion a été coupée en route. La demande a pu être comptée sur votre compte.',
  delai: 'La réponse a mis trop longtemps. La demande a pu être comptée sur votre compte.',
  refus: 'Claude n’a pas voulu répondre à cette demande. Écrivez-la autrement.',
  illisible: 'La réponse n’a pas pu être lue. Vous pouvez réessayer.',
  demande: 'Le service d’Anthropic a refusé la demande, sans raison que l’application reconnaisse : un réglage du compte, ou une version trop ancienne de l’application.',
  version: 'Le service d’Anthropic a changé : l’application doit être mise à jour.',
  perime: 'L’application a changé depuis l’ouverture : touchez « Mettre à jour » en haut de l’écran s’il est proposé, sinon rechargez la page, puis réessayez.',
  lourd: 'La demande est trop grosse.',
  autre: 'La demande n’a pas abouti.',
}

/** En haut des idées : la page s'est fermée pendant l'attente. L'encart est tout en bas, personne ne l'y verrait. */
export function DemandePerdue({ apres }: { apres: () => void }) {
  const { perdue, reprendre, accuserPerte } = useAssistant()
  if (!perdue) return null
  return (
    <div className="avis alerte" role="status">
      <p>{typo('La page s’est fermée pendant une demande à Claude : la réponse est perdue, et la demande a pu être facturée.')}</p>
      <div className="actions">
        <button
          type="button"
          className="bouton"
          onClick={() => {
            reprendre()
            // Le bouton disparaît avec l'avis : le clavier et la page vont à l'encart, sans ouvrir le clavier du téléphone.
            requestAnimationFrame(() => {
              const titre = document.querySelector<HTMLElement>('.assistant summary')
              titre?.focus({ preventScroll: true })
              titre?.scrollIntoView({ block: 'start' })
            })
          }}
        >
          Revoir ma demande
        </button>
        <button
          type="button"
          className="bouton discret"
          onClick={() => {
            accuserPerte()
            apres()
          }}
        >
          Compris
        </button>
      </div>
    </div>
  )
}

/**
 * « Demander à Claude » : le parent écrit son envie, l'agent cherche avec le
 * moteur de l'application. L'envoi se paie : même porte des grands que le
 * comptage par photo. `sansCircuit` : l'écran sait déjà qu'aucun circuit n'est
 * possible, l'agent chercherait avec les mêmes rails et ne ferait que coûter.
 */
export function Assistant({ sansCircuit = false }: { sansCircuit?: boolean }) {
  const { envie, ouvert, deplier, etape, message, choix, souci, viser, chercherCle, ecrire, lancer, arreter, recommencer, revoir } = useAssistant()
  const cle = useCle((s) => s.cle)
  const { cotes, ouvrir, aller } = useMagasin()
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const [code, setCode] = useState<ReturnType<typeof tirerCode> | null>(null)
  const [tape, setTape] = useState('')
  const [faux, setFaux] = useState(false)
  // « Demander » touché sans rien d'écrit : on dit quoi faire.
  const [rien, setRien] = useState(false)
  // La demande est payée : un seul appui, ou un tapotement d'enfant, ne l'abandonne pas.
  const stop = useDeuxGestes(etape === 'attente')

  // À chaque étape, le clavier et le lecteur d'écran suivent ce qui vient d'apparaître.
  const corps = useRef<HTMLDivElement>(null)
  const vue = etape === 'saisie' && code ? 'code' : etape
  const avant = useRef(vue)
  useEffect(() => {
    if (avant.current === vue) return
    avant.current = vue
    const cible = corps.current?.querySelector<HTMLElement>(vue === 'code' ? 'input' : vue === 'saisie' ? 'textarea' : '[role=status]')
    cible?.focus({ preventScroll: true })
    corps.current?.scrollIntoView({ block: 'nearest' })
    // Sur un petit écran, le texte ne tient pas avec le champ : c'est le champ, et ses boutons, qui restent sous les yeux.
    if (vue === 'code') {
      corps.current?.querySelector('.actions')?.scrollIntoView({ block: 'nearest' })
      cible?.scrollIntoView({ block: 'nearest' })
    }
  }, [vue])

  // Revenu de Réglages, clé saisie : l'encart est tout en bas des idées, on y mène.
  const encart = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (!viser) return
    const tour = requestAnimationFrame(() => {
      useAssistant.setState({ viser: false })
      encart.current?.querySelector('summary')?.focus({ preventScroll: true })
      encart.current?.scrollIntoView({ block: 'start' })
    })
    return () => cancelAnimationFrame(tour)
  }, [viser])

  const demander = (e: FormEvent) => {
    e.preventDefault()
    if (envie.trim() === '') {
      setRien(true)
      corps.current?.querySelector('textarea')?.focus()
      return
    }
    setTape('')
    setFaux(false)
    setCode(tirerCode())
  }
  const confirmer = (e: FormEvent) => {
    e.preventDefault()
    if (!cle || !code) return
    if (!bonCode(tape, code)) {
      setFaux(true)
      setCode(tirerCode(Math.random, code))
      setTape('')
      return
    }
    setCode(null)
    void lancer(cle)
  }

  return (
    <details className="assistant" ref={encart} open={ouvert} onToggle={(e) => deplier(e.currentTarget.open)}>
      <summary>Demander à Claude</summary>
      <div ref={corps}>
      {!cle ? (
        <>
          <p>{typo('Claude peut chercher un circuit d’après votre envie, avec votre compte Anthropic (service payant).')}{envie.trim() !== '' && typo(` Votre envie vous attend ici : « ${envie.trim()} ».`)}</p>
          <button
            type="button"
            className="bouton"
            onClick={() => {
              chercherCle()
              viserCle()
              aller('reglages')
            }}
          >
            Saisir ma clé
          </button>
        </>
      ) : etape === 'attente' ? (
        <>
          <p className="avis attente" role="status" tabIndex={-1}>
            Claude essaie des circuits avec vos rails… Cela peut prendre une minute ou deux.
          </p>
          <button type="button" className="bouton" onClick={(e) => stop.appuyer(e, arreter)} {...stop.props}>
            {stop.arme ? 'Oui, arrêter et perdre la réponse' : 'Arrêter'}
          </button>
          <p className="note">Arrêter n’annule pas ce qui est déjà parti&nbsp;: cela peut être facturé.</p>
        </>
      ) : etape === 'reponse' ? (
        <>
          <p className="avis" role="status" tabIndex={-1}>
            {message}
          </p>
          <ul className="idees conseils-claude" aria-label="Circuits conseillés par Claude">
            {choix.map(({ proposition: p, pourquoi }) => (
              <li key={p.circuit.id} className="idee">
                <button type="button" className="apercu" onClick={() => ouvrir(p.circuit, 'ensemble')} aria-label={`Ouvrir le circuit ${p.etiquette}`}>
                  <Plan2D circuit={p.circuit} cat={cat} largeur={cotes.largeur} titre={`Plan du circuit ${p.etiquette}`} vignette />
                </button>
                <div className="resume">
                  <h2>{typo(p.etiquette)}</h2>
                  <p className="mesures-idee">{typo(`${p.rails} rails, ${taille(p.emprise.largeur, p.emprise.profondeur)}`)}</p>
                  <p>{pourquoi}</p>
                </div>
                <button type="button" className="bouton principal" onClick={() => ouvrir(p.circuit, 'ensemble')} aria-label={`Voir le circuit ${p.etiquette}`}>
                  <Icone nom="rouler" />
                  Voir ce circuit
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="bouton autre-envie" onClick={recommencer}>
            Une autre envie
          </button>
        </>
      ) : sansCircuit ? (
        <>
          <p>{typo('L’application ne trouve aucun circuit possible pour l’instant : Claude chercherait avec les mêmes rails et n’en trouverait pas non plus. Rien n’est envoyé, rien n’est facturé. Le message plus haut dit quoi changer.')}</p>
          {message && (
            <button type="button" className="bouton" onClick={revoir}>
              Revoir les derniers conseils
            </button>
          )}
        </>
      ) : code ? (
        <form className="question" onSubmit={confirmer} noValidate>
          <p>
            {typo('Votre phrase, la liste de vos rails et les circuits que l’application trouve partent chez Anthropic, qui peut les conserver selon ')}
            <a href={REGLES_ANTHROPIC} target="_blank" rel="noopener noreferrer">
              ses propres règles
            </a>
            {typo('. Si le modèle prévu décline, un autre de ses modèles peut répondre. N’y écrivez pas de nom. Une demande fait jusqu’à quatre échanges, facturés sur votre compte. Le prix n’a pas encore été mesuré : dans le pire des cas, il peut dépasser un dollar. Le prix exact se lit dans la console Anthropic.')}
          </p>
          <div className="code">
            <label htmlFor="code-assistant">
              Pour envoyer, tapez en chiffres&nbsp;: <strong className="mot">{code[0]}</strong>
            </label>
            <input id="code-assistant" type="text" inputMode="numeric" autoComplete="off" maxLength={8} value={tape} aria-invalid={faux} onChange={(e) => setTape(e.target.value)} />
          </div>
          {faux && (
            <p className="refus" role="alert">
              Ce n’est pas le bon nombre. En voici un autre.
            </p>
          )}
          <div className="actions">
            <button type="submit" className="bouton principal">
              Oui, envoyer et payer
            </button>
            <button type="button" className="bouton" onClick={() => setCode(null)}>
              Ne pas envoyer
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={demander}>
          <label className="envie" htmlFor="envie">
            Votre envie
          </label>
          <textarea id="envie" rows={3} maxLength={ENVIE_MAX} value={envie} placeholder="Un circuit avec un pont, qui tient dans 2 m sur 1 m 50" onChange={(e) => {
            setRien(false)
            ecrire(e.target.value)
          }} />
          {rien && (
            <p className="refus" role="alert">
              {typo('Écrivez d’abord votre envie, par exemple : un circuit avec un pont.')}
            </p>
          )}
          {souci && (
            <p className="avis alerte" role="alert">
              {typo(SOUCIS[souci])}
            </p>
          )}
          {(souci === 'cle' || souci === 'acces') && (
            <button
              type="button"
              className="bouton"
              onClick={() => {
                chercherCle()
                viserCle()
                aller('reglages')
              }}
            >
              Vérifier ma clé
            </button>
          )}
          <button type="submit" className="bouton" aria-disabled={envie.trim() === ''}>
            Demander
          </button>
          {message && (
            <button type="button" className="bouton" onClick={revoir}>
              Revoir les derniers conseils
            </button>
          )}
        </form>
      )}
      </div>
    </details>
  )
}
