/**
 * « Demander à Claude ». L'API est simulée : la boucle, le solveur et l'écran sont vrais,
 * aucun appel réel n'est fait.
 */
import { expect, test, type Page, type Request, type Route } from '@playwright/test'
import { CODES } from '../../src/vues/codeAdulte'
import { arriver, deuxAppuis, remplirCaisse } from './entree'
import { caisses50 } from '../unit/caisses'
import { franchirLaPorte } from './porte'

const CLE = 'sk-ant-essai-0123456789-abcdefghijklmnop'
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }

type Bloc = Record<string, unknown>
type Reponse = { status: number; body: unknown }

function message(content: Bloc[], stop_reason: string): Reponse {
  return { status: 200, body: { id: 'msg_essai', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content, stop_reason, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 } } }
}
const recherche = () => message([{ type: 'tool_use', id: 'toolu_1', name: 'chercher_circuits', input: { largeur_max_cm: null, profondeur_max_cm: null, au_moins: [], le_plus_grand: false } }], 'tool_use')
const conseil = () =>
  message([{ type: 'text', text: JSON.stringify({ message: 'Voici un circuit pour vous.', choix: [{ id: 'c1', pourquoi: 'Il se monte vite.' }, { id: 'c99', pourquoi: 'Inventé.' }] }) }], 'end_turn')

