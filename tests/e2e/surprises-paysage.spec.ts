import { expect, test, type Page } from '@playwright/test'

// Une surprise attend au moins 25 secondes de la vue, et sans carte graphique le temps y passe au ralenti.
test.describe.configure({ timeout: 180_000 })

interface Sonde {
  distance: number
  surprise: { genre: string; part: number; x: number; y: number } | null
  dessin: { triangles: number }
}
const sonde = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => Sonde }).sonde())
/** Un tirage choisi : le robot vient le premier, au bout de 25 secondes. */
const fixerLeHasard = (page: Page) => page.addInitScript(() => (Math.random = () => 0.624))
const SANS_BOUTONS = '.scene > :not(.toile) { visibility: hidden !important }'

async function enRelief(page: Page, nouvelle = false) {
  if (nouvelle) await page.addInitScript(() => localStorage.setItem('tchoutchou-nouvelle-vue', 'oui'))
  await page.goto('/#circuit=LGGGGLGGGG&nom=Essai')
  await page.getByRole('button', { name: 'En relief' }).click()
  if (nouvelle) await page.getByRole('group', { name: 'Comparer les deux vues en relief' }).getByRole('button', { name: 'Nouvelle vue' }).click()
}

/** La couleur peinte en ce point, sur une vraie capture. */
async function couleur(page: Page, { x, y }: { x: number; y: number }) {
  const png = (await page.locator('canvas').screenshot({ scale: 'css', style: SANS_BOUTONS })).toString('base64')
  return page.evaluate(async ([png, x, y]) => {
    const i = new Image()
    i.src = `data:image/png;base64,${png}`
    await i.decode()
    const f = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height })
    const t = f.getContext('2d')!
    t.drawImage(i, 0, 0)
    // La moyenne d'un petit carré : un pixel seul peut tomber sur un trait.
    const d = t.getImageData(x - 2, y - 2, 5, 5).data
    const m = [0, 0, 0]
    for (let k = 0; k < d.length; k += 4) for (let c = 0; c < 3; c++) m[c]! += d[k + c]! / 25
    return m as [number, number, number]
  }, [png, x, y] as const)
}

for (const nouvelle of [false, true]) {
  test(`${nouvelle ? 'nouvelle vue' : 'en relief'} : le robot vient sans qu’on l’annonce, il est vraiment peint, puis il repart`, async ({ page }) => {
    await fixerLeHasard(page)
    await enRelief(page, nouvelle)
    const surprise = async () => (await sonde(page)).surprise
    await expect.poll(async () => (await surprise())?.part ?? 0, { timeout: 100_000 }).toBe(1)
    const ici = (await surprise())!
    expect(ici.genre).toBe('robot')
    const [r, v, b] = await couleur(page, ici)
    expect(v - Math.max(r, b), 'il cache l’herbe').toBeLessThan(15)
    expect((await sonde(page)).dessin.triangles).toBeLessThan(nouvelle ? 50_000 : 32_000)
    // Ni mot, ni compte.
    await expect(page.getByText(/surprise|robot/i)).toHaveCount(0)
    await expect.poll(surprise, { timeout: 100_000 }).toBeNull()
    const [r2, v2, b2] = await couleur(page, ici)
    expect(v2 - Math.max(r2, b2), 'l’herbe est revenue').toBeGreaterThan(30)
  })
}

for (const [nom, preparer] of [
  ['« moins d’animations » sur l’appareil', (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' })],
  ['les secousses arrêtées dans « Au calme »', (page: Page) => page.addInitScript(() => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ secousses: false })))],
] as const) {
  test(`${nom} : le même tirage ne montre rien`, async ({ page }, info) => {
    test.skip(info.project.name !== 'telephone', 'long, et rien n’y dépend de l’écran')
    await fixerLeHasard(page)
    await preparer(page)
    await enRelief(page)
    await page.getByRole('button', { name: 'Rouler doucement' }).click()
    let vue = false
    // Le train roule à 15 cm par seconde au plus : 5 mètres font plus de 33 secondes de la vue.
    await expect.poll(async () => { const s = await sonde(page); vue ||= s.surprise !== null; return s.distance }, { timeout: 150_000 }).toBeGreaterThan(5000)
    expect(vue).toBe(false)
  })
}
