import { useId, useRef, useState, type FormEvent } from 'react'
import { tirerCode } from './codeAdulte'
import { Icone } from './Icone'
import { typo } from './typo'

/**
 * La porte des grands : un nombre écrit en lettres, à taper en chiffres. Un enfant qui ne lit pas
 * encore ne passe pas, même en tapant partout ; pour lui, un dessin et une phrase courte.
 * Le champ garde ce qui est tapé : c'est à « Entrer » que le nombre se juge.
 */
const PHRASE = 'Va chercher un grand'

function dire() {
  const phrase = new SpeechSynthesisUtterance(`${PHRASE}.`)
  phrase.lang = 'fr-FR'
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(phrase)
}

export function PorteAdulte({ entrer }: { entrer: () => void }) {
  const id = useId()
  const [code] = useState(() => tirerCode())
  const [tape, setTape] = useState('')
  const [refus, setRefus] = useState<'vide' | 'faux' | null>(null)
  const champ = useRef<HTMLInputElement>(null)
  const voix = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'

  const essayer = (e: FormEvent) => {
    e.preventDefault()
    const chiffres = tape.replace(/\s/g, '')
    if (chiffres !== '' && /^\d+$/.test(chiffres) && Number(chiffres) === code[1]) {
      entrer()
      return
    }
    setRefus(chiffres === '' ? 'vide' : 'faux')
    champ.current?.focus()
  }

  return (
    <form className="porte" onSubmit={essayer} noValidate>
      <p className="pour-enfant">
        <Icone nom="reglages" />
        <span>{PHRASE}</span>
        {/* Pour l'enfant qui ne lit pas encore : la phrase se fait entendre, là où l'appareil sait parler. */}
        {voix && (
          <button type="button" className="bouton discret ecouter" aria-label={`Écouter : ${PHRASE}`} onClick={dire}>
            <Icone nom="son" />
          </button>
        )}
      </p>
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
            maxLength={6}
            aria-invalid={refus !== null}
            aria-describedby={refus ? `${id}-refus` : undefined}
            value={tape}
            onChange={(e) => {
              setTape(e.target.value)
              setRefus(null)
            }}
          />
          <button type="submit" className="bouton principal">
            Entrer
          </button>
        </div>
      </div>
      {refus && (
        <p id={`${id}-refus`} className="refus" role="alert">
          {refus === 'vide' ? 'Tapez en chiffres le nombre écrit en lettres ci‑dessus.' : 'Ce n’est pas le bon nombre.'}
        </p>
      )}
    </form>
  )
}