async function simuler(page: Page, reponse: (n: number) => Reponse | Promise<Reponse>): Promise<Request[]> {
  const recues: Request[] = []
  await page.route('https://api.anthropic.com/**', async (route: Route) => {
    const demande = route.request()
    if (demande.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    recues.push(demande)
    const r = await reponse(recues.length)
    return route.fulfill({ status: r.status, headers: CORS, contentType: 'application/json', body: JSON.stringify(r.body) })
  })
  return recues
}

const onglet = (page: Page, nom: string) => page.getByRole('navigation').getByRole('button', { name: nom })

/** Une clé saisie, une caisse remplie, et l'encart ouvert sur l'écran des idées. */
async function ouvrirAssistant(page: Page, retouches: Record<string, number> = {}) {
  await arriver(page)
  await remplirCaisse(page, 1, retouches)
  await onglet(page, 'Réglages').click()
  await franchirLaPorte(page)
  await page.getByLabel('Clé Anthropic').pressSequentially(CLE)
  await page.getByRole('button', { name: 'Enregistrer la clé' }).click()
  await onglet(page, 'Idées').click()
  await page.getByText('Demander à Claude', { exact: true }).click()
}

async function demander(page: Page) {
  await page.getByLabel('Votre envie').pressSequentially('Un pont pour la petite')
  await page.getByRole('button', { name: 'Demander', exact: true }).click()
  await confirmer(page)
}

async function confirmer(page: Page) {
  const ecrit = (await page.locator('.assistant .mot').textContent()) ?? ''
  await page.getByLabel(/Pour envoyer, tapez en chiffres/).pressSequentially(String(CODES.find(([l]) => l === ecrit)![1]))
  await page.getByRole('button', { name: 'Oui, envoyer et payer' }).click()
}

test('une envie : Claude cherche avec les rails de la caisse, et le circuit conseillé s’ouvre', async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  const recues = await simuler(page, (n) => (n === 1 ? recherche() : conseil()))
  await ouvrirAssistant(page)
  await page.getByLabel('Votre envie').pressSequentially('Un pont pour la petite')
  await page.getByRole('button', { name: 'Demander', exact: true }).click()
  await expect(page.locator('.assistant')).toContainText('les circuits que l’application trouve')
  await confirmer(page)

  const conseils = page.getByRole('list', { name: 'Circuits conseillés par Claude' })
  // L'identifiant inventé est ignoré : un seul circuit, celui que le solveur a rendu.
  await expect(conseils.getByRole('listitem')).toHaveCount(1)
  await expect(page.locator('.assistant')).toContainText('Voici un circuit pour vous.')
  expect(recues).toHaveLength(2)
  expect((await recues[0]!.allHeaders())['authorization']).toBe(`Bearer ${CLE}`)
  const suite = recues[1]!.postDataJSON() as { messages: { role: string; content: { type: string; content: string }[] }[] }
  const rendu = suite.messages.at(-1)!.content[0]!
  expect(rendu.type).toBe('tool_result')
  expect(JSON.parse(rendu.content).circuits.length).toBeGreaterThan(0)
  // Ni la clé ni un nom de la famille dans ce qui part.
  expect(recues[0]!.postData()).not.toContain(CLE)

  await conseils.getByRole('button', { name: /Voir le circuit/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(conseils).toHaveCount(0)
  expect(erreurs).toEqual([])
})

test('avant de payer, aucun prix n’est avancé sans mesure : quatre échanges, et le pire des cas', async ({ page }) => {
  await ouvrirAssistant(page)
  await page.getByLabel('Votre envie').pressSequentially('Un pont')
  await page.getByRole('button', { name: 'Demander', exact: true }).click()
  await expect(page.locator('.assistant .question p').first()).toContainText(
    'Une demande fait jusqu’à quatre échanges, facturés sur votre compte. Le prix n’a pas encore été mesuré : dans le pire des cas, il peut dépasser un dollar. Le prix exact se lit dans la console Anthropic.',
  )
  await expect(page.locator('.assistant')).not.toContainText('centime')
})

test('un refus du service se dit en clair, et l’envie reste écrite', async ({ page }) => {
  await simuler(page, () => ({ status: 401, body: { type: 'error', error: { type: 'authentication_error', message: 'essai' } } }))
  await ouvrirAssistant(page)
  await demander(page)
  await expect(page.locator('.assistant').getByRole('alert')).toContainText('La clé a été refusée')
  await expect(page.getByLabel('Votre envie')).toHaveValue('Un pont pour la petite')
})

test('sans clé, rien ne part : on est mené au champ de la clé', async ({ page }) => {
  const recues = await simuler(page, () => conseil())
  await arriver(page)
  await remplirCaisse(page)
  await onglet(page, 'Idées').click()
  await page.getByText('Demander à Claude', { exact: true }).click()
  await page.locator('.assistant').getByRole('button', { name: 'Saisir ma clé' }).click()
  await franchirLaPorte(page)
  await expect(page.getByLabel('Clé Anthropic')).toBeFocused()
  expect(recues).toHaveLength(0)
})

test('« Arrêter » ramène à la saisie, sans replier l’encart', async ({ page }) => {
  let lacher = () => {}
  const attente = new Promise<void>((r) => (lacher = r))
  await simuler(page, async () => {
    await attente
    return conseil()
  })
  await ouvrirAssistant(page)
  await demander(page)
  const arreter = page.locator('.assistant').getByRole('button', { name: /arrêter/i })
  // Un seul appui, ou un tapotement d’enfant, n’arrête rien : la demande est payée.
  await arreter.dblclick()
  await expect(arreter).toHaveText('Oui, arrêter et perdre la réponse')
  await expect(page.locator('.assistant .attente')).toBeVisible()
  await page.locator('h1').click()
  await expect(arreter).toHaveText('Arrêter')
  // Passé le délai d'un double appui, deux appuis posés arrêtent.
  await page.waitForTimeout(500)
  await deuxAppuis(arreter)
  await expect(page.getByLabel('Votre envie')).toBeVisible()
  await expect(page.getByLabel('Votre envie')).toHaveValue('Un pont pour la petite')
  lacher()
})

test('page rechargée pendant l’attente : la demande perdue est dite, et l’envie revient dans son champ (issue 761)', async ({ page }) => {
  let lacher = () => {}
  const attente = new Promise<void>((r) => (lacher = r))
  const recues = await simuler(page, async () => {
    await attente
    return conseil()
  })
  await ouvrirAssistant(page)
  await demander(page)
  await expect.poll(() => recues.length).toBe(1)
  await page.reload()
  const avis = page.getByRole('status').filter({ hasText: 'La page s’est fermée pendant une demande à Claude' })
  await expect(avis).toBeInViewport()
  await expect(avis).toContainText('la demande a pu être facturée')
  // Le bouton mène à l'encart ; la clé, elle, n'a pas été gardée.
  await page.getByRole('button', { name: 'Revoir ma demande' }).click()
  await expect(avis).toHaveCount(0)
  await expect(page.locator('.assistant summary')).toBeFocused()
  await expect(page.locator('.assistant summary')).toBeInViewport()
  await expect(page.locator('.assistant')).toContainText('Un pont pour la petite')
  await page.locator('.assistant').getByRole('button', { name: 'Saisir ma clé' }).click()
  await franchirLaPorte(page)
  await page.getByLabel('Clé Anthropic').pressSequentially(CLE)
  await page.getByRole('button', { name: 'Enregistrer la clé' }).click()
  await onglet(page, 'Idées').click()
  await expect(page.getByLabel('Votre envie')).toHaveValue('Un pont pour la petite')
  // Pas renvoyée : elle n'est pas oubliée. « Compris » referme l'avis pour de bon, et le clavier va au titre.
  await page.reload()
  await page.getByRole('button', { name: 'Compris', exact: true }).click()
  await expect(avis).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await page.reload()
  await expect(page.locator('.assistant')).toBeVisible()
  await expect(avis).toHaveCount(0)
  expect(recues).toHaveLength(1)
  lacher()
})

for (const [largeur, hauteur] of [[320, 568], [844, 390]] as const) {
  test(`demande perdue, à ${largeur} × ${hauteur} et 200 % : l’avis commence au-dessus du menu`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.addInitScript(() => addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = '200%')))
    await arriver(page)
    await remplirCaisse(page)
    await page.evaluate(() => sessionStorage.setItem('tchoutchou-envoi-claude', 'Un pont'))
    await page.reload()
    const avis = page.getByRole('status').filter({ hasText: 'La page s’est fermée pendant une demande à Claude' })
    await expect(avis).toBeVisible()
    const menu = (await page.locator('nav.train').boundingBox())!
    // Son cadre rouge se voit sans défiler.
    expect((await avis.boundingBox())!.y + 40).toBeLessThanOrEqual(menu.y)
  })
}

