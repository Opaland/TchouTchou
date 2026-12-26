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
