import { expect, test, type Page } from '@playwright/test'

// Une surprise attend au moins 25 secondes de la vue, et sans carte graphique le temps y passe au ralenti.
test.describe.configure({ timeout: 180_000 })

interface Rectangle {
  gauche: number
  haut: number
  droite: number
  bas: number
}
interface Sonde {
  distance: number
  surprise: { genre: string; part: number; x: number; y: number; cadres: Rectangle[] } | null
  dessin: { triangles: number }
}
const sonde = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => Sonde }).sonde())
/** Des tirages choisis : celle qui vient la première, au bout de 25 secondes. */
const TIRAGES = { robot: 0.624, dinosaure: 0.262, 'arc-en-ciel': 0.81 }
const fixerLeHasard = (page: Page, tirage = TIRAGES.robot) => page.addInitScript((t) => (Math.random = () => t), tirage)
const SANS_BOUTONS = '.scene > :not(.toile) { visibility: hidden !important }'

const HUIT = 'CCDDCDDCDDMCCNGGCGGCGGLL'
const OVALE = 'LGGGGLGGGG'
async function enRelief(page: Page, nouvelle = false, code = OVALE) {
  if (nouvelle) await page.addInitScript(() => localStorage.setItem('tchoutchou-nouvelle-vue', 'oui'))
  await page.goto(`/#circuit=${code}&nom=Essai`)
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
    await expect(page.locator('.scene').getByText(/surprise|robot/i)).toHaveCount(0)
    await expect.poll(surprise, { timeout: 100_000 }).toBeNull()
    const [r2, v2, b2] = await couleur(page, ici)
    expect(v2 - Math.max(r2, b2), 'l’herbe est revenue').toBeGreaterThan(30)
  })
}

// Au téléphone, l'arc-en-ciel et le robot du petit ovale sont plus petits (issue 1037). Le petit ovale de 390 × 700 n'est
// pas joué dans la nouvelle vue : ses boutons et ses phrases n'y laissent vraiment aucune place.
for (const [largeur, hauteur, genre, circuit] of [[390, 700, 'robot', 'huit'], [390, 700, 'robot', 'ovale'], [390, 844, 'dinosaure', 'huit'], [390, 844, 'arc-en-ciel', 'huit'], [390, 844, 'arc-en-ciel', 'ovale'], [820, 1180, 'arc-en-ciel', 'huit']] as const)
  for (const nouvelle of [false, true]) {
    if (nouvelle && hauteur === 700 && circuit === 'ovale') continue
    test(`${largeur} × ${hauteur}, ${circuit}, ${nouvelle ? 'nouvelle vue' : 'en relief'}, ${genre} : elle se voit entière, hors des boutons, du compteur et des phrases`, async ({ page }, info) => {
      test.skip(info.project.name !== 'telephone', 'la taille est fixée ici')
      await page.setViewportSize({ width: largeur, height: hauteur })
      await fixerLeHasard(page, TIRAGES[genre])
      await enRelief(page, nouvelle, circuit === 'huit' ? HUIT : OVALE)
      await expect.poll(async () => (await sonde(page)).surprise?.part ?? 0, { timeout: 100_000 }).toBe(1)
      const ici = (await sonde(page)).surprise!
      expect(ici.genre).toBe(genre)
      await page.locator('.scene').screenshot({ path: info.outputPath('surprise.png') })
      const { image, poses } = await page.locator('.scene').evaluate((scene) => {
        const toile = scene.querySelector('.toile canvas')!.getBoundingClientRect()
        const cadre = (e: Element) => {
          const r = e.getBoundingClientRect()
          return { quoi: e.getAttribute('aria-label') ?? e.textContent ?? '', gauche: r.left - toile.left, haut: r.top - toile.top, droite: r.right - toile.left, bas: r.bottom - toile.top }
        }
        return { image: { l: toile.width, h: toile.height }, poses: [...scene.querySelectorAll('button, p, .voyage, svg')].map(cadre).filter((r) => r.droite - r.gauche > 2) }
      })
      expect(poses.length).toBeGreaterThan(5)
      expect(ici.cadres.length).toBeGreaterThan(0)
      for (const c of ici.cadres) {
        expect(Math.min(c.gauche, c.haut, image.l - c.droite, image.h - c.bas), 'dans l’image').toBeGreaterThanOrEqual(0)
        expect(poses.filter((p) => p.gauche < c.droite && p.droite > c.gauche && p.haut < c.bas && p.bas > c.haut).map((p) => p.quoi), 'rien dessus').toEqual([])
      }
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
