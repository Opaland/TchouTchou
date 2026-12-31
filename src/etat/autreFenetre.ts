/**
 * Un onglet dupliqué emporte la mémoire de session du premier : il croit perdue une réponse que le premier attend
 * encore (issue 816). Il le demande aux autres fenêtres avant de s'y tenir. Le canal n'est ouvert que le temps utile.
 */
const canalDe = (nom: string) => (typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(nom))

/** Cette fenêtre attend la réponse `envoi` : elle le dit à qui le demande. Rend de quoi se taire, l'attente finie. */
export function direQuOnAttend(nom: string, envoi: string): () => void {
  const canal = canalDe(nom)
  if (!canal) return () => undefined
  canal.onmessage = (e: MessageEvent<unknown>) => {
    if ((e.data as { cherche?: unknown } | null)?.cherche === envoi) canal.postMessage({ attendue: envoi })
  }
  return () => canal.close()
}

/** La marque de l'envoi `envoi` était là au chargement : si une autre fenêtre l'attend encore, il n'est pas perdu. */
export function siAttendueAilleurs(nom: string, envoi: string, alors: () => void) {
  const canal = canalDe(nom)
  if (!canal) return
  const fin = setTimeout(() => canal.close(), 2000)
  canal.onmessage = (e: MessageEvent<unknown>) => {
    if ((e.data as { attendue?: unknown } | null)?.attendue !== envoi) return
    clearTimeout(fin)
    canal.close()
    alors()
  }
  canal.postMessage({ cherche: envoi })
}
