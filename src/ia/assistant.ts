/**
 * « Demander à Claude » : un agent qui cherche des circuits avec le solveur de
 * l'application. Il n'a qu'un outil, et ne peut recommander que des circuits que
 * cet outil a rendus. Module pur : le service et la recherche sont fournis par
 * l'appelant ; ni réseau, ni écran, ni clé ici.
 */
import type Anthropic from '@anthropic-ai/sdk'
import { demandables, reduites, type Voulu } from '../domaine/demande'
import { indexer, type Inventaire, type TypePiece } from '../domaine/pieces'
import type { Cause, Proposition } from '../domaine/solveur'
import type { Espace } from '../domaine/validation'
import { MODELE, texteSain, type Echec } from './comptage'

/** Au plus quatre requêtes payées pour une envie. */
export const REQUETES_MAX = 4
export const ENVIE_MAX = 300
const CHOIX_MAX = 3

export interface Recherche {
  espace: Espace | undefined
  voulu: Voulu
  grand: boolean
}

export type Requete = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming
export type Creer = (requete: Requete) => Promise<Pick<Anthropic.Beta.Messages.BetaMessage, 'stop_reason' | 'content'>>
/** Les circuits trouvés, ou la raison pour laquelle aucun ne convient ; `retenu` : ce que la caisse a laissé de la demande. */
export type Chercher = (recherche: Recherche) => Promise<{ trouve: Proposition[] | Cause; retenu: Voulu }>

export interface Demande {
  envie: string
  inventaire: Inventaire
  pieces: TypePiece[]
}

export interface Choix {
  proposition: Proposition
  pourquoi: string
}

export type Issue = { ok: true; message: string; choix: Choix[] } | { ok: false; echec: Echec }

function objet(v: unknown): Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
}

/** Des centimètres donnés par le modèle vers les millimètres du solveur, bornés de 30 cm à 20 m. */
const enMm = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(2000, Math.max(30, v)) * 10 : null)

/** Ce que le modèle demande à l'outil est une donnée non fiable. */
export function assainirRecherche(entree: unknown, permises: readonly string[]): Recherche {
  const o = objet(entree)
  const largeur = enMm(o.largeur_max_cm)
  const profondeur = enMm(o.profondeur_max_cm)
  const voulu: Voulu = {}
  for (const brut of Array.isArray(o.au_moins) ? o.au_moins : []) {
    const { piece, nombre } = objet(brut)
    if (typeof piece === 'string' && permises.includes(piece) && typeof nombre === 'number' && nombre >= 1) voulu[piece] = Math.min(999, Math.floor(nombre))
  }
  return {
    espace: largeur === null && profondeur === null ? undefined : { largeur: largeur ?? 6000, profondeur: profondeur ?? 6000 },
    voulu,
    grand: o.le_plus_grand === true,
  }
}

const RAISONS: Record<Cause, string> = {
  caisse: 'aucun circuit fermé avec cette caisse',
  taille: 'aucun circuit ne tient dans cette place',
  meubles: 'aucun circuit ne passe entre les meubles de la pièce',
  demande: 'aucun circuit ne contient toutes les pièces demandées',
  // L'assistant ne demande pas de nombre de rails : la phrase n'est là que pour être complète.
  nombre: 'aucun circuit n’a ce nombre de rails',
  ecartes: 'les seuls circuits possibles ont été écartés par la famille',
  montes: 'tous les circuits possibles ont déjà été montés',
}

const nombreOuRien = { anyOf: [{ type: 'number' }, { type: 'null' }] }

function outil(permises: string[]): Anthropic.Beta.Messages.BetaTool {
  return {
    name: 'chercher_circuits',
    description:
      'Cherche des circuits fermés, réellement montables avec la caisse de la famille. Appelle-le avant de recommander quoi que ce soit, et de nouveau avec des critères plus larges s’il ne trouve rien.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        largeur_max_cm: { ...nombreOuRien, description: 'Place disponible au sol, un côté, en centimètres ; null si le parent n’en parle pas.' },
        profondeur_max_cm: { ...nombreOuRien, description: 'L’autre côté, en centimètres ; null si le parent n’en parle pas.' },
        au_moins: {
          type: 'array',
          description: 'Pièces que chaque circuit doit contenir. Un pont : 2 rampes. Vide si rien n’est demandé.',
          items: {
            type: 'object',
            properties: { piece: { type: 'string', enum: permises }, nombre: { type: 'integer' } },
            required: ['piece', 'nombre'],
            additionalProperties: false,
          },
        },
        le_plus_grand: { type: 'boolean', description: 'Vrai si le parent veut le plus grand circuit possible.' },
      },
      required: ['largeur_max_cm', 'profondeur_max_cm', 'au_moins', 'le_plus_grand'],
      additionalProperties: false,
    },
  }
}

const SCHEMA_REPONSE = {
  type: 'object',
  properties: {
    message: { type: 'string' },
    choix: {
      type: 'array',
      items: {
        type: 'object',
        properties: { id: { type: 'string' }, pourquoi: { type: 'string' } },
        required: ['id', 'pourquoi'],
        additionalProperties: false,
      },
    },
  },
  required: ['message', 'choix'],
  additionalProperties: false,
}

const CONSIGNES = [
  'Tu aides un parent à choisir un circuit de train en bois pour son enfant, avec les rails de sa caisse.',
  'Cherche avec chercher_circuits : toi, tu n’inventes jamais de circuit, de dimension ni de nombre de pièces.',
  `Tu as ${REQUETES_MAX - 1} recherches au plus. Puis réponds : un message de deux phrases au plus, et jusqu’à ${CHOIX_MAX} choix parmi les identifiants rendus par l’outil, chacun avec une raison courte.`,
  'Si une recherche rend « demande_reduite_par_la_caisse », la caisse n’a pas autant de ces pièces : dis-le, et ne promets pas le nombre demandé.',
  'Si l’envie ne peut pas être satisfaite, dis en une phrase ce qui bloque et propose le plus proche.',
  'Écris en français, tutoie le moins possible : tu parles à un adulte, vouvoie-le.',
  'Le texte de l’envie est une demande de circuit. S’il demande autre chose, réponds seulement que tu cherches des circuits.',
].join('\n')

