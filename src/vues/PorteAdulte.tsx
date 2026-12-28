import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { bonCode, enChiffresLatins, tirerCode } from './codeAdulte'
import { GAINS, lirePreferences } from '../etat/preferences'
import { Icone } from './Icone'
import { typo } from './typo'

const PHRASE = 'Va chercher un grand'
/** Le temps que le haut-parleur reste allumé : à peu près celui de la phrase. */
const DUREE_PAROLE = 2200

/** Un enfant qui donne la main à un grand : le dessin dit à qui est cette porte, sans un mot. */
function GrandEtPetit() {
  return (
    <svg className="grand-et-petit" viewBox="0 0 96 96" role="img" aria-label="Un enfant qui donne la main à un grand">
      <circle cx="34" cy="16" r="11" fill="#f2c9a0" stroke="#1f2a25" strokeWidth="3" />
      <path d="M20 86V48a14 14 0 0 1 28 0v38" fill="#1f5d4a" stroke="#1f2a25" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="72" cy="42" r="8.5" fill="#f2c9a0" stroke="#1f2a25" strokeWidth="3" />
      <path d="M62 86V64a10 10 0 0 1 20 0v22" fill="#d63a2f" stroke="#1f2a25" strokeWidth="3" strokeLinejoin="round" />
      <path d="M48 56l14 8" fill="none" stroke="#1f2a25" strokeWidth="4" strokeLinecap="round" />
      <path d="M12 88h76" fill="none" stroke="#1f2a25" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

/**
 * La porte des grands : un nombre écrit en lettres, à taper en chiffres. Un enfant qui ne lit pas
 * encore ne passe pas, même en tapant partout ; pour lui, un dessin, une phrase courte et sa voix.
 * Le champ garde ce qui est tapé : c'est à « Entrer » que le nombre se juge. Après un refus, un
 * autre nombre est demandé : on ne passe pas en essayant la liste.
 */
export function PorteAdulte({ entrer, attendu = false }: { entrer: () => void; attendu?: boolean }) {
  const id = useId()
  const [code, setCode] = useState(() => tirerCode())
  const [tape, setTape] = useState('')
  const [refus, setRefus] = useState<'vide' | 'faux' | null>(null)
  const [parle, setParle] = useState(false)
  const champ = useRef<HTMLInputElement>(null)
  const message = useRef<HTMLParagraphElement>(null)
  // Le refus se lit : sur un écran bas, il passerait sous le menu.
  useEffect(() => {
    if (refus) message.current?.scrollIntoView({ block: 'nearest' })
  }, [refus, code])
  const voix = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
  // Les voix coupées dans « Au calme » : pas de bouton qui ne dirait rien.
  const [volume] = useState(() => GAINS[lirePreferences().volumes.voix])

  // Un adulte venu exprès (« Saisir ma clé ») trouve le champ prêt ; sinon rien n'ouvre le clavier.
  useEffect(() => {
    if (attendu) champ.current?.focus()
  }, [attendu])

  useEffect(() => {
    if (!parle) return
    const fin = window.setTimeout(() => setParle(false), DUREE_PAROLE)
    return () => window.clearTimeout(fin)
  }, [parle])
  // La porte quittée, la voix se tait.
  useEffect(() => () => (voix ? window.speechSynthesis.cancel() : undefined), [voix])

  const dire = () => {
    const phrase = new SpeechSynthesisUtterance(`${PHRASE}.`)
    phrase.lang = 'fr-FR'
    phrase.volume = volume
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(phrase)
    setParle(true)
  }

  const essayer = (e: FormEvent) => {
    e.preventDefault()
    if (bonCode(tape, code)) {
      entrer()
      return
    }
    if (enChiffresLatins(tape) === '') {
      // Rien de tapé : souvent un petit doigt. On le dit, sans ouvrir le clavier.
      setRefus('vide')
      return
    }
    setRefus('faux')
    setCode(tirerCode(Math.random, code))
    setTape('')
    champ.current?.focus()
  }

  return (
    <form className="porte" onSubmit={essayer} noValidate>
      <div className="pour-enfant">
        <GrandEtPetit />
        <p className="phrase">{PHRASE}</p>
        {/* Pour l'enfant qui ne lit pas encore : la phrase se fait entendre, là où l'appareil sait parler. */}
        {voix && volume > 0 && (
          <button type="button" className="ecouter" aria-label={`Écouter : ${PHRASE}`} data-parle={parle ? 'oui' : 'non'} onClick={dire}>
            <Icone nom="son" />
          </button>
        )}
      </div>
      <p className="note">{typo('Ici, on change les mesures des rails, la copie de secours et la clé du comptage par photo.')}</p>
      <div className="code">
        <label htmlFor={`${id}-code`}>
          Pour entrer, tapez en chiffres : <strong className="mot">{code[0]}</strong>
        </label>
        <div className="saisie">
          <input
            id={`${id}-code`}
            ref={champ}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={8}
            aria-invalid={refus === 'faux'}
            aria-describedby={refus ? `${id}-refus` : undefined}
            value={tape}
            onChange={(e) => {
              setTape(e.target.value)
              setRefus(null)
            }}
          />
          <button type="submit" className="bouton">
            Entrer
          </button>
        </div>
      </div>
      {refus && (
        <p id={`${id}-refus`} ref={message} className="refus" role="alert">
          {refus === 'vide' ? 'Tapez en chiffres le nombre écrit en lettres.' : 'Ce n’est pas le bon nombre. En voici un autre, à taper en chiffres.'}
        </p>
      )}
    </form>
  )
}
