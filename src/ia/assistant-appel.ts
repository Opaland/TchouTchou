/**
 * L'agent contre le vrai service : le client Anthropic, la clé du parent, et la
 * boucle de `assistant.ts`. Chargé seulement quand on le demande, comme le
 * comptage par photo. Aucune erreur n'est journalisée ni affichée telle quelle.
 */
import Anthropic from '@anthropic-ai/sdk'
import { DELAI_MS, genre } from './analyse'
import { mener, type Chercher, type Demande, type Issue } from './assistant'

export async function demanderConseil(cle: string, demande: Demande, chercher: Chercher, signal: AbortSignal): Promise<Issue | { ok: false; echec: 'abandon' }> {
  try {
    // Comme pour le comptage : la clé est celle du parent, et rien n'est renvoyé sans son appui.
    const client = new Anthropic({ apiKey: cle, dangerouslyAllowBrowser: true, maxRetries: 0, timeout: DELAI_MS })
    return await mener((requete) => client.beta.messages.create(requete, { signal }), chercher, demande)
  } catch (erreur) {
    return { ok: false, echec: genre(erreur) }
  }
}
