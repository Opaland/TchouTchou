import { expect, test, type Page } from '@playwright/test'

/** Le lien qui remplit « Mes rails » avec une caisse comptée ailleurs. */

const LIEN = '/#caisse=courbe-grande.76,droite-240.11,tunnel.5&trains=locomotive.2'

const garde = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1') ?? '{"state":{}}').state as { inventaire?: Record<string, number>; materiel?: Record<string, number> })

test('le lien demande avant de remplacer la caisse, et se rattrape', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: { arbre: 3 }, materiel: { locomotive: 0, wagon: 4, voiture: 0 } }, version: 0 })))
  await page.goto('about:blank')
  await page.goto(LIEN)

  const demande = page.getByRole('group', { name: 'Remplacer la caisse par celle du lien ?' })
  await expect(demande).toContainText('92 pièces et 2 véhicules')
  expect((await garde(page)).inventaire).toEqual({ arbre: 3 })

  await demande.getByRole('button', { name: 'Oui, remplacer' }).click()
  await expect(demande).toBeHidden()
  await expect(page.getByLabel('Nombre de pièces : Très grande droite')).toHaveValue('11')
  // Les wagons, que le lien ne nomme pas, restent.
  expect((await garde(page)).materiel).toEqual({ locomotive: 2, wagon: 4, voiture: 0 })
  expect(page.url()).not.toContain('caisse=')

  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  expect((await garde(page)).inventaire).toEqual({ arbre: 3 })
  expect((await garde(page)).materiel).toEqual({ locomotive: 0, wagon: 4, voiture: 0 })
})

test('« Non » garde la caisse, et la question ne revient pas', async ({ page }) => {
  await page.goto(LIEN)
  await page.getByRole('button', { name: 'Non, garder la mienne' }).click()
  await expect(page.getByRole('group', { name: 'Remplacer la caisse par celle du lien ?' })).toBeHidden()
  expect((await garde(page)).inventaire ?? {}).toEqual({})
  await page.reload()
  await expect(page.locator('h1').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Oui, remplacer' })).toHaveCount(0)
})

test('un lien ouvert dans l’application déjà chargée pose aussi la question', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('h1').first()).toBeVisible()
  await page.evaluate((h) => (window.location.hash = h), LIEN.slice(2))
  await expect(page.getByRole('group', { name: 'Remplacer la caisse par celle du lien ?' })).toBeVisible()
})

test('la question prend le focus, la réponse ne le perd pas, et les véhicules gardés sont dits', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { materiel: { locomotive: 0, wagon: 4, voiture: 0 } }, version: 0 })))
  await page.goto('about:blank')
  await page.goto(LIEN)
  const demande = page.getByRole('group', { name: 'Remplacer la caisse par celle du lien ?' })
  await expect(demande).toBeFocused()
  await expect(demande).toContainText('Les véhicules que le lien ne cite pas restent.')
  await demande.getByRole('button', { name: 'Oui, remplacer' }).click()
  await expect(page.locator('.annulation')).toBeFocused()
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  // Le bandeau reste sous le doigt et dit que c'est fait : le focus ne se perd pas.
  await expect(page.locator('.annulation button')).toBeFocused()
  await expect(page.locator('.annulation')).toContainText('La caisse est comme avant')

  await page.goto('about:blank')
  await page.goto(LIEN)
  await page.getByRole('button', { name: 'Non, garder la mienne' }).click()
  await expect(page.locator('h1')).toBeFocused()
})

const question = (page: Page) => page.getByRole('group', { name: 'Remplacer la caisse par celle du lien ?' })
const ouvrirLien = (page: Page) => page.evaluate((h) => (window.location.hash = h), LIEN.slice(2))

for (const ecran of ['fiche', 'guide'] as const) {
  test(`un lien ouvert depuis ${ecran === 'fiche' ? 'une fiche' : 'le guide de montage'} n’est pas perdu`, async ({ page }) => {
    await page.goto('/#circuit=GGGGCGGGGC&nom=Ovale')
    await expect(page.getByRole('heading', { level: 1, name: 'Ovale' })).toBeVisible()
    if (ecran === 'guide') await page.getByRole('button', { name: 'Monter ce circuit' }).click()
    await ouvrirLien(page)
    await expect(question(page)).toBeVisible()
  })
}

test('le comptage par photos ouvert ne cache pas la question', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Mes rails' }).click()
  await page.getByRole('button', { name: /photos/i }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: /photos/i })).toBeVisible()
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await ouvrirLien(page)
  await expect(question(page)).toBeVisible()
})

for (const ecran of [{ width: 360, height: 640 }, { width: 390, height: 664 }]) {
  test(`à ${ecran.width} × ${ecran.height}, les deux réponses se voient au-dessus de la barre`, async ({ page }) => {
    await page.setViewportSize(ecran)
    // Une caisse déjà remplie : la barre « Chercher des circuits » est collée en bas.
    await page.goto('/')
    await page.evaluate(() => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: { 'courbe-grande': 12 } }, version: 0 })))
    await page.goto('about:blank')
    await page.goto(LIEN)
    await expect(question(page)).toBeFocused()
    for (const nom of ['Oui, remplacer', 'Non, garder la mienne']) {
      const bouton = question(page).getByRole('button', { name: nom })
      // Rien ne le recouvre : ce qui est peint en son milieu et près de son bord bas, c'est lui.
      await expect.poll(() => bouton.evaluate((b) => {
        const r = b.getBoundingClientRect()
        return [r.top + 4, r.bottom - 4].every((y) => b.contains(document.elementFromPoint(r.left + r.width / 2, y)))
      }), { message: nom }).toBe(true)
    }
  })
}

test('les très grandes droites comptent parmi les rails, et leur ligne dit qu’aucun circuit ne s’en sert', async ({ page }) => {
  await page.goto('/#caisse=droite-240.11')
  await page.getByRole('button', { name: 'Oui, remplacer' }).click()
  await expect(page.locator('.chapo')).toHaveText('11\u00a0pièces dans la caisse, dont 11\u00a0rails.')
  await expect(page.locator('.pieces .piece').filter({ hasText: 'Très grande droite' })).toContainText('pas encore dans les circuits')
})
