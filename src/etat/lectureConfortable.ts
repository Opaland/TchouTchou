import { creerInterrupteur } from './interrupteur'

/** « Lecture confortable » : un attribut sur la racine, que lit src/styles/lecture.css. Au chargement, public/lecture.js le pose avant le premier dessin. */
export const lectureConfortable = creerInterrupteur('tchoutchou-lecture-confortable-v1', (actif) => {
  if (typeof document === 'undefined') return
  if (actif) document.documentElement.setAttribute('data-lecture', 'confortable')
  else document.documentElement.removeAttribute('data-lecture')
})
export const useLectureConfortable = () => lectureConfortable.use((s) => s.actif)
