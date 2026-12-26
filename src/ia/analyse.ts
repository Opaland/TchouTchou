/**
 * L'appel à Anthropic, depuis le navigateur : le site n'a pas de serveur.
 * La clé vient de l'appareil du parent et ne sert qu'ici. Aucune erreur n'est
 * journalisée ni affichée telle quelle : seul son genre remonte à l'écran.
 */
import Anthropic from '@anthropic-ai/sdk'
import type { TypePiece } from '../domaine/pieces'
import { construireRequete, interpreterMessage, type Echec, type ImageEnvoyee, type Resultat } from './comptage'

function genre(erreur: unknown): Echec | 'abandon' {
  if (erreur instanceof Anthropic.APIUserAbortError) return 'abandon'
  if (erreur instanceof Anthropic.AuthenticationError || erreur instanceof Anthropic.PermissionDeniedError) return 'cle'
  if (erreur instanceof Anthropic.RateLimitError || erreur instanceof Anthropic.InternalServerError) return 'quota'
  if (erreur instanceof Anthropic.APIConnectionError) return 'reseau'
  if (erreur instanceof Anthropic.APIError) return erreur.status === 402 ? 'quota' : 'autre'
  return 'autre'
}

export type Issue = Resultat | { ok: false; echec: 'abandon' }

export async function analyser(cle: string, pieces: TypePiece[], images: ImageEnvoyee[], signal?: AbortSignal): Promise<Issue> {
  try {
    const client = new Anthropic({
      apiKey: cle,
      // Voulu : la clé est celle du parent, saisie sur son appareil ; il n'y a pas de serveur pour la garder.
      dangerouslyAllowBrowser: true,
      maxRetries: 1,
      timeout: 180_000,
    })
    const message = await client.beta.messages.create(construireRequete(pieces, images), { signal })
    return interpreterMessage(message, pieces.map((p) => p.id))
  } catch (erreur) {
    return { ok: false, echec: genre(erreur) }
  }
}
