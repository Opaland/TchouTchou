import { expect, test, type Page } from '@playwright/test'

const RAILS = { 'courbe-grande': 16, 'droite-longue': 4 }
const lire = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1') ?? '{}').state)

async function remplir(page: Page) {
  await page.addInitScript((inventaire) => {
    if (!localStorage.getItem('tchoutchou-v1')) localStorage.setItem('tchoutchou-v1', JSON.stringify({ version: 0, state: { inventaire, cotesRevues: true } }))
  }, RAILS)
}

test('deux onglets ouverts : un circuit reçu dans l’un survit à un appui dans l’autre, et s’y montre', async ({ context }) => {
  const premier = await context.newPage()
  await remplir(premier)
  await premier.goto('/')
  await premier.getByRole('button', { name: 'Mes rails' }).click()

  // Un message arrive : son lien s'ouvre dans un second onglet, et le circuit s'y range tout seul.
  const second = await context.newPage()
  await second.goto('/#circuit=LGGGGLGGGG&nom=Chez%20Mamie')
  await expect(second.getByRole('heading', { name: 'Chez Mamie' })).toBeVisible()
  await expect.poll(async () => (await lire(second)).favoris.length).toBe(1)

  // Retour au premier onglet : on compte une locomotive.
  await premier.bringToFront()
  await premier.getByRole('button', { name: /^Ajouter un véhicule : Locomotive/ }).click()
  await expect.poll(async () => (await lire(premier)).materiel.locomotive).toBe(1)
  expect((await lire(premier)).favoris.map((f: { circuit: { nom: string } }) => f.circuit.nom)).toEqual(['Chez Mamie'])
  await premier.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(premier.getByText('Chez Mamie')).toBeVisible()
  // Et le second a suivi, sans quitter le circuit qu'il montre.
  await expect(second.getByRole('heading', { name: 'Chez Mamie' })).toBeVisible()
  await second.reload()
  expect((await lire(second)).materiel.locomotive).toBe(1)
})

test('mémoire de l’appareil refusée : un lien reçu montre quand même son circuit', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('plein', 'QuotaExceededError') }
  })
  await page.goto('/#circuit=LGGGGLGGGG&nom=Chez%20Mamie')
  await expect(page.getByRole('heading', { name: 'Chez Mamie' })).toBeVisible()
})

test('deux onglets : « Nuit » touché dans la vue 3D n’annule pas un réglage « Au calme » fait dans l’autre', async ({ page, context }) => {
  test.setTimeout(120_000)
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'En relief' }).click()
  const nuit = page.getByRole('button', { name: 'Nuit' })
  await expect(nuit).toBeVisible({ timeout: 30_000 })
  // L'autre onglet, ouvert sur les Réglages, coupe les voix et arrête la fumée.
  const autre = await context.newPage()
  await autre.goto('/')
  await autre.evaluate(() => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ volumes: { train: 'doux', voix: 'coupe', ambiance: 'normal' }, fumee: false })))
  await nuit.click()
  const garde = () => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-train-v1')!) as { nuit: boolean; fumee: boolean; volumes: Record<string, string> })
  expect((await garde()).nuit).toBe(true)
  expect((await garde()).volumes).toEqual({ train: 'doux', voix: 'coupe', ambiance: 'normal' })
  expect((await garde()).fumee).toBe(false)
})