async function obtenirConseils(page: Page) {
  await simuler(page, (n) => (n === 1 ? recherche() : conseil()))
  await ouvrirAssistant(page)
  await demander(page)
  await expect(page.getByRole('list', { name: 'Circuits conseillés par Claude' })).toBeVisible()
}

test('en très gros caractères, rien n’est coupé dans les cartes conseillées', async ({ page }) => {
  await obtenirConseils(page)
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  const carte = page.locator('.conseils-claude .idee').first()
  const liste = (await page.locator('.conseils-claude').boundingBox())!
  expect((await carte.boundingBox())!.width).toBeGreaterThan(liste.width * 0.95)
})

test('« Une autre envie » ne perd pas les conseils payés, et ne colle pas aux autres boutons', async ({ page }) => {
  await obtenirConseils(page)
  const voir = (await page.getByRole('button', { name: /Voir le circuit/ }).boundingBox())!
  const autre = page.getByRole('button', { name: 'Une autre envie' })
  expect((await autre.boundingBox())!.y - (voir.y + voir.height)).toBeGreaterThanOrEqual(16)
  await autre.click()
  await expect(page.getByLabel('Votre envie')).toBeVisible()
  await page.getByRole('button', { name: 'Revoir les derniers conseils' }).click()
  await expect(page.getByRole('list', { name: 'Circuits conseillés par Claude' })).toBeVisible()
})

test('à chaque étape, le clavier reste dans l’encart', async ({ page }) => {
  await simuler(page, (n) => (n === 1 ? recherche() : conseil()))
  await ouvrirAssistant(page)
  await page.getByLabel('Votre envie').pressSequentially('Un pont')
  await page.getByRole('button', { name: 'Demander', exact: true }).click()
  await expect(page.getByLabel(/Pour envoyer, tapez en chiffres/)).toBeFocused()
  await confirmer(page)
  await expect(page.locator('.assistant [role=status]')).toBeFocused()
})

