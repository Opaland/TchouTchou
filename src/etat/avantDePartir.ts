/**
 * Tant qu'une réponse payée est attendue, ou que des photos choisies ne sont pas parties, le navigateur demande avant
 * de fermer ou de recharger la page (issue 134). L'écoute s'en va avec l'attente : posée sans raison, elle ralentit le
 * retour sur la page. Safari sur iPhone n'en tient pas compte ; l'avis au chargement suivant reste donc nécessaire.
 */
export function retenirLaPage(actif: () => boolean, suivre: (change: () => void) => void) {
  if (typeof window === 'undefined') return
  const demander = (e: BeforeUnloadEvent) => e.preventDefault()
  let pose = false
  suivre(() => {
    if (actif() === pose) return
    pose = !pose
    if (pose) window.addEventListener('beforeunload', demander)
    else window.removeEventListener('beforeunload', demander)
  })
}
