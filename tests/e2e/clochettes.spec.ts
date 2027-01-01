import { expect, test, type Page } from '@playwright/test'

// Deux chargements du relief et un trait dessiné, chaque geste attendant une image : sans carte graphique, le
// plus long parcours prend 22 secondes sur quatre cœurs au calme, et a dépassé les 60 secondes à la mise en ligne.
test.describe.configure({ timeout: 120_000 })

const OVALE = '/#circuit=LGGGGLGGGG&nom=Ovale'
const FRERE_JACQUES = [72, 74, 76, 72, 72, 74, 76, 72]
type Toile = { sonde: () => { clochettes: number; dessin: { appels: number; triangles: number } }; sondeSon: () => { notes: number[] } | null }
const notes = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as Toile).sondeSon()?.notes ?? [])
const posees = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as Toile).sonde().clochettes)
const place = (page: Page, n: number) => page.getByRole('slider', { name: `Clochette ${n}`, exact: true })

async function enRelief(page: Page, lien = OVALE) {
  await page.goto(lien)
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('canvas')).toBeVisible()
}
const ouvrir = (page: Page) => page.getByRole('button', { name: 'Clochettes' }).click()

test('sans l’avoir demandé, aucune clochette ; ouvertes, le train joue Frère Jacques dans l’ordre', async ({ page }) => {
  await enRelief(page)
  expect(await posees(page)).toBe(0)
  await ouvrir(page)
  await expect(page.getByRole('group', { name: 'Les clochettes' })).toBeVisible()
  expect(await posees(page)).toBe(8)
  await page.getByRole('button', { name: 'Vite' }).click()
  // Selon l'endroit où roule le train, l'air commence en route : on écoute jusqu'à l'avoir entendu en entier.
  await expect.poll(async () => (await notes(page)).join(' '), { timeout: 60_000 }).toContain(FRERE_JACQUES.join(' '))
})

test('dessiner l’air d’un seul geste, l’entendre, et le retrouver au rechargement', async ({ page }) => {
  await enRelief(page)
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', '0', { timeout: 15_000 })
  await ouvrir(page)
  const b = (await page.locator('.portee').boundingBox())!
  const rangee = (n: number) => b.y + b.height - (b.height / 8) * (n + 1.5)
  await page.mouse.move(b.x + b.width / 16, rangee(0))
  await page.mouse.down()
  for (let i = 1; i < 7; i++) await page.mouse.move(b.x + (b.width / 8) * (i + 0.5), rangee(i), { steps: 4 })
  await page.mouse.move(b.x + (b.width / 8) * 7.5, rangee(-1), { steps: 1 })
  await page.mouse.up()
  const lus = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si', 'Silence']
  for (const [i, nom] of lus.entries()) await expect(place(page, i + 1)).toHaveAttribute('aria-valuetext', nom)
  const panneau = page.getByRole('group', { name: 'Les clochettes' })
  await expect(panneau.getByRole('status')).toHaveText('Ton air à toi')
  // On entend chaque note posée, train à l'arrêt.
  expect((await notes(page)).slice(-1)).toEqual([83])
  expect(await posees(page)).toBe(7)
  // Le doigt levé ne dessine plus.
  await page.mouse.move(b.x + b.width / 16, rangee(6))
  await expect(place(page, 1)).toHaveAttribute('aria-valuetext', 'Do')
  await page.reload()
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect.poll(() => posees(page)).toBe(7)
  await ouvrir(page)
  await expect(place(page, 6)).toHaveAttribute('aria-valuetext', 'La')
  // Ni « Effacer » ni « Un autre air » ne perdent l'air dessiné : il revient dans le tour.
  await panneau.getByRole('button', { name: 'Effacer' }).click()
  await expect(panneau.getByRole('status')).toHaveText('')
  await panneau.getByRole('button', { name: 'Un autre air' }).click()
  await expect(panneau.getByRole('status')).toHaveText('Ton air à toi')
  await expect(place(page, 6)).toHaveAttribute('aria-valuetext', 'La')
})

