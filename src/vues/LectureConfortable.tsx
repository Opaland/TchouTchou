import { lectureConfortable, useLectureConfortable } from '../etat/lectureConfortable'
import { typo } from './typo'

/** L'interrupteur « Lecture confortable », dans Réglages : l'effet se voit aussitôt, sur cet écran même. */
export function LectureConfortable() {
  const actif = useLectureConfortable()
  return (
    <div className="calme">
      <label>
        <input type="checkbox" checked={actif} aria-describedby="aide-lecture-confortable" onChange={(e) => lectureConfortable.garder(e.target.checked)} />
        Lecture confortable
      </label>
      <p className="note" id="aide-lecture-confortable">
        {typo('Fond crème, texte gris très foncé, lettres, mots et lignes plus espacés, sur tous les écrans. Pour un enfant qui commence à lire, ou des yeux fatigués. Ce réglage vaut pour tout l’appareil et part avec la copie de secours. Ce qu’on imprime ne change pas.')}
      </p>
    </div>
  )
}
