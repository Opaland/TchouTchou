/**
 * Suit la hauteur d'une barre collée au-dessus du menu et la donne à la page (variable CSS `--barre`) :
 * ce qui reçoit le focus s'arrête au-dessus d'elle, quelle que soit la taille du texte.
 * Une barre qui n'est pas collée (écran bas) ne réserve rien. S'emploie comme `ref` ; rend le rangement.
 */
export function suivreBarre(barre: HTMLElement | null): (() => void) | undefined {
  if (!barre) return undefined
  const racine = document.documentElement
  const mesurer = () => racine.style.setProperty('--barre', getComputedStyle(barre).position === 'sticky' ? `${barre.offsetHeight}px` : '0px')
  mesurer()
  const veille = new ResizeObserver(mesurer)
  veille.observe(barre)
  window.addEventListener('resize', mesurer)
  return () => {
    veille.disconnect()
    window.removeEventListener('resize', mesurer)
    racine.style.removeProperty('--barre')
  }
}

/**
 * Marque la barre (`data-collee`) tant qu'elle est décalée de sa place, au-dessus de ce qui défile. Dans le fil de la
 * page, sa place finit juste avant l'élément suivant, ou au bas de son parent. S'emploie comme `suivreBarre`.
 */
export function direCollee(barre: HTMLElement | null): (() => void) | undefined {
  const parent = barre?.parentElement
  if (!barre || !parent) return undefined
  const mesurer = () => {
    const suivant = barre.nextElementSibling
    const page = getComputedStyle(parent)
    const place = suivant
      ? suivant.getBoundingClientRect().top - parseFloat(getComputedStyle(suivant).marginTop) - (parseFloat(page.rowGap) || 0)
      : parent.getBoundingClientRect().bottom - parseFloat(page.paddingBottom)
    barre.toggleAttribute('data-collee', place - barre.getBoundingClientRect().bottom > 1)
  }
  mesurer()
  const veille = new ResizeObserver(mesurer)
  veille.observe(parent)
  window.addEventListener('resize', mesurer)
  window.addEventListener('scroll', mesurer, { passive: true })
  return () => {
    veille.disconnect()
    window.removeEventListener('resize', mesurer)
    window.removeEventListener('scroll', mesurer)
  }
}
