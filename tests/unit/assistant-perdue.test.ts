// @vitest-environment jsdom
/** Une demande à Claude partie, puis la page rechargée : la suivante doit le savoir (issue 761). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Issue } from '../../src/ia/assistant'

const service = vi.hoisted(() => ({ demanderConseil: vi.fn() }))
vi.mock('../../src/ia/assistant-appel', () => service)

const NOM = 'tchoutchou-envoi-claude'
const CLE = 'sk-ant-essai-0123456789-abcdefghijklmnop'

/** Une page qui s'ouvre : tous les modules repartent de zéro, le stockage de l'onglet reste. */
async function ouvrirPage() {
  vi.resetModules()
  return (await import('../../src/etat/assistant')).useAssistant
}
type Page = Awaited<ReturnType<typeof ouvrirPage>>

/** Lance une demande et attend qu'elle soit partie. */
async function envoyer(page: Page) {
  page.setState({ envie: 'un pont' })
  const fin = page.getState().lancer(CLE)
  await vi.waitFor(() => expect(service.demanderConseil).toHaveBeenCalled())
  return fin
}

beforeEach(() => {
  sessionStorage.clear()
  service.demanderConseil.mockReset()
})
afterEach(() => vi.useRealTimers())

describe('la demande à Claude perdue par un rechargement', () => {
  it('se dit jusqu’à « Compris », et l’envie revient', async () => {
    service.demanderConseil.mockReturnValue(new Promise(() => undefined))
    void envoyer(await ouvrirPage())
    await vi.waitFor(() => expect(sessionStorage.getItem(NOM)).not.toBeNull())
    expect(JSON.stringify({ ...sessionStorage })).not.toContain(CLE)
    expect((await ouvrirPage()).getState()).toMatchObject({ perdue: true, envie: 'un pont', etape: 'saisie' })
    // Rechargée deux fois avant qu'on ait vu l'avis : il est toujours là.
    const page = await ouvrirPage()
    expect(page.getState()).toMatchObject({ perdue: true, envie: 'un pont' })
    page.getState().reprendre()
    expect(page.getState()).toMatchObject({ perdue: false, ouvert: true, envie: 'un pont' })
    // Partir chercher sa clé peut recharger la page : l'envie n'est toujours pas perdue.
    const suivante = await ouvrirPage()
    expect(suivante.getState()).toMatchObject({ perdue: true, envie: 'un pont' })
    suivante.getState().accuserPerte()
    expect(suivante.getState().perdue).toBe(false)
    expect((await ouvrirPage()).getState()).toMatchObject({ perdue: false, envie: '' })
  })

  it('une réponse arrivée n’est pas une demande perdue', async () => {
    service.demanderConseil.mockResolvedValue({ ok: true, message: 'Voici.', choix: [] } satisfies Issue)
    await envoyer(await ouvrirPage())
    expect((await ouvrirPage()).getState().perdue).toBe(false)
  })

  it('« Arrêter » a déjà prévenu : rien de plus à dire', async () => {
    service.demanderConseil.mockReturnValue(new Promise(() => undefined))
    const page = await ouvrirPage()
    void envoyer(page)
    await vi.waitFor(() => expect(sessionStorage.getItem(NOM)).not.toBeNull())
    page.getState().arreter()
    expect((await ouvrirPage()).getState().perdue).toBe(false)
  })

  it('une panne : la marque reste un instant, car un rechargement y ressemble, puis s’efface', async () => {
    service.demanderConseil.mockResolvedValue({ ok: false, echec: 'reseau' } satisfies Issue)
    const page = await ouvrirPage()
    // Le module de l'envoi est chargé avant que l'horloge ne s'arrête.
    await import('../../src/ia/assistant-appel')
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    page.setState({ envie: 'un pont' })
    await page.getState().lancer(CLE)
    expect(page.getState().souci).toBe('reseau')
    expect(sessionStorage.getItem(NOM)).toBe('un pont')
    vi.advanceTimersByTime(1000)
    expect(sessionStorage.getItem(NOM)).toBeNull()
  })

  it('une clé refusée n’a rien coûté : la marque s’efface aussitôt', async () => {
    service.demanderConseil.mockResolvedValue({ ok: false, echec: 'cle' } satisfies Issue)
    await envoyer(await ouvrirPage())
    expect(sessionStorage.getItem(NOM)).toBeNull()
  })

  it('une nouvelle demande efface l’avis', async () => {
    service.demanderConseil.mockReturnValue(new Promise(() => undefined))
    const page = await ouvrirPage()
    page.setState({ perdue: true })
    void envoyer(page)
    expect(page.getState().perdue).toBe(false)
  })
})
