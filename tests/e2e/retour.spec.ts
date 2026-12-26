import { expect, test, type Page } from '@playwright/test'

async function ouvrirPetitTour(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Le petit tour' })).toBeVisible()
}

const pose = (page: Page) => page.getByRole('button', { name: 'Pièce posée' })

/** Un appui franc : le guide ignore le second de deux appuis trop rapprochés. */
async function poser(page: Page, fois: number) {
  for (let i = 0; i < fois; i++) {
    await pose(page).click()
    await page.waitForTimeout(500)
  }
}

test('le bouton retour referme le guide, puis le circuit, sans quitter l’application', async ({ page }) => {
  await ouvrirPetitTour(page)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await expect(page.getByText('Pièce 1 sur 8')).toBeVisible()

  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Le petit tour' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()

  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
  await expect(page.locator('.idee')).toHaveCount(6)

  // Et « avancer » rouvre le circuit.
  await page.goForward()
  await expect(page.getByRole('heading', { level: 1, name: 'Le petit tour' })).toBeVisible()
})

test('refermer à la main ne laisse pas d’entrée morte : le retour suivant ne rouvre rien', async ({ page }) => {
  await ouvrirPetitTour(page)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await page.getByRole('button', { name: 'Quitter le montage' }).click()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
  // L'historique est revenu où il était : avancer rouvre le circuit, preuve qu'on a reculé et non empilé.
  await page.goForward()
  await expect(page.getByRole('heading', { level: 1, name: 'Le petit tour' })).toBeVisible()
})

test('le bouton retour referme l’atelier', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Idées' }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'L’atelier' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
})

test('après un rechargement, un bandeau propose de reprendre le montage à sa pièce, même pour un circuit non gardé', async ({ page }) => {
  await ouvrirPetitTour(page)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await poser(page, 3)
  await expect(page.getByText('Pièce 4 sur 8')).toBeVisible()

  await page.reload()
  const bandeau = page.getByRole('complementary', { name: 'Montage en cours' })
  await expect(bandeau).toContainText('Un montage attend : Le petit tour, pièce 4 sur 8.')
  await bandeau.getByRole('button', { name: 'Reprendre le montage' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'On monte : Le petit tour' })).toBeVisible()
  await expect(page.getByText('Pièce 4 sur 8')).toBeVisible()
  // Le retour referme le guide sur la fiche du circuit, pas sur le vide.
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Le petit tour' })).toBeVisible()
})

test('le bandeau s’oublie, et ne revient pas', async ({ page }) => {
  await ouvrirPetitTour(page)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await poser(page, 1)
  await page.reload()
  const bandeau = page.getByRole('complementary', { name: 'Montage en cours' })
  await bandeau.getByRole('button', { name: 'L’oublier' }).click()
  await expect(bandeau).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
  await expect(bandeau).toHaveCount(0)
})

test('quitter le guide puis y revenir : il propose de reprendre, ou de recommencer', async ({ page }) => {
  await ouvrirPetitTour(page)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await poser(page, 2)
  await page.getByRole('button', { name: 'Quitter le montage' }).click()

  const reprendre = page.getByRole('button', { name: 'Reprendre le montage : pièce 3 sur 8' })
  await expect(reprendre).toBeVisible()
  await reprendre.click()
  await expect(page.getByText('Pièce 3 sur 8')).toBeVisible()

  await page.getByRole('button', { name: 'Quitter le montage' }).click()
  await page.getByRole('button', { name: 'Recommencer au début' }).click()
  await expect(page.getByText('Pièce 1 sur 8')).toBeVisible()
})

test('un guide mené au bout n’est plus « en cours »', async ({ page }) => {
  await ouvrirPetitTour(page)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await poser(page, 8)
  await expect(page.getByRole('heading', { name: 'Circuit terminé, toutes les pièces y sont' })).toBeVisible()
  await page.getByRole('button', { name: 'Retour au circuit' }).click()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
})

test('un circuit reçu par lien : le retour referme le guide sans sortir, et rien ne parle de caisse à corriger', async ({ browser }) => {
  // Un contexte neuf : celle qui reçoit le lien n'a rien saisi.
  const contexte = await browser.newContext({ serviceWorkers: 'block' })
  const page = await contexte.newPage()
  await page.goto('/#circuit=GGGGGGGG&nom=Le%20rond')
  await expect(page.getByRole('heading', { level: 1, name: 'Le rond' })).toBeVisible()
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await page.getByRole('button', { name: 'Je ne la trouve pas' }).click()
  await page.waitForTimeout(500)
  await poser(page, 7)
  await expect(page.getByRole('heading', { name: /il manque 1 pièce/ })).toBeVisible()
  await expect(page.getByText('Mes rails')).toHaveCount(0)

  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Le rond' })).toBeVisible()
  expect(page.url()).toContain('#circuit=GGGGGGGG')
  await contexte.close()
})
