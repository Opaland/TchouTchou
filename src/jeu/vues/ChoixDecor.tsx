/** Le décor autour des rails : un gros dessin par décor, qui dit son nom quand on le touche. */
import { useState } from 'react'
import { dire, gainVoix } from '../../etat/voix'
import { DESSINS_THEMES, DITS_THEMES, garderTheme, lireTheme, NOMS_THEMES, THEMES, type Theme } from '../theme'
import './decors.css'

export function ChoixDecor() {
  const [choisi, setChoisi] = useState(lireTheme)
  const choisir = (t: Theme) => {
    garderTheme(t)
    setChoisi(t)
    dire(DITS_THEMES[t], gainVoix())
  }
  return (
    <>
      <h2 id="jeu-decor">Le décor</h2>
      <div className="jeu-decors" role="group" aria-labelledby="jeu-decor">
        {THEMES.map((t) => (
          <button key={t} type="button" aria-pressed={t === choisi} onClick={() => choisir(t)}>
            <span aria-hidden="true">{DESSINS_THEMES[t]}</span>
            {NOMS_THEMES[t]}
          </button>
        ))}
      </div>
    </>
  )
}
