/**
 * L'appel à Anthropic, depuis le navigateur : le site n'a pas de serveur.
 * La clé vient de l'appareil du parent et ne sert qu'ici. Aucune erreur n'est
 * journalisée ni affichée telle quelle : seul son genre remonte à l'écran.
 */
import Anthropic from '@anthropic-ai/sdk'
import type { TypePiece } from '../domaine/pieces'
import { construireRequete, interpreterMessage, type Echec, type ImageEnvoyee, type Resultat } from './comptage'

/**
 * Ce qu'un refus du service veut dire pour le parent : réessayer n'aide que
 * pour une surcharge ou une limite passagère.
 */
export function genreDuRefus(statut: number | undefined, message: string): Echec {
  if (statut === 401) return 'cle'
  // La clé est bonne, mais ce compte n'a pas droit à ce modèle.
  if (statut === 403) return 'acces'
  // Le service n'a pas de code à part pour un compte sans crédit : il le dit dans son message.
  if (statut === 402 || (statut === 400 && /credit balance/i.test(message))) return 'credit'
  if (statut === 429) return 'limite'
  if (statut === 413) return 'lourd'
  if (statut === 404) return 'version'
  // Photo refusée, réglage du compte, demande périmée : le service ne dit pas laquelle, on ne promet rien.
  if (statut === 400) return 'demande'
  if (statut !== undefined && statut >= 500) return 'surcharge'
  return 'autre'
}

export function genre(erreur: unknown): Echec | 'abandon' {
  if (erreur instanceof Anthropic.APIUserAbortError) return 'abandon'
  if (erreur instanceof Anthropic.APIConnectionTimeoutError) return 'delai'
  if (erreur instanceof Anthropic.APIConnectionError) return 'reseau'
  if (erreur instanceof Anthropic.APIError) return genreDuRefus(erreur.status, String(erreur.message))
  return 'autre'
}

/** Au-delà, l'attente est abandonnée. L'écran d'attente annonce « trois minutes au plus » : les deux vont ensemble. */
export const DELAI_MS = 180_000

export type Issue = Resultat | { ok: false; echec: 'abandon' }

export async function analyser(cle: string, pieces: TypePiece[], images: ImageEnvoyee[], signal?: AbortSignal): Promise<Issue> {
  try {
    const client = new Anthropic({
      apiKey: cle,
      // Voulu : la clé est celle du parent, saisie sur son appareil ; il n'y a pas de serveur pour la garder.
      dangerouslyAllowBrowser: true,
      // Une analyse par appui, jamais deux : c'est le parent qui décide de réessayer, et de payer.
      maxRetries: 0,
      timeout: DELAI_MS,
    })
    const message = await client.beta.messages.create(construireRequete(pieces, images), { signal })
    return interpreterMessage(message, pieces.map((p) => p.id), images.length)
  } catch (erreur) {
    return { ok: false, echec: genre(erreur) }
  }
}
