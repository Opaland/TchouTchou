import { expect, test, type Page } from '@playwright/test'
import { passerLePlateau } from './entree'

/** Un huit à pont aux cotes Lillabo, reçu par lien : pas besoin de caisse. La rampe et son appui viennent vers la onzième pièce. */
const HUIT = '/#circuit=CCDDCDDCDDMCCNGGCGGCGGLL&nom=Le%20huit'

async function attendreLaScene(page: Page) {
  await expect(page.locator('.scene canvas')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Vitesse du train' })).toBeVisible()
}

test.describe('téléphone avec les barres du navigateur (390 × 664)', () => {
  test.use({ viewport: { width: 390, height: 664 } })

  test('dans la locomotive, les vitesses et le klaxon tiennent dans l’écran sans défiler', async ({ page }) => {
    await page.goto(HUIT)
    await page.getByRole('button', { name: 'Dans la locomotive' }).click()
    await attendreLaScene(page)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    for (const cible of [page.getByRole('group', { name: 'Vitesse du train' }), page.getByRole('button', { name: 'Klaxon du train' })]) {
      const c = (await cible.boundingBox())!
      expect(c.y).toBeGreaterThanOrEqual(0)
      expect(c.y + c.height).toBeLessThanOrEqual(664)
    }
  })
})

test.describe('téléphone (390 × 844)', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('les trois façons de voir le circuit tiennent sur une ligne', async ({ page }) => {
    await page.goto(HUIT)
    const hauts = await page.getByRole('group', { name: 'Façon de voir le circuit' }).getByRole('button').evaluateAll((bs) => bs.map((b) => Math.round(b.getBoundingClientRect().top)))
    expect(hauts).toHaveLength(3)
    expect(new Set(hauts).size).toBe(1)
    // Chacune reste une cible de doigt.
    for (const b of await page.getByRole('group', { name: 'Façon de voir le circuit' }).getByRole('button').all()) {
      const c = (await b.boundingBox())!
      expect(c.height).toBeGreaterThanOrEqual(44)
      expect(c.width).toBeGreaterThanOrEqual(44)
    }
  })

  test('« Monter ce circuit » vient avant les listes de pièces', async ({ page }) => {
    await page.goto(HUIT)
    const y = (l: ReturnType<Page['locator']>) => l.evaluate((e) => e.getBoundingClientRect().top + window.scrollY)
    const monter = await y(page.getByRole('button', { name: 'Monter ce circuit' }))
    expect(monter).toBeLessThan(await y(page.getByRole('heading', { name: 'Les pièces à sortir' })))
    // Moins d'un écran et quart : il se devine dès l'ouverture, au lieu d'attendre deux écrans plus bas.
    expect(monter).toBeLessThan(844 * 1.25)
  })

  test('dans la locomotive, un doigt qui glisse vers le haut fait défiler la page ; en relief, il tourne autour', async ({ page }) => {
    await page.goto(HUIT)
    await page.getByRole('button', { name: 'Dans la locomotive' }).click()
    await attendreLaScene(page)
    const geste = () => page.locator('.scene canvas').evaluate((c) => getComputedStyle(c).touchAction)
    expect(await geste()).toBe('pan-y')
    await page.getByRole('button', { name: 'En relief' }).click()
    await expect(page.locator('.scene canvas')).toHaveAttribute('data-vue', 'ensemble')
    expect(await geste()).toBe('none')
  })

  test('guide de montage : « Pièce posée » ne bouge pas d’une pièce à l’autre, et se tient loin de « Je ne la trouve pas »', async ({ page }) => {
    await page.goto(HUIT)
    await page.getByRole('button', { name: 'Monter ce circuit' }).click()
    await passerLePlateau(page)
    const pose = page.getByRole('button', { name: 'Pièce posée' })
    const absente = page.getByRole('button', { name: 'Je ne la trouve pas' })
    const hauts = new Set<number>()
    const consignes = new Set<string>()
    // Droites, courbes, rampe : des consignes d'une à trois lignes.
    for (let i = 0; i < 15; i++) {
      const c = (await pose.boundingBox())!
      hauts.add(Math.round(c.y))
      consignes.add((await page.locator('.consigne').innerText()).replace(/ :.*/, ''))
      expect(c.height).toBeGreaterThanOrEqual(60)
      const a = (await absente.boundingBox())!
      expect(a.y - (c.y + c.height)).toBeGreaterThanOrEqual(24)
      // Les deux tiennent dans l'écran.
      expect(a.y + a.height).toBeLessThanOrEqual(844)
      await pose.click()
      await page.waitForTimeout(500)
    }
    expect(consignes.size).toBeGreaterThanOrEqual(3)
    expect([...hauts]).toHaveLength(1)
  })
})

