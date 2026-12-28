import { expect, test, type Page } from '@playwright/test'

/** Le lien qui remplit « Mes rails » avec une caisse comptée ailleurs. */

const LIEN = '/#caisse=courbe-grande.12,droite-240.3,tunnel.2&trains=locomotive.1'

const garde = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1') ?? '{"state":{}}').state as { inventaire?: Record<string, number>; materiel?: Record<string, number> })

test('le lien demande avant de remplacer la caisse, et se rattrape', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: { arbre: 3 }, materiel: { locomotive: 0, wagon: 4, voiture: 0 } }, version: 0 })))
  await page.goto('about:blank')
  await page.goto(LIEN)

  const demande = page.getByRole('group', { name: 'Remplacer la caisse par celle du lien ?' })
  await expect(demande).toContainText('17 pièces et 1 véhicule')
  expect((await garde(page)).inventaire).toEqual({ arbre: 3 })

  await demande.getByRole('button', { name: 'Oui, remplacer' }).click()
  await expect(demande).toBeHidden()
  await expect(page.getByLabel('Nombre de pièces : Très grande droite')).toHaveValue('3')
  // Les wagons, que le lien ne nomme pas, restent.
  expect((await garde(page)).materiel).toEqual({ locomotive: 1, wagon: 4, voiture: 0 })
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

test('les très grandes droites comptent parmi les rails, sans réserve sur leur ligne', async ({ page }) => {
  await page.goto('/#caisse=droite-240.3')
  await page.getByRole('button', { name: 'Oui, remplacer' }).click()
  await expect(page.locator('.chapo')).toHaveText('3\u00a0pièces dans la caisse, dont 3\u00a0rails.')
  await expect(page.locator('.pieces .piece').filter({ hasText: 'Très grande droite' })).not.toContainText('pas encore dans les circuits')
})

test('la question dit ce que le lien contient, pièce par pièce', async ({ page }) => {
  await page.goto(LIEN)
  await expect(question(page).getByRole('listitem')).toHaveText([/Grande courbe.*12/, /Très grande droite.*3/, /Tunnel.*2/, /Locomotive.*1/])
  await expect(question(page)).not.toContainText('illisible')
})

test('un lien lu en partie le dit avant de remplacer', async ({ page }) => {
  await page.goto('/#caisse=droite-240.3,tunn')
  await expect(question(page)).toContainText('Une partie du lien est illisible')
})

const abime = (page: Page) => page.getByRole('group', { name: 'Ce lien de caisse est illisible' })

test('un lien illisible le dit, sans toucher à la caisse', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: { arbre: 3 } }, version: 0 })))
  await page.goto('about:blank')
  await page.goto('/#caisse=courbe-gr')
  await expect(abime(page)).toBeFocused()
  await abime(page).getByRole('button', { name: 'D’accord' }).click()
  await expect(abime(page)).toBeHidden()
  await expect(page.locator('h1')).toBeFocused()
  expect((await garde(page)).inventaire).toEqual({ arbre: 3 })
  expect(page.url()).not.toContain('caisse=')
  // Ouvert dans l'application déjà chargée, il le dit aussi, puis un bon lien prend sa place.
  await page.evaluate(() => (window.location.hash = '#caisse=licorne.2'))
  await expect(abime(page)).toBeVisible()
  await ouvrirLien(page)
  await expect(question(page)).toBeVisible()
  await expect(abime(page)).toBeHidden()
})

test('à 360 × 640, un long contenu ne chasse pas la question hors de l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/#caisse=courbe-grande.12,droite-longue.8,droite-240.3,tunnel.2,grand-pont.1,pilier.4,arbre.3,tunn&trains=locomotive.1,wagon.2')
  await expect(question(page)).toBeFocused()
  // Deux images : le défilement vers les réponses est passé.
  await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))))
  await expect(question(page).getByRole('heading')).toBeInViewport({ ratio: 1 })
  await expect(question(page).getByRole('button', { name: 'Non, garder la mienne' })).toBeInViewport({ ratio: 1 })
})