test('après une mise à jour qui a retiré le fichier de la demande, on dit de recharger', async ({ page }) => {
  const recues = await simuler(page, () => conseil())
  await ouvrirAssistant(page)
  await page.route('**/assets/assistant-appel-*.js', (route) => route.fulfill({ status: 404 }))
  await demander(page)
  await expect(page.locator('.assistant').getByRole('alert')).toContainText('rechargez la page')
  expect(recues).toHaveLength(0)
})

test('le texte et les boutons de l’encart ne se collent pas', async ({ page }) => {
  await simuler(page, () => conseil())
  await arriver(page)
  await remplirCaisse(page)
  await onglet(page, 'Idées').click()
  await page.getByText('Demander à Claude', { exact: true }).click()
  const texte = (await page.locator('.assistant p').first().boundingBox())!
  const bouton = (await page.getByRole('button', { name: 'Saisir ma clé' }).boundingBox())!
  expect(bouton.y - (texte.y + texte.height)).toBeGreaterThanOrEqual(8)
})

test('refusée, la clé ne se lit nulle part : ni à l’écran, ni au journal, ni dans l’adresse, ni sur l’appareil', async ({ page }) => {
  const journal: string[] = []
  page.on('console', (m) => journal.push(m.text()))
  page.on('pageerror', (e) => journal.push(String(e)))
  // Un service qui répète la clé dans son message d'erreur : il ne doit remonter nulle part.
  await simuler(page, () => ({ status: 401, body: { type: 'error', error: { type: 'authentication_error', message: `invalid x-api-key ${CLE}` } } }))
  await ouvrirAssistant(page)
  await demander(page)
  await expect(page.locator('.assistant').getByRole('alert')).toContainText('La clé a été refusée')
  const traces = await page.evaluate(() => JSON.stringify([document.documentElement.outerHTML, { ...localStorage }, { ...sessionStorage }, location.href, document.cookie]))
  expect(traces).not.toContain(CLE)
  expect(journal.join('\n')).not.toContain(CLE)
})

test('une caisse qui ne ferme aucun circuit ne propose pas d’envoyer une demande payante', async ({ page }) => {
  const recues = await simuler(page, () => conseil())
  // Trois grandes courbes et rien d'autre : aucune boucle ne se ferme.
  const rien = Object.fromEntries(Object.keys(caisses50(1)).map((id) => [id, 0]))
  await ouvrirAssistant(page, { ...rien, 'courbe-grande': 3 })
  await expect(page.locator('.rien')).toBeVisible()
  await expect(page.locator('.assistant')).toContainText('Rien n’est envoyé')
  await expect(page.getByRole('button', { name: 'Demander', exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Votre envie')).toHaveCount(0)
  expect(recues).toHaveLength(0)
})

test('le lien des règles d’Anthropic se vise du doigt', async ({ page }) => {
  await ouvrirAssistant(page)
  await page.getByLabel('Votre envie').fill('Un pont')
  await page.getByRole('button', { name: 'Demander', exact: true }).click()
  expect((await page.getByRole('link', { name: 'ses propres règles' }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
})

test('« Demander » sans rien avoir écrit dit quoi faire', async ({ page }) => {
  await ouvrirAssistant(page)
  // Le bouton se dit indisponible (aria-disabled), mais un doigt l’atteint quand même.
  await page.getByRole('button', { name: 'Demander', exact: true }).click({ force: true })
  await expect(page.locator('.assistant').getByRole('alert')).toContainText('Écrivez d’abord votre envie')
  await expect(page.getByLabel('Votre envie')).toBeFocused()
  await page.getByLabel('Votre envie').pressSequentially('U')
  await expect(page.locator('.assistant').getByRole('alert')).toHaveCount(0)
})
