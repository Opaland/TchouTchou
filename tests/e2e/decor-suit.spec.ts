import { expect, test, type Page } from '@playwright/test'

/** Un ovale reçu par lien, le même commencé trois rails plus loin, et un autre circuit. */
const OVALE = '/#circuit=GGGGLLGGGGLL&nom=Ovale'
const TOURNE = '/#circuit=GLLGGGGLLGGG&nom=Tourne'
const fiche = (page: Page) => page.locator('.fiche .tapis').first()
const outil = (page: Page, nom: string) => page.getByRole('group', { name: 'Décors à poser' }).getByRole('button', { name: nom, exact: true })

async function decorer(page: Page) {
  await page.goto(OVALE)
  await page.getByRole('button', { name: 'Décorer' }).click()
  for (const nom of ['Gare', 'Vache', 'Tunnel']) await outil(page, nom).press('Enter')
  await outil(page, 'Fini').click()
}

async function lesVoit(page: Page) {
  for (const genre of ['gare', 'animal']) await expect(fiche(page).locator(`[data-decor="${genre}"]`)).toHaveCount(1)
  await expect(fiche(page).locator('[data-habit="tunnel"]')).toHaveCount(1)
}

test.use({ viewport: { width: 390, height: 844 } })

test('le même circuit, tourné : ses décors sont là', async ({ page }) => {
  await decorer(page)
  await page.goto('about:blank')
  await page.goto(TOURNE)
  await expect(page.getByRole('heading', { level: 1, name: 'Tourne' })).toBeVisible()
  await lesVoit(page)
})

test('un circuit retouché dans l’atelier emporte les décors, et l’ancien garde les siens', async ({ page }) => {
  await decorer(page)
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  // Un rail droit de plus de chaque côté.
  const retirer = page.getByRole('button', { name: 'Retirer la dernière pièce' })
  for (let i = 0; i < 6; i++) await retirer.click()
  for (const cle of ['L', 'G', 'G', 'G', 'G', 'L', 'L', 'L']) {
    await page.getByRole('group', { name: 'Pièces à poser' }).locator('button').nth('LCGDgdMN'.indexOf(cle)).click()
  }
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()
  await expect(page.locator('.chapo')).toContainText('14 rails')
  await lesVoit(page)

  await page.goto('about:blank')
  await page.goto(OVALE)
  await lesVoit(page)
})

test('retouché en rond, le circuit n’a plus de droite : l’atelier dit que le tunnel ne suivra pas', async ({ page }) => {
  await decorer(page)
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  const retirer = page.getByRole('button', { name: 'Retirer la dernière pièce' })
  // Le premier rail reste : vidé tout à fait, ce serait un nouveau circuit, sans les décors de l'ancien (issue 725).
  for (let i = 0; i < 11; i++) await retirer.click()
  const courbe = page.getByRole('group', { name: 'Pièces à poser' }).locator('button').nth('LCGDgdMN'.indexOf('G'))
  for (let i = 0; i < 7; i++) await courbe.click()
  await expect(page.locator('.atelier .sans-place')).toHaveText('Pas de droite libre pour le tunnel : il ne suivra pas.')
})

test('sur la fiche, un tunnel délogé sans autre droite est signalé', async ({ page }) => {
  // Quatre tunnels gardés, et un aiguillage là où était le premier : un de trop.
  await page.goto('/#circuit=GGGGCCGGGGCC&nom=Ovale')
  await page.getByRole('button', { name: 'Décorer' }).click()
  await outil(page, 'Tunnel').press('Enter')
  await outil(page, 'Fini').click()
  await page.evaluate(() => {
    const garde = JSON.parse(localStorage.getItem('tchoutchou-v1')!) as { state: { decors: Record<string, unknown[]> } }
    garde.state.decors = { GGGGYCGGGGCC: [4, 5, 10, 11].map((rang) => ({ genre: 'tunnel', x: 0, y: 0, rang, variante: 0 })) }
    localStorage.setItem('tchoutchou-v1', JSON.stringify(garde))
  })
  await page.goto('about:blank')
  await page.goto('/#circuit=GGGGYCGGGGCC&nom=Aiguille')
  await expect(page.locator('.fiche .sans-place')).toHaveText('Pas de droite libre pour le tunnel : il n’est pas dessiné.')
})

test('des arbres devenus sans place : la fiche le dit, et ils n’empêchent plus d’en poser (issue 625)', async ({ page }) => {
  await page.goto(OVALE)
  await expect(page.getByRole('button', { name: 'Décorer' })).toBeVisible()
  // Douze vaches et vingt arbres loin dans un coin, comme après de nouvelles mesures, plus petites : ils n'y tiennent plus tous.
  await page.evaluate(() => {
    const garde = JSON.parse(localStorage.getItem('tchoutchou-v1')!) as { state: { decors: Record<string, unknown[]> } }
    const tas = (genre: string, n: number) => Array.from({ length: n }, (_, variante) => ({ genre, x: 3000, y: -3000, variante }))
    garde.state.decors = { GGGGLLGGGGLL: [...tas('animal', 12), ...tas('arbre', 20)] }
    localStorage.setItem('tchoutchou-v1', JSON.stringify(garde))
  })
  await page.reload()
  await expect(fiche(page).locator('[data-decor="arbre"]')).toHaveCount(12)
  await expect(page.locator('.fiche .sans-place')).toHaveText('Plus assez de place pour dessiner 8 arbres.')
  // Le dessin de la note a la taille d'un pictogramme, pas celle du plan.
  expect((await page.locator('.fiche .sans-place svg').boundingBox())!.height).toBeLessThan(60)
  await page.getByRole('button', { name: 'Décorer' }).click()
  const plan = page.locator('.decorer .plan')
  const c = (await plan.boundingBox())!
  await page.mouse.click(c.x + c.width * 0.2, c.y + c.height * 0.2)
  await expect(plan.locator('[data-decor="arbre"]')).toHaveCount(13)
  await expect(page.locator('.decorer .consigne')).toHaveText('Voilà un arbre !')
  await outil(page, 'Fini').click()
  await page.reload()
  await expect(fiche(page).locator('[data-decor="arbre"]')).toHaveCount(13)
})

test('des arbres gardés sans place : « Enlever » au clavier en ôte un qu’on voit (issue 625)', async ({ page }) => {
  await page.goto(OVALE)
  await expect(page.getByRole('button', { name: 'Décorer' })).toBeVisible()
  await page.evaluate(() => {
    const garde = JSON.parse(localStorage.getItem('tchoutchou-v1')!) as { state: { decors: Record<string, unknown[]> } }
    const tas = (genre: string, n: number) => Array.from({ length: n }, (_, variante) => ({ genre, x: 3000, y: -3000, variante }))
    garde.state.decors = { GGGGLLGGGGLL: [...tas('animal', 12), ...tas('arbre', 20)] }
    localStorage.setItem('tchoutchou-v1', JSON.stringify(garde))
  })
  await page.reload()
  await page.getByRole('button', { name: 'Décorer' }).click()
  const arbres = page.locator('.decorer .plan [data-decor="arbre"]')
  await expect(arbres).toHaveCount(12)
  await outil(page, 'Enlever').press('Enter')
  await expect(arbres).toHaveCount(11)
})
