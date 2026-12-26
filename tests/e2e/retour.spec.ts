import { expect, test, type Page } from '@playwright/test'

/** Une caisse, un lot d'idées à l'écran. */
async function idees(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await expect(page.locator('.idee').first()).toBeVisible()
}

const ouvrirPremier = (page: Page) => page.locator('.idee .apercu').first().click()
const hauteur = (page: Page) => page.evaluate(() => (window.history.state as { tchou?: number } | null)?.tchou ?? 0)

test('le bouton retour du téléphone referme la fiche au lieu de quitter l’application', async ({ page }) => {
  await idees(page)
  await ouvrirPremier(page)
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  await page.goBack()
  // On est toujours dans l'application, sur les idées, menu revenu.
  await expect(page.getByRole('heading', { name: 'Idées de circuits' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeVisible()
  expect(page.url()).toContain('localhost')
})

test('retour depuis le guide : on revient à la fiche, puis aux idées, et le guide reprend à sa pièce', async ({ page }) => {
  await idees(page)
  await ouvrirPremier(page)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await page.getByRole('button', { name: 'Pièce posée' }).click()
  await expect(page.getByText(/Pièce 2 sur/)).toBeVisible()
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Je ne la trouve pas' }).click()
  await expect(page.getByText(/Pièce 3 sur/)).toBeVisible()
  await page.goBack()
  // La fiche, pas les idées : un seul écran refermé par appui.
  const reprendre = page.getByRole('button', { name: /Reprendre le montage : pièce 3 sur/ })
  await expect(reprendre).toBeVisible()
  await reprendre.click()
  await expect(page.getByText(/Pièce 3 sur/)).toBeVisible()
  await expect(page.getByText(/On reprend où tu t’étais arrêté/)).toBeVisible()
  // La pièce introuvable n'est pas oubliée : revenir d'une pièce la rend à chercher, comme avant.
  await page.goBack()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Idées de circuits' })).toBeVisible()
})

test('le guide reprend à sa pièce après un rechargement, et « Recommencer au début » repart de la première', async ({ page }) => {
  await idees(page)
  const nom = await page.locator('.idee h2, .idee h3').first().innerText()
  await page.locator('.idee').first().getByRole('button', { name: /^Garder/ }).click()
  await ouvrirPremier(page)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'Pièce posée' }).click()
    await expect(page.getByText(new RegExp(`Pièce ${i + 2} sur`))).toBeVisible()
    await page.waitForTimeout(500)
  }
  await page.reload()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: `Ouvrir le circuit ${nom}` }).click()
  await page.getByRole('button', { name: /Reprendre le montage : pièce 4 sur/ }).click()
  await expect(page.getByText(/Pièce 4 sur/)).toBeVisible()
  await page.getByRole('button', { name: 'Recommencer au début' }).click()
  await expect(page.getByText(/Pièce 1 sur/)).toBeVisible()
  await expect(page.getByText(/On reprend/)).toHaveCount(0)
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
})

test('refermer par le bouton de la page ne laisse pas d’entrée en trop : le retour suivant quitte vraiment', async ({ page }) => {
  await idees(page)
  for (let i = 0; i < 2; i++) {
    await ouvrirPremier(page)
    await expect.poll(() => hauteur(page)).toBe(1)
    await page.getByRole('button', { name: 'Retour aux circuits' }).click()
    await expect(page.getByRole('heading', { name: 'Idées de circuits' })).toBeVisible()
    await expect.poll(() => hauteur(page)).toBe(0)
  }
  await page.goBack()
  await expect.poll(() => page.url()).toBe('about:blank')
})

test('retour depuis l’atelier, Ma pièce et le comptage par photos : on revient à l’onglet', async ({ page }) => {
  await idees(page)
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await expect(page.getByRole('heading', { name: /atelier/i })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Idées de circuits' })).toBeVisible()
  await page.getByRole('button', { name: 'Dessiner ma pièce' }).click()
  await expect(page.getByRole('heading', { name: 'Ma pièce' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Idées de circuits' })).toBeVisible()
  await page.getByRole('button', { name: 'Mes rails' }).click()
  await page.getByRole('button', { name: 'Compter avec des photos' }).click()
  await expect(page.getByRole('button', { name: 'Compter avec des photos' })).toHaveCount(0)
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Mes rails' })).toBeVisible()
  expect(page.url()).toContain('localhost')
})

test('un circuit reçu par lien : retour referme la fiche, l’adresse est nettoyée et le circuit ne revient pas', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await expect(page.getByRole('heading', { name: 'Rond' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Mes rails' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Rond' })).toHaveCount(0)
  expect(new URL(page.url()).hash).toBe('')
})

test('un circuit reçu par lien : « Retour aux circuits » le referme pour de bon, et recharger la fiche la garde', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await expect(page.getByRole('heading', { name: 'Rond' })).toBeVisible()
  // Recharger tant que la fiche est ouverte : le lien est toujours dans l'adresse.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Rond' })).toBeVisible()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByRole('heading', { name: 'Mes rails' })).toBeVisible()
  await expect.poll(() => hauteur(page)).toBe(0)
  await expect(page.getByRole('heading', { name: 'Rond' })).toHaveCount(0)
  expect(new URL(page.url()).hash).toBe('')
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeVisible()
})

test('l’écran reste allumé pendant le montage, et le verrou est rendu en quittant', async ({ page }) => {
  await page.addInitScript(() => {
    const compte = { pris: 0, rendus: 0 }
    ;(window as unknown as { verrous: typeof compte }).verrous = compte
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request: async () => (compte.pris++, { release: async () => void compte.rendus++ }) },
    })
  })
  const verrous = () => page.evaluate(() => (window as unknown as { verrous: { pris: number; rendus: number } }).verrous)
  await idees(page)
  await ouvrirPremier(page)
  expect((await verrous()).pris).toBe(0)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await expect.poll(async () => (await verrous()).pris).toBe(1)
  expect((await verrous()).rendus).toBe(0)
  await page.getByRole('button', { name: 'Quitter le montage' }).click()
  await expect.poll(async () => (await verrous()).rendus).toBe(1)
})
