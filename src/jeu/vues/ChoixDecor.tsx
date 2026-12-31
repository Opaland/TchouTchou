/**
 * Le décor autour des rails. En haut du menu, à côté de « Retour » (`children`) : un bouton qu'on voit sans
 * défiler, et dessous, quand on le touche, un gros dessin par décor, qui dit son nom.
 */
import { useState, type ReactNode } from 'react'
import { dire, gainVoix } from '../../etat/voix'
import { DESSINS_THEMES, DITS_THEMES, garderTheme, lireTheme, NOMS_THEMES, THEMES, type Theme } from '../theme'
import './decors.css'

export function ChoixDecor({ children }: { children: ReactNode }) {
  const [choisi, setChoisi] = useState(lireTheme)
  const [ouvert, setOuvert] = useState(false)
  const choisir = (t: Theme) => {
    garderTheme(t)
    setChoisi(t)
    dire(DITS_THEMES[t], gainVoix())
  }
  return (
    <div className="jeu-entete">
      {children}
      <button type="button" className="jeu-ouvrir-decor" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>
        <span aria-hidden="true">{DESSINS_THEMES[choisi]}</span>
        Le décor
      </button>
      {ouvert && (
        <div className="jeu-decors" role="group" aria-label="Le décor">
          {THEMES.map((t) => (
            <button key={t} type="button" aria-pressed={t === choisi} onClick={() => choisir(t)}>
              <span aria-hidden="true">{DESSINS_THEMES[t]}</span>
              {NOMS_THEMES[t]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
