// @vitest-environment jsdom
/** « Demander à Claude » contre le vrai client, le réseau remplacé : la clé ne fuit pas, et l'on ne paie pas plus qu'annoncé. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { catalogue, COTES_DEFAUT } from '../../src/domaine/pieces'
import { REQUETES_MAX } from '../../src/ia/assistant'
import { demanderConseil } from '../../src/ia/assistant-appel'

const CLE = 'sk-ant-essai-0123456789-abcdefghijklmnop'
const demande = { envie: 'un pont', inventaire: { 'droite-longue': 8, 'courbe-grande': 16 }, pieces: catalogue(COTES_DEFAUT) }
const reponse = (status: number, body: unknown) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const recherche = () =>
  reponse(200, { type: 'message', role: 'assistant', content: [{ type: 'tool_use', id: 'toolu_1', name: 'chercher_circuits', input: {} }], stop_reason: 'tool_use' })

function ecouter() {
  return (['log', 'info', 'warn', 'error', 'debug', 'trace'] as const).map((n) => vi.spyOn(console, n).mockImplementation(() => {}))
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('la clé', () => {
  const pannes: [string, () => Promise<Response>][] = [
    ...[400, 401, 403, 404, 413, 429, 500, 529].map(
      (s): [string, () => Promise<Response>] => [`statut ${s}`, async () => reponse(s, { type: 'error', error: { type: 'essai', message: `refus de ${CLE}` } })],
    ),
    ['réseau coupé', async () => Promise.reject(new TypeError(`échec ${CLE}`))],
    ['réponse illisible', async () => reponse(200, `pas du JSON ${CLE}`)],
  ]
  it.each(pannes)('%s : un seul envoi, et rien de la clé au journal ni dans le résultat', async (_nom, panne) => {
    const journal = ecouter()
    const reseau = vi.fn<typeof fetch>(panne)
    vi.stubGlobal('fetch', reseau)
    const issue = await demanderConseil(CLE, demande, async () => ({ trouve: 'caisse', retenu: {} }), new AbortController().signal)
    expect(issue.ok).toBe(false)
    expect(reseau).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(issue)).not.toContain(CLE)
    expect(journal.flatMap((j) => j.mock.calls).join(' ')).not.toContain(CLE)
  })

  it('elle ne voyage qu’en en-tête : ni dans l’adresse, ni dans la demande', async () => {
    const reseau = vi.fn<typeof fetch>(async () => recherche())
    vi.stubGlobal('fetch', reseau)
    await demanderConseil(CLE, demande, async () => ({ trouve: 'caisse', retenu: {} }), new AbortController().signal)
    for (const [adresse, options] of reseau.mock.calls) {
      expect(String(adresse)).toMatch(/^https:\/\/api\.anthropic\.com\//)
      expect(String(adresse)).not.toContain(CLE)
      expect(String(options?.body)).not.toContain(CLE)
    }
  })
})

describe('le coût', () => {
  it(`un modèle qui cherche sans fin est arrêté à ${REQUETES_MAX} échanges`, async () => {
    const reseau = vi.fn<typeof fetch>(async () => recherche())
    vi.stubGlobal('fetch', reseau)
    await demanderConseil(CLE, demande, async () => ({ trouve: 'caisse', retenu: {} }), new AbortController().signal)
    expect(reseau).toHaveBeenCalledTimes(REQUETES_MAX)
  })

  it('arrêtée pendant la recherche, la demande n’envoie plus rien', async () => {
    const reseau = vi.fn<typeof fetch>(async () => recherche())
    vi.stubGlobal('fetch', reseau)
    const arret = new AbortController()
    const issue = await demanderConseil(
      CLE,
      demande,
      async () => {
        arret.abort()
        throw new Error('abandon')
      },
      arret.signal,
    )
    expect(issue).toEqual({ ok: false, echec: 'abandon' })
    expect(reseau).toHaveBeenCalledTimes(1)
  })
})
