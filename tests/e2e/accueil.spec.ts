import { expect, test } from '@playwright/test'

test('première visite : le nom, et un train qui roule avant toute saisie', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.enseigne')).toHaveText('TchouTchou')
  const toile = page.locator('.accueil canvas')
  await expect(toile).toBeVisible()
  await expect(toile).toHaveAttribute('data-vue', 'ensemble')
  // La scène est au-dessus du pli : pas besoin de défiler pour voir le train.
  const cadre = (await toile.boundingBox())!
  expect(cadre.y + cadre.height).toBeLessThanOrEqual(page.viewportSize()!.height)
  // Ce qui est peint se juge sur capture : deux images à une seconde d'écart ne sont pas les mêmes.
  await page.waitForTimeout(1500)
  const avant = await toile.screenshot()
  await page.waitForTimeout(1000)
  const apres = await toile.screenshot()
  expect(avant.equals(apres)).toBe(false)
})

test('un seul gros bouton fait monter dans la locomotive, et en redescendre', async ({ page }) => {
  await page.goto('/')
  const monter = page.getByRole('button', { name: 'Monter dans la locomotive' })
  const cadre = (await monter.boundingBox())!
  expect(cadre.height).toBeGreaterThanOrEqual(56)
  await monter.click()
  await expect(page.locator('.accueil canvas')).toHaveAttribute('data-vue', 'locomotive')
  await page.getByRole('button', { name: 'Regarder le train d’en haut' }).click()
  await expect(page.locator('.accueil canvas')).toHaveAttribute('data-vue', 'ensemble')
})

test('les coffrets passent avant le comptage par photo, qui se dit payant', async ({ page }) => {
  await page.goto('/')
  const coffret = (await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).boundingBox())!
  const photo = page.getByRole('button', { name: 'Compter avec des photos' })
  await photo.scrollIntoViewIfNeeded()
  const y = await photo.evaluate((b) => b.getBoundingClientRect().top + window.scrollY)
  const yCoffret = await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).evaluate((b) => b.getBoundingClientRect().top + window.scrollY)
  expect(coffret).toBeTruthy()
  expect(y).toBeGreaterThan(yCoffret)
  await expect(page.getByText('Une analyse par photo est un service payant')).toBeVisible()
})

test('dès qu’il y a des rails, l’accueil laisse la place et « Chercher des circuits » reste sous le pouce', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /Ajouter Lillabo 45/ }).click()
  await expect(page.locator('.accueil')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
  const chercher = page.getByRole('button', { name: 'Chercher des circuits' })
  // Sans défiler : le bouton est dans l'écran, au-dessus du menu.
  const cadre = (await chercher.boundingBox())!
  const menu = (await page.getByRole('navigation', { name: 'Menu principal' }).boundingBox())!
  expect(cadre.y).toBeGreaterThanOrEqual(0)
  expect(cadre.y + cadre.height).toBeLessThanOrEqual(menu.y + 1)
  // « Vider la caisse » n'est pas collé à lui : un doigt qui tape à côté ne vide rien.
  const vider = page.getByRole('button', { name: 'Vider la caisse' })
  await vider.scrollIntoViewIfNeeded()
  const v = (await vider.boundingBox())!
  const c = (await chercher.boundingBox())!
  const ecart = Math.max(v.y - (c.y + c.height), c.y - (v.y + v.height))
  expect(ecart).toBeGreaterThanOrEqual(24)
})

test('à 320 px de large, l’accueil n’élargit pas la page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/')
  await expect(page.locator('.accueil canvas')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('sur l’accueil, le train ne s’entend qu’une fois la scène touchée, et se tait quand elle sort de l’écran', async ({ page }) => {
  type Ecoute = { contextes: AudioContext[] }
  await page.addInitScript(() => {
    const ecoute: { contextes: AudioContext[] } = { contextes: [] }
    ;(window as unknown as { ecoute: typeof ecoute }).ecoute = ecoute
    const Vrai = window.AudioContext
    window.AudioContext = class extends Vrai {
      constructor(options?: AudioContextOptions) {
        super(options)
        ecoute.contextes.push(this)
      }
    }
  })
  const etats = () => page.evaluate(() => (window as unknown as { ecoute: Ecoute }).ecoute.contextes.map((c) => c.state))
  await page.goto('/')
  // Deux appuis sur le menu : le navigateur autoriserait le son, mais personne n'a demandé de train.
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await page.getByRole('button', { name: 'Mes rails' }).click()
  await expect(page.locator('.accueil canvas')).toBeVisible()
  await page.waitForTimeout(800)
  expect(await etats()).toEqual([])
  // Un appui sur la scène : le train s'entend.
  await page.locator('.accueil canvas').click({ position: { x: 40, y: 40 } })
  await expect.poll(etats).toEqual(['running'])
  // La scène sortie de l'écran, il se tait ; revenue, il reprend.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect.poll(etats).toEqual(['suspended'])
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect.poll(etats).toEqual(['running'])
})

test('qui revient avec des circuits gardés ne revoit pas l’accueil', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Le%20rond')
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Mes rails' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
  await expect(page.locator('.accueil')).toHaveCount(0)
})
