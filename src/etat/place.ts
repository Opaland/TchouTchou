// Où l'on en était dans une liste quand on a ouvert un circuit, pour y revenir en quittant sa fiche.
// On retient la carte, pas seulement une hauteur : la liste peut se recalculer, ou un bloc s'ajouter au-dessus.

interface Place {
  liste: string
  y: number
  /** La carte ouverte : son circuit, sa hauteur à l'écran et le bouton touché. */
  carte: { id: string; haut: number; bouton: number } | null
}

/** Au-delà, la liste ne bouge plus toute seule : la suggestion de pièces met une à deux secondes à se calculer. */
const VEILLE_MS = 4000
/** Dès que la personne agit, c'est elle qui décide de ce qu'elle regarde. */
const GESTES = ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const

let place: Place | null = null

const chercher = (id: string) => document.querySelector<HTMLElement>(`[data-carte="${CSS.escape(id)}"]`)

/** À appeler au moment du choix, la liste encore peinte : une fois la fiche là, le navigateur a déjà bougé. */
export function retenirPlace(liste: string, id: string) {
  const carte = chercher(id)
  place = {
    liste,
    y: window.scrollY,
    carte: carte && { id, haut: carte.getBoundingClientRect().top, bouton: [...carte.querySelectorAll('button')].findIndex((b) => b === document.activeElement) },
  }
}

/** La liste a changé : on y reviendra par le haut. */
export function oublierPlace() {
  place = null
}

/**
 * Rend sa place à cette liste, et l'y garde tant qu'elle finit de se peindre. Rend de quoi arrêter la veille,
 * ou null s'il n'y a rien à rendre. Une place ne sert qu'une fois.
 */
export function rendrePlace(liste: string): (() => void) | null {
  const due = place
  place = null
  if (due?.liste !== liste) return null
  let focusRendu = false
  const poser = () => {
    const carte = due.carte && chercher(due.carte.id)
    if (!due.carte || !carte) {
      window.scrollTo(0, due.y)
      return
    }
    window.scrollBy(0, carte.getBoundingClientRect().top - due.carte.haut)
    if (focusRendu) return
    focusRendu = true
    carte.querySelectorAll('button')[due.carte.bouton]?.focus({ preventScroll: true })
  }
  const veille = new ResizeObserver(poser)
  const finir = () => {
    veille.disconnect()
    window.clearTimeout(fin)
    for (const g of GESTES) window.removeEventListener(g, finir)
  }
  const fin = window.setTimeout(finir, VEILLE_MS)
  for (const g of GESTES) window.addEventListener(g, finir, { passive: true })
  poser()
  veille.observe(document.body)
  return finir
}
