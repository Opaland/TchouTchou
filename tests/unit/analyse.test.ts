import { beforeEach, describe, expect, it, vi } from 'vitest'
import { catalogue, COTES_DEFAUT } from '../../src/domaine/pieces'

const reglages: Array<Record<string, unknown>> = []
const demandes: Array<Record<string, unknown>> = []

vi.mock('@anthropic-ai/sdk', () => {
  class APIError extends Error {}
  class Client {
    static APIError = APIError
    static APIUserAbortError = class extends APIError {}
    static APIConnectionError = class extends APIError {}
    static APIConnectionTimeoutError = class extends APIError {}
    beta = {
      messages: {
        create: (demande: Record<string, unknown>) => {
          demandes.push(demande)
          return Promise.resolve({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"photos":[]}' }] })
        },
      },
    }
    constructor(options: Record<string, unknown>) {
      reglages.push(options)
    }
  }
  return { default: Client }
})

describe('analyser', () => {
  beforeEach(() => {
    reglages.length = 0
    demandes.length = 0
  })

  it('n’attend pas plus des trois minutes annoncées à l’écran, et ne renvoie jamais d’elle-même', async () => {
    const { analyser, DELAI_MS } = await import('../../src/ia/analyse')
    const issue = await analyser('sk-ant-essai', catalogue(COTES_DEFAUT), [{ mediaType: 'image/jpeg', donnees: 'AAAA' }])
    expect(issue.ok).toBe(true)
    expect(DELAI_MS).toBe(3 * 60 * 1000)
    expect(reglages).toHaveLength(1)
    expect(reglages[0]!.timeout).toBe(180_000)
    // Une analyse par appui : c'est le parent qui décide de réessayer, et de payer.
    expect(reglages[0]!.maxRetries).toBe(0)
    expect(demandes).toHaveLength(1)
    expect(demandes[0]!.fallbacks).toBe('default')
  })
})