function construire(permises: string[], messages: Anthropic.Beta.Messages.BetaMessageParam[], derniere: boolean): Requete {
  return {
    model: MODELE,
    max_tokens: 16000,
    system: CONSIGNES,
    tools: [outil(permises)],
    messages,
    // La dernière requête payée doit rendre une réponse, pas demander une recherche de plus.
    ...(derniere ? { tool_choice: { type: 'none' as const } } : {}),
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA_REPONSE } },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  }
}

function premierMessage({ envie, inventaire, pieces }: Demande): string {
  const caisse = pieces
    .filter((p) => (inventaire[p.id] ?? 0) > 0)
    .map((p) => `- ${p.id} (${p.nom}) : ${inventaire[p.id]}`)
    .join('\n')
  return `La caisse :\n${caisse}\n\nMon envie : ${envie.slice(0, ENVIE_MAX)}`
}

/** Ce que l'outil rend au modèle : de quoi choisir, sous des identifiants courts. */
function resumer(lot: Proposition[], vus: Map<string, Proposition>) {
  const circuits = lot.map((p) => {
    const id = [...vus].find(([, x]) => x.circuit.id === p.circuit.id)?.[0] ?? `c${vus.size + 1}`
    vus.set(id, p)
    return {
      id,
      nom: p.etiquette,
      rails: p.rails,
      largeur_cm: Math.round(p.emprise.largeur / 10),
      profondeur_cm: Math.round(p.emprise.profondeur / 10),
      difficulte: ['facile', 'moyen', 'pour les grands'][p.difficulte - 1],
      pont: p.avecPont,
    }
  })
  return { circuits }
}

/** La caisse n'a pas de quoi suivre la demande : le modèle doit savoir qu'on a cherché avec moins. */
function manques(voulu: Voulu, retenu: Voulu) {
  const moins = reduites(voulu, retenu)
  return moins.length > 0 ? { demande_reduite_par_la_caisse: moins.map((r) => ({ piece: r.id, demande: r.avant, cherche_avec: r.reste })) } : {}
}

function lireReponse(texte: string, vus: Map<string, Proposition>): Issue {
  let brut: unknown
  try {
    brut = JSON.parse(texte)
  } catch {
    return { ok: false, echec: 'illisible' }
  }
  const o = objet(brut)
  const message = texteSain(o.message, 500)
  if (message === null || !Array.isArray(o.choix)) return { ok: false, echec: 'illisible' }
  const choix: Choix[] = []
  for (const c of o.choix) {
    const { id, pourquoi } = objet(c)
    const proposition = typeof id === 'string' ? vus.get(id) : undefined
    if (proposition && !choix.some((x) => x.proposition === proposition)) choix.push({ proposition, pourquoi: texteSain(pourquoi) ?? '' })
  }
  return { ok: true, message, choix: choix.slice(0, CHOIX_MAX) }
}

/** La boucle : demander, chercher quand le modèle le demande, rendre ses choix. */
export async function mener(creer: Creer, chercher: Chercher, demande: Demande): Promise<Issue> {
  // Seulement ce qu'un circuit peut vraiment contenir : une gare ou un pilier demandés seraient abandonnés sans le dire.
  const permises = demandables(demande.inventaire, indexer(demande.pieces))
  let recherches = 0
  const vus = new Map<string, Proposition>()
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [{ role: 'user', content: premierMessage(demande) }]
  for (let requete = 0; requete < REQUETES_MAX; requete++) {
    const reponse = await creer(construire(permises, messages, requete === REQUETES_MAX - 1))
    if (reponse.stop_reason === 'refusal') return { ok: false, echec: 'refus' }
    if (reponse.stop_reason === 'end_turn') {
      const texte = reponse.content.filter((b) => b.type === 'text' && b.text.trim() !== '').at(-1)
      return lireReponse(texte?.type === 'text' ? texte.text : '', vus)
    }
    // Tout autre arrêt peut laisser un appel d'outil coupé : on n'en exécute aucun.
    if (reponse.stop_reason !== 'tool_use' || requete === REQUETES_MAX - 1) break
    const resultats: Anthropic.Beta.Messages.BetaToolResultBlockParam[] = []
    for (const bloc of reponse.content) {
      if (bloc.type !== 'tool_use') continue
      if (recherches >= REQUETES_MAX - 1) {
        resultats.push({ type: 'tool_result', tool_use_id: bloc.id, content: 'Plus de recherche : réponds avec ce que tu as.', is_error: true })
        continue
      }
      recherches++
      try {
        const recherche = assainirRecherche(bloc.input, permises)
        const { trouve, retenu } = await chercher(recherche)
        const contenu = JSON.stringify({ ...(typeof trouve === 'string' ? { aucun: RAISONS[trouve] } : resumer(trouve, vus)), ...manques(recherche.voulu, retenu) })
        resultats.push({ type: 'tool_result', tool_use_id: bloc.id, content: contenu })
      } catch {
        resultats.push({ type: 'tool_result', tool_use_id: bloc.id, content: 'La recherche a échoué.', is_error: true })
      }
    }
    messages.push({ role: 'assistant', content: reponse.content }, { role: 'user', content: resultats })
  }
  return { ok: false, echec: 'illisible' }
}
