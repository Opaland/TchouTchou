import { expect, test, type Page } from '@playwright/test'

/** « Jeu tranquille » dans « Chef de gare » : rien à gagner à l'écran, tout se garde, et tout revient (issue 1038). */
const CLE = 'tchoutchou-jeu-tranquille-v1'
const toile = (page: Page) => page.getByRole('img', { name: 'La table de rails en trois dimensions' })
const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true })
const niveau = (page: Page, n: number) => page.getByRole('button', { name: new RegExp(`^Niveau ${n},`) })
const gardees = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-jeu-v1') ?? '{}') as Record<string, number>)

async function ouvrirLeJeu(page: Page, etoiles: Record<string, number>, tranquille: boolean) {
  await page.goto('/')
  // Jeu resté ouvert : l'application recule l'historique au démarrage, et ce recul couperait le rechargement (issue 962).
  await page.waitForFunction(() => !(history.state as { tchou?: number } | null)?.tchou)
  await page.evaluate(([cle, e, oui]) => {
    localStorage.setItem('tchoutchou-jeu-v1', JSON.stringify(e))
    if (oui) localStorage.setItem(cle, 'oui')
    else localStorage.removeItem(cle)
  }, [CLE, etoiles, tranquille] as const)
  await page.reload()
  await bouton(page, 'Jouer').click()
  await expect(page.getByRole('heading', { name: 'Chef de gare' })).toBeVisible()
}

/** Ni étoile, ni score, ni record, à l'œil comme au lecteur d'écran. */
const rienAGagner = async (page: Page) => {
  const { texte, noms } = await page.evaluate(() => ({ texte: document.body.innerText, noms: [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')!) }))
  expect([texte, ...noms].filter((t) => /★|☆|🏆|étoile|score|record/i.test(t))).toEqual([])
}

test('le menu : ni étoiles ni scores ; les niveaux s’ouvrent et se ferment comme avant, et tout revient', async ({ page }) => {
  for (const tranquille of [false, true, false]) {
    await ouvrirLeJeu(page, { depart: 3, 'trois-gares': 1 }, tranquille)
    await expect(niveau(page, 1)).toHaveAccessibleName(tranquille ? /^Niveau 1, [^,]+$/ : /3 étoiles sur 3$/)
    await expect(page.locator('.jeu-niveaux .jeu-etoiles')).toHaveCount(tranquille ? 0 : 3)
    await expect(page.getByText('Scores')).toHaveCount(tranquille ? 0 : 1)
    for (const n of [1, 2, 3]) await expect(niveau(page, n)).toBeEnabled()
    await expect(niveau(page, 3)).toHaveAttribute('aria-current', 'step')
    await expect(niveau(page, 4)).toHaveAccessibleName(/, fermé$/)
    await expect(page.locator('.jeu-cadenas').first()).toBeVisible()
    if (tranquille) await rienAGagner(page)
    expect(await gardees(page)).toEqual({ depart: 3, 'trois-gares': 1 })
  }
})

/** Roule vite jusqu'à l'approche de la gare, puis demande l'arrêt : le train vient se ranger tout seul. */
async function arreterA(page: Page, gare: string) {
  await bouton(page, 'Vite').click()
  await expect.poll(async () => {
    const d = await toile(page).evaluate((c, g) => (c as unknown as { devant: () => Record<string, number | null> }).devant()[g], gare)
    return d != null && d > 120 && d < 420
  }, { timeout: 40_000, intervals: [50] }).toBe(true)
  await bouton(page, 'Arrêt').click()
  await expect.poll(() => toile(page).evaluate((c) => (c as unknown as { sonde: () => { rames: { vitesse: number }[] } }).sonde().rames[0]!.vitesse), { timeout: 30_000 }).toBe(0)
}

test('la partie : pas de score ; la carte de fin dit « Mission réussie. », l’étoile se garde et ouvre le niveau suivant', async ({ page }) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrirLeJeu(page, {}, true)
  await expect(niveau(page, 2)).toHaveAccessibleName(/, fermé$/)
  await niveau(page, 1).click()
  await expect(page.getByRole('img', { name: 'Joueur : Renard' })).toBeVisible()
  await rienAGagner(page)
  await arreterA(page, 'ville')
  await arreterA(page, 'plage')
  const carte = page.getByRole('dialog', { name: 'Bravo !' })
  await expect(carte).toContainText('Mission réussie.')
  await rienAGagner(page)
  await page.screenshot({ path: 'test-results/tranquille-fin.png' })
  expect((await gardees(page)).depart).toBeGreaterThan(0)
  // Décochée dans un autre onglet : la carte montre ce qui a été gagné.
  await page.evaluate((cle) => {
    localStorage.removeItem(cle)
    window.dispatchEvent(new StorageEvent('storage', { key: cle }))
  }, CLE)
  await expect(carte.locator('.jeu-bravo > .jeu-etoiles')).toContainText('★')
  await expect(carte.getByRole('img', { name: 'Étoile gagnée' }).first()).toBeVisible()
  await bouton(page, 'Niveau suivant').click()
  await expect(page.getByRole('heading', { level: 1, name: /^2\./ })).toBeVisible()
})