test('un geste vif ne laisse pas de trou : chaque colonne prend la hauteur du trait', async ({ page }) => {
  await enRelief(page)
  await ouvrir(page)
  await page.getByRole('button', { name: 'Effacer' }).click()
  const b = (await page.locator('.portee').boundingBox())!
  // De tout en bas à gauche à tout en haut à droite, en deux relevés seulement.
  await page.mouse.move(b.x + b.width / 16, b.y + b.height - b.height / 16)
  await page.mouse.down()
  await page.mouse.move(b.x + (b.width * 15) / 16, b.y + b.height / 16)
  await page.mouse.up()
  for (const [i, nom] of ['Silence', 'Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'].entries()) await expect(place(page, i + 1)).toHaveAttribute('aria-valuetext', nom)
})

test('scène sortie de l’écran : pas une note ne s’empile, et le train joue de nouveau au retour', async ({ page }) => {
  await enRelief(page, '/#circuit=GGGGGGGG&nom=Rond')
  await ouvrir(page)
  await page.getByRole('button', { name: 'Vite' }).click()
  await expect.poll(async () => (await notes(page)).length, { timeout: 40_000 }).toBeGreaterThan(2)
  await page.addStyleTag({ content: 'body { padding-bottom: 3000px }' })
  await page.evaluate(() => scrollTo(0, 3000))
  await page.waitForTimeout(1000)
  const avant = (await notes(page)).length
  await page.waitForTimeout(6000)
  expect((await notes(page)).length).toBe(avant)
  await page.evaluate(() => scrollTo(0, 0))
  await expect.poll(async () => (await notes(page)).length, { timeout: 30_000 }).toBeGreaterThan(avant)
})

for (const [largeur, hauteur] of [[320, 568], [360, 640], [375, 667], [390, 844]] as const) {
  for (const [nom, code] of [['un pont', 'MCCNDDCDDCDDLLCCGGCGGCGG'], ['un ovale', 'LGGGGLGGGG']] as const) {
    test(`${largeur} × ${hauteur}, ${nom} : la partition se referme, et le quai se voit entre elle et les boutons`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: hauteur })
      await enRelief(page, `/#circuit=${code}&nom=Essai`)
      await ouvrir(page)
      await page.waitForTimeout(500)
      const { quai, haut, bas } = await page.locator('.scene').evaluate((s) => {
        const c = s.querySelector('canvas')! as unknown as { sonde: () => { reperes: [string, number, number][] } }
        const r = s.getBoundingClientRect()
        const ronds = [...s.querySelectorAll('.reglages-train .rond')].map((b) => b.getBoundingClientRect().bottom - r.top)
        return { quai: c.sonde().reperes.find((x) => x[0] === 'quai')![2], haut: Math.max(...ronds), bas: s.querySelector('.partition')!.getBoundingClientRect().top - r.top }
      })
      // Aucun bouton rond sous le panneau, et le quai entre les deux.
      expect(bas).toBeGreaterThan(haut)
      expect(quai).toBeGreaterThan(haut)
      expect(quai).toBeLessThan(bas)
      await page.getByRole('button', { name: 'Clochettes' }).click({ timeout: 5_000 })
      await expect(page.locator('.partition')).toHaveCount(0)
    })
  }
}

test('au clavier : les flèches changent la note et passent d’une clochette à l’autre', async ({ page }) => {
  await enRelief(page)
  await ouvrir(page)
  await place(page, 1).focus()
  await page.keyboard.press('ArrowUp')
  await expect(place(page, 1)).toHaveAttribute('aria-valuetext', 'Ré')
  await page.keyboard.press('Home')
  await expect(place(page, 1)).toHaveAttribute('aria-valuetext', 'Silence')
  await page.keyboard.press('ArrowRight')
  await expect(place(page, 2)).toBeFocused()
  await page.keyboard.press('End')
  await expect(place(page, 2)).toHaveAttribute('aria-valuetext', 'Si')
})

test('« Un autre air » en propose trois, « Effacer » enlève les clochettes de la voie', async ({ page }) => {
  await enRelief(page)
  await ouvrir(page)
  const panneau = page.getByRole('group', { name: 'Les clochettes' })
  for (const air of ['Au clair de la lune', 'Ah ! vous dirai-je, maman', 'Frère Jacques']) {
    await panneau.getByRole('button', { name: 'Un autre air' }).click()
    await expect(panneau.getByRole('status')).toHaveText(air)
  }
  await panneau.getByRole('button', { name: 'Effacer' }).click()
  await expect.poll(() => posees(page)).toBe(0)
})