for (const [largeur, hauteur] of [[390, 664], [360, 640]] as const) {
  test.describe(`téléphone court (${largeur} × ${hauteur})`, () => {
    test.use({ viewport: { width: largeur, height: hauteur } })

    test('guide de montage : le plan, « Pièce posée » et « Je ne la trouve pas » tiennent dans l’écran sans défiler', async ({ page }) => {
      await page.goto(HUIT)
      await page.getByRole('button', { name: 'Monter ce circuit' }).click()
      await passerLePlateau(page)
      const pose = page.getByRole('button', { name: 'Pièce posée' })
      const absente = page.getByRole('button', { name: 'Je ne la trouve pas' })
      // Droites, courbes, rampe : des consignes d'une à trois lignes.
      for (let i = 0; i < 15; i++) {
        expect(await page.evaluate(() => window.scrollY)).toBe(0)
        const c = (await pose.boundingBox())!
        const a = (await absente.boundingBox())!
        expect(c.height).toBeGreaterThanOrEqual(56)
        expect(a.y - (c.y + c.height)).toBeGreaterThanOrEqual(20)
        expect(a.y + a.height, `pièce ${i + 1}`).toBeLessThanOrEqual(hauteur)
        // Le plan reste lisible : il ne s'écrase pas pour faire de la place.
        expect((await page.locator('.montage .tapis').boundingBox())!.height).toBeGreaterThanOrEqual(88)
        await pose.click()
        await page.waitForTimeout(500)
      }
    })
  })
}

test.describe('ordinateur (1280 × 720)', () => {
  test.use({ viewport: { width: 1280, height: 720 } })

  test('guide de montage : « Pièce posée » ne s’étire pas sur toute la largeur, et le plan garde sa hauteur', async ({ page }) => {
    await page.goto(HUIT)
    await page.getByRole('button', { name: 'Monter ce circuit' }).click()
    await passerLePlateau(page)
    expect((await page.getByRole('button', { name: 'Pièce posée' }).boundingBox())!.width).toBeLessThanOrEqual(480)
    expect((await page.locator('.montage .tapis').boundingBox())!.height).toBeGreaterThanOrEqual(250)
  })
})

// Un Pixel 7 et un iPhone récent : « Piloter dans le jeu » était sous « Monter ce circuit », à y = 930.
for (const [largeur, hauteur] of [[412, 839], [390, 844]] as const) {
  test.describe(`lancer le circuit à ${largeur} × ${hauteur}`, () => {
    test.use({ viewport: { width: largeur, height: hauteur } })

    const nom = (page: Page, n: string) => page.getByRole('button', { name: n })

    test('sur le plan, « Monter ce circuit » et « Piloter dans le jeu » se voient sans défiler', async ({ page }) => {
      await page.goto(HUIT)
      for (const n of ['Monter ce circuit', 'Piloter dans le jeu']) await expect(nom(page, n)).toBeInViewport({ ratio: 1 })
    })

    test('en relief et dans la locomotive, les deux se voient sans défiler, sur la même ligne', async ({ page }) => {
      await page.goto('/#circuit=LGGGGLGGGG&nom=Essai')
      for (const vue of ['En relief', 'Dans la locomotive']) {
        await page.getByRole('group', { name: 'Façon de voir le circuit' }).getByRole('button', { name: vue }).click()
        await attendreLaScene(page)
        await page.evaluate(() => window.scrollTo(0, 0))
        for (const n of ['Monter ce circuit', 'Piloter dans le jeu']) await expect(nom(page, n), `${n}, vue ${vue}`).toBeInViewport({ ratio: 1 })
        expect((await nom(page, 'Piloter dans le jeu').boundingBox())!.y).toBe((await nom(page, 'Monter ce circuit').boundingBox())!.y)
      }
    })
  })
}
