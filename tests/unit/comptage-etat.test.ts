// @vitest-environment jsdom
/** Le comptage par photo, au-dessus des écrans : ce qui part, ce qui se perd, ce qui se dit. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { catalogue, COTES_DEFAUT } from '../../src/domaine/pieces'

const service = vi.hoisted(() => ({ analyser: vi.fn(), reduire: vi.fn() }))
vi.mock('../../src/ia/analyse', () => ({ analyser: service.analyser }))
vi.mock('../../src/ia/photo', () => ({ reduire: service.reduire }))

const NOM = 'tchoutchou-envoi'
const pieces = catalogue(COTES_DEFAUT)
const jpeg = { mediaType: 'image/jpeg', donnees: 'AAAA' }

/** Une page qui s'ouvre : les modules repartent de zéro, le stockage de l'onglet reste. */
async function ouvrirPage(photos = 1) {
  vi.resetModules()
  const page = (await import('../../src/etat/comptage')).useComptage
  if (photos > 0) page.getState().choisir(Array.from({ length: photos }, (_, i) => new File(['x'], `${i}.png`, { type: 'image/png' })))
  return page
}

beforeEach(() => {
  sessionStorage.clear()
  service.analyser.mockReset()
  service.reduire.mockReset().mockResolvedValue(jpeg)
  URL.createObjectURL = () => 'blob:essai'
  URL.revokeObjectURL = () => undefined
})

describe('l’analyse perdue par un rechargement (issue 818)', () => {
  it('se dit encore au second rechargement, jusqu’à « Compris »', async () => {
    sessionStorage.setItem(NOM, '1')
    expect((await ouvrirPage(0)).getState().interrompue).toBe('rechargement')
    const page = await ouvrirPage(0)
    expect(page.getState().interrompue).toBe('rechargement')
    page.getState().accuserPerte()
    expect(page.getState().interrompue).toBeNull()
    expect((await ouvrirPage(0)).getState().interrompue).toBeNull()
  })

  it('choisir de nouvelles photos l’efface aussi', async () => {
    sessionStorage.setItem(NOM, '1')
    await ouvrirPage(1)
    expect(sessionStorage.getItem(NOM)).toBeNull()
  })

  it.each(['verser', 'oublier'] as const)('%s le comptage relu l’efface aussi', async (geste) => {
    sessionStorage.setItem(NOM, '1')
    const page = await ouvrirPage(0)
    page.setState({ resultat: { quantites: { tunnel: 1 }, confiances: {}, remarques: [] }, quantites: { tunnel: 1 } })
    page.getState()[geste]({})
    expect((await ouvrirPage(0)).getState().interrompue).toBeNull()
  })

  it.each([['cle', null], ['credit', null], ['reseau', '1']])('panne « %s » : la marque vaut aussitôt %s', async (echec, marque) => {
    service.analyser.mockResolvedValue({ ok: false, echec })
    const page = await ouvrirPage()
    await page.getState().lancer('sk', pieces)
    expect(sessionStorage.getItem(NOM)).toBe(marque)
  })
})

describe('avant que la demande parte (issues 146 et 924)', () => {
  it('« chez Anthropic » n’est vrai qu’une fois la demande partie', async () => {
    let prete: (image: unknown) => void = () => undefined
    service.reduire.mockReturnValue(new Promise((r) => (prete = r)))
    service.analyser.mockReturnValue(new Promise(() => undefined))
    const page = await ouvrirPage()
    void page.getState().lancer('sk', pieces)
    expect(page.getState()).toMatchObject({ etape: 'attente', parti: false })
    prete(jpeg)
    await vi.waitFor(() => expect(service.analyser).toHaveBeenCalled())
    expect(page.getState().parti).toBe(true)
  })

  it('la photo qui ne se lit pas est marquée, les autres non', async () => {
    service.reduire.mockResolvedValueOnce(jpeg).mockRejectedValueOnce(new Error('essai'))
    const page = await ouvrirPage(3)
    await page.getState().lancer('sk', pieces)
    expect(page.getState()).toMatchObject({ souci: 'photo', etape: 'choix' })
    expect(page.getState().photos.map((p) => p.illisible)).toEqual([false, true, false])
    expect(service.analyser).not.toHaveBeenCalled()
  })
})