test('dans la locomotive, les clochettes jouent encore, sans partition par-dessus la voie', async ({ page }) => {
  await enRelief(page)
  await ouvrir(page)
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await expect(page.getByRole('group', { name: 'Les clochettes' })).toHaveCount(0)
  const avant = (await notes(page)).length
  await expect.poll(async () => (await notes(page)).length, { timeout: 60_000 }).toBeGreaterThan(avant)
  const dessin = await page.locator('canvas').evaluate((c) => (c as unknown as Toile).sonde().dessin)
  expect(dessin.appels).toBeLessThanOrEqual(100)
  expect(dessin.triangles).toBeLessThanOrEqual(32_000)
})

for (const [largeur, hauteur] of [[320, 568], [390, 844], [844, 390], [1024, 768]] as const) {
  test(`à ${largeur} × ${hauteur}, la partition ne couvre ni les réglages ni le levier`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await enRelief(page)
    await ouvrir(page)
    for (const plein of [false, true]) {
      if (plein) await page.getByRole('button', { name: 'Plein écran' }).click()
      const { p, autres, scene } = await page.locator('.scene').evaluate((s) => {
        const boite = (e: Element) => { const b = e.getBoundingClientRect(); return { g: b.left, d: b.right, h: b.top, b: b.bottom } }
        return { p: boite(s.querySelector('.partition')!), scene: boite(s), autres: [...s.querySelectorAll('.rond, .levier, .avertisseur, .va-gare')].filter((e) => e.getClientRects().length > 0).map((e) => ({ nom: e.getAttribute('aria-label') ?? e.className, ...boite(e) })) }
      })
      expect(p.g).toBeGreaterThanOrEqual(scene.g)
      expect(p.d).toBeLessThanOrEqual(scene.d)
      for (const a of autres) expect(Math.min(a.d, p.d) - Math.max(a.g, p.g) > 1 && Math.min(a.b, p.b) - Math.max(a.h, p.h) > 1, a.nom).toBe(false)
    }
  })
}

test('sur iPhone, les clochettes partent dans la pièce avec le circuit', async ({ page }) => {
  await page.addInitScript(() => {
    const origine = DOMTokenList.prototype.supports
    DOMTokenList.prototype.supports = function (jeton: string) {
      return jeton === 'ar' ? true : origine.call(this, jeton)
    }
  })
  const { readFileSync } = await import('node:fs')
  /** Le nombre d'objets du modèle : chacun est un « Xform » du fichier, écrit en clair. */
  const objets = async () => {
    const telechargement = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Voir dans ma pièce' }).click()
    return readFileSync(await (await telechargement).path()).toString('latin1').split('def Xform').length
  }
  await enRelief(page)
  const sans = await objets()
  await ouvrir(page)
  await expect.poll(() => posees(page)).toBe(8)
  // Huit cloches et huit potences.
  expect(await objets()).toBe(sans + 16)
})

test('un air dessiné dans un autre onglet reste gardé quand on en dessine un ici (issue 794)', async ({ page }) => {
  await enRelief(page)
  await ouvrir(page)
  await expect(place(page, 1)).toBeVisible()
  // L'autre onglet écrit ses réglages pendant que celui-ci a déjà lu les siens.
  const ailleurs = [0, 1, 2, 3, 4, 5, 6, -1]
  await page.evaluate((air) => {
    const gardes = JSON.parse(localStorage.getItem('tchoutchou-train-v1') ?? '{}') as object
    localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ ...gardes, mesAirs: [air] }))
  }, ailleurs)
  await place(page, 1).press('End')
  const airs = () => page.evaluate(() => (JSON.parse(localStorage.getItem('tchoutchou-train-v1')!) as { mesAirs: number[][] }).mesAirs)
  await expect.poll(async () => (await airs()).length).toBe(2)
  expect((await airs())[1]).toEqual(ailleurs)
})
