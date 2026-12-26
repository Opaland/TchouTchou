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

test('après un rechargement sur un circuit ouvert, le bouton retour ne rouvre pas ce circuit', async ({ page }) => {
  await ouvrirPetitTour(page)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Le petit tour' })).toHaveCount(0)
  // L'historique est revenu sur l'entrée des onglets : il n'y a plus rien de l'application sous elle.
  await expect.poll(() => page.evaluate(() => (history.state as { tchoutchou?: { pile?: number; ouvert?: unknown } } | null)?.tchoutchou)).toMatchObject({ pile: 0, ouvert: null })
  // Et le circuit est devant, pas derrière : « avancer » le rouvre.
  await page.goForward()
  await expect(page.getByRole('heading', { level: 1, name: 'Le petit tour' })).toBeVisible()
})

test('« Modifier ce circuit » puis retour : on retrouve la fiche du circuit, puis les idées', async ({ page }) => {
  await ouvrirPetitTour(page)
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'L’atelier' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Le petit tour' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
})

const ROND_EN_COURS = { code: 'GGGGGGGG', nom: 'Le rond', etape: 3, absentes: [] }
/** Des grandes courbes de 40° au lieu de 45° : huit ne font plus le tour. */
const MESURES_CHANGEES = { droiteLongue: 144, droiteCourte: 72, rayon: 180, angleGrande: 40, anglePetite: 22.5, rampe: 144, hauteurPont: 64, largeur: 40 }

async function semer(page: Page, state: Record<string, unknown>) {
  await page.goto('/')
  await page.evaluate((s) => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: s, version: 0 })), state)
  await page.reload()
}

test('un montage commencé ne se propose plus si le circuit ne se referme plus avec les mesures d’aujourd’hui', async ({ page }) => {
  const bandeau = page.getByRole('complementary', { name: 'Montage en cours' })
  await semer(page, { enMontage: ROND_EN_COURS })
  await expect(bandeau).toContainText('Un montage attend : Le rond, pièce 4 sur 8.')
  await semer(page, { enMontage: ROND_EN_COURS, cotes: MESURES_CHANGEES })
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
  await expect(bandeau).toHaveCount(0)
})

test('« avancer » ne rouvre pas le guide d’un circuit qui ne se referme plus', async ({ page }) => {
  await semer(page, { cotes: MESURES_CHANGEES })
  await page.goto('/#circuit=GGGGGGGG&nom=Le%20rond')
  await expect(page.getByRole('heading', { level: 1, name: 'Le rond' })).toBeVisible()
  // L'entrée du guide, telle que l'historique l'a gardée d'avant le changement de mesures.
  await page.evaluate(() => history.pushState({ tchoutchou: { onglet: 'idees', atelier: false, montage: true, pile: 1, ouvert: { id: 'lien', nom: 'Le rond', code: 'GGGGGGGG' } } }, ''))
  await page.goBack()
  await page.goForward()
  await expect(page.getByRole('heading', { level: 1, name: 'Le rond' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pièce posée' })).toHaveCount(0)
})
