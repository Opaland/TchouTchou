import { expect, test, type Locator, type Page } from '@playwright/test'

/** Vrai si l'élément est réellement peint à l'écran, et non masqué ou rogné. */
async function estPeint(cible: Locator): Promise<boolean> {
  await cible.scrollIntoViewIfNeeded()
  return cible.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 40))
    return r.width > 0 && r.height > 0 && dessus !== null && (el === dessus || el.contains(dessus))
  })
}

async function remplir(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
}

test('de la caisse aux circuits, puis en relief et dans la locomotive', async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  await remplir(page)

  const idees = page.locator('.idee')
  await expect(idees.nth(2)).toBeVisible()
  expect(await idees.count()).toBeGreaterThanOrEqual(3)
  const noms = await idees.locator('h2').allTextContents()
  expect(new Set(noms).size).toBe(noms.length)

  await page.getByRole('button', { name: 'Ouvrir le circuit Le huit' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Le huit' })).toBeVisible()
  expect(await estPeint(page.getByRole('img', { name: 'Plan du circuit Le huit' }))).toBe(true)
  await expect(page.getByLabel('Code couleur des hauteurs')).toContainText('Tout en haut, sur le pont')
  await expect(page.getByRole('heading', { name: 'Les pièces à sortir' })).toBeVisible()

  await page.getByRole('tab', { name: 'En relief' }).click()
  const toile = page.locator('canvas')
  await expect(toile).toHaveAttribute('data-vue', 'ensemble')
  expect(await estPeint(toile)).toBe(true)
  await page.getByRole('tab', { name: 'Dans la locomotive' }).click()
  await expect(toile).toHaveAttribute('data-vue', 'locomotive')
  expect(erreurs).toEqual([])
})

test('une caisse vide invite à la remplir', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Chercher des circuits' })).toBeDisabled()
  await page.getByRole('button', { name: 'Idées' }).click()
  await expect(page.getByText('La caisse est vide')).toBeVisible()
})

test('trop peu de courbes : on explique pourquoi', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Ajouter une pièce : Droite longue' }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await expect(page.getByRole('status')).toContainText('pas assez de courbes')
})

test('la caisse et les favoris survivent à un rechargement', async ({ page }) => {
  await remplir(page)
  await page.locator('.idee').first().getByRole('button', { name: 'Garder' }).click()
  await page.reload()
  await expect(page.getByLabel('Nombre de pièces : Grande courbe')).toHaveValue('16')
  await page.getByRole('button', { name: 'Favoris' }).click()
  await expect(page.locator('.idee')).toHaveCount(1)
})

test('des mesures absurdes sont refusées sans rien changer', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Réglages' }).click()
  await page.getByLabel(/Droite longue/).fill('0')
  await page.getByRole('button', { name: 'Enregistrer mes mesures' }).click()
  await expect(page.getByRole('status')).toContainText('Rien n’a été changé')
  await page.reload()
  await page.getByRole('button', { name: 'Réglages' }).click()
  await expect(page.getByLabel(/Droite longue/)).toHaveValue('21.6')
})

test('des données enregistrées abîmées ne bloquent pas le démarrage', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-v1', '{"state":{"inventaire":"oups","cotes":null},"version":0}'))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
})

test('le guide de montage avance pièce par pièce et relève ce qui manque', async ({ page }) => {
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await expect(page.getByText('Pièce 1 sur 8')).toBeVisible()
  await expect(page.locator('[data-etat="a-venir"]')).toHaveCount(7)
  await page.getByRole('button', { name: 'Pièce posée' }).click()
  await page.getByRole('button', { name: 'Je ne la trouve pas' }).click()
  await expect(page.getByText('Pièce 3 sur 8')).toBeVisible()
  await expect(page.locator('[data-etat="pose"]')).toHaveCount(2)
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Pièce posée' }).click()
  await expect(page.getByRole('status')).toContainText('il manque 1 pièce')
  await expect(page.getByRole('status')).toContainText('Grande courbe')
  await page.getByRole('button', { name: 'Revenir d’une pièce' }).click()
  await expect(page.getByText('Pièce 8 sur 8')).toBeVisible()
})

test('un lien partagé rouvre le même circuit sur un appareil vierge', async ({ page, browser }) => {
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le huit' }).click()
  await page.getByText('Envoyer ce circuit sur un autre appareil').click()
  await expect(page.getByRole('img', { name: 'QR code du circuit' })).toBeVisible()
  const fragment = await page.evaluate(() => document.querySelectorAll('.liste-pieces li').length)
  expect(fragment).toBeGreaterThan(0)

  const autre = await (await browser.newContext({ serviceWorkers: 'block' })).newPage()
  await autre.goto('/#circuit=MLNDDCDDCDDLLLGGCGGCGG&nom=Le%20huit%20de%20Tom')
  await expect(autre.getByRole('heading', { level: 1, name: 'Le huit de Tom' })).toBeVisible()
  await expect(autre.getByRole('heading', { name: 'Il manque des pièces dans la caisse' })).toBeVisible()
  await autre.getByRole('button', { name: 'Retour aux circuits' }).click()
  expect(new URL(autre.url()).hash).toBe('')
})

test('un lien abîmé ouvre simplement l’application', async ({ page }) => {
  await page.goto('/#circuit=<script>alert(1)</script>')
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
})
