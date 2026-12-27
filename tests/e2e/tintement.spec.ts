import { expect, test, type Page } from '@playwright/test'

// Le train doit faire un tour ou deux : sur une machine qui peint quatre images par seconde, il avance au ralenti.
test.describe.configure({ timeout: 120_000 })

const lire = (page: Page) =>
  page.locator('canvas').evaluate((c) => {
    const t = c as unknown as { sonde: () => { gare: { tours: number; ecart: number } }; sondeSon: () => { tintements: number; carillons: number } | null }
    return { ...t.sonde().gare, tintements: t.sondeSon()?.tintements ?? 0, carillons: t.sondeSon()?.carillons ?? 0 }
  })

async function enRelief(page: Page) {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('canvas')).toBeVisible()
}

test('le train qui passe devant la gare tinte, et le compteur monte au même moment, de gare à gare', async ({ page }) => {
  await enRelief(page)
  await page.getByRole('button', { name: 'Vite' }).click()
  await expect.poll(async () => (await lire(page)).tintements, { timeout: 60_000 }).toBe(1)
  expect((await lire(page)).tours).toBe(0)
  await expect.poll(async () => (await lire(page)).tours, { timeout: 60_000, intervals: [50] }).toBe(1)
  const a = await lire(page)
  expect(a.tintements).toBe(2)
  expect(a.carillons).toBe(0)
})

test('le train qui s’arrête en gare a son carillon, sans tintement par-dessus', async ({ page }) => {
  await enRelief(page)
  // Le train roule déjà : on le laisse passer une fois devant la gare, et tinter, avant de l'y envoyer.
  await expect.poll(async () => (await lire(page)).tintements, { timeout: 60_000, intervals: [50] }).toBe(1)
  await page.locator('.va-gare').click()
  await expect.poll(async () => (await lire(page)).carillons, { timeout: 60_000 }).toBe(1)
  expect((await lire(page)).tintements).toBe(1)
})
