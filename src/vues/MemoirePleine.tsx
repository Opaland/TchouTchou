import { useLayoutEffect, useRef, type MouseEvent } from 'react'
import { useJeu } from '../jeu/etat'
import { useMagasin } from '../etat/magasin'
import { useRefus } from '../etat/refus'
import { viserSection } from '../etat/section'
import { typo } from './typo'

/** Ce qui est fait se voit à l'écran mais ne sera pas retrouvé : on le dit une fois, avec de quoi le sauver. */
export function MemoirePleine() {
  const montrer = useRefus((s) => s.refuse && !s.lu)
  // Le dernier geste hors de la phrase (celui qui l'a fait venir, ou un autre depuis) : au clavier, « Compris » y
  // ramène. Tabuler jusqu'à la phrase n'est pas un geste.
  const avant = useRef<Element | null>(null)
  useLayoutEffect(() => {
    if (!montrer) return
    avant.current = document.activeElement
    const noter = (e: Event) => {
      if (e.target instanceof Element && !e.target.closest('.memoire-pleine')) avant.current = e.target.closest('button, input, select, a, summary')
    }
    document.addEventListener('click', noter, true)
    document.addEventListener('input', noter, true)
    return () => {
      document.removeEventListener('click', noter, true)
      document.removeEventListener('input', noter, true)
    }
  }, [montrer])
  if (!montrer) return null
  const lu = () => useRefus.setState({ lu: true })
  const compris = (e: MouseEvent) => {
    // Au doigt ou à la souris, rien à rendre : redonner le focus à un champ ouvrirait le clavier du téléphone.
    if (e.detail === 0) {
      const la = avant.current
      if (la instanceof HTMLElement && la !== document.body && la.isConnected) la.focus()
      else {
        const titre = document.querySelector<HTMLElement>('main h1')
        if (titre) {
          titre.tabIndex = -1
          titre.focus({ preventScroll: true })
        }
      }
    }
    lu()
  }
  return (
    <div className="memoire-pleine" role="alert">
      <p>{typo('Cet appareil n’enregistre pas : sa mémoire est pleine ou bloquée. Pour garder votre caisse et vos circuits, allez dans Réglages, « Enregistrer une copie ».')}</p>
      <div className="actions">
        <button
          type="button"
          className="bouton"
          onClick={() => {
            lu()
            const m = useMagasin.getState()
            if (m.atelier) m.fermerAtelier()
            // Depuis le jeu aussi : on le quitte pour les montrer.
            useJeu.getState().ceder()
            viserSection('copie')
            m.aller('reglages')
          }}
        >
          Aller aux Réglages
        </button>
        <button type="button" className="bouton discret" onClick={compris}>
          Compris
        </button>
      </div>
    </div>
  )
}
