import { expect, test } from '@playwright/test'

// La 3D est calculée sans carte graphique dans le navigateur de test : ce parcours est lent.
test.describe.configure({ timeout: 120_000 })

interface Sonde {
  reperes: [string, number, number][]
  dessin: { appels: number; triangles: number }
}
const JOUETS = ['grue', 'village', 'vehicule', 'promeneur', 'arbre-jouet']

test('le huit est entouré de jouets en bois, peints à l’écran, sans alourdir le dessin', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#circuit=MLNDDCDDCDDCCCLGGCGGCGG&nom=Le%20huit')
  await page.getByRole('button', { name: 'En relief' }).click()
  const toile = page.locator('canvas')
  await expect(toile).toHaveAttribute('data-vitesse', /\d+/, { timeout: 30_000 })
  await page.locator('.scene').scrollIntoViewIfNeeded()

  const sonde = () => toile.evaluate((c) => (c as unknown as { sonde: () => Sonde }).sonde())
  await expect.poll(async () => (await sonde()).dessin.appels).toBeGreaterThan(0)
  const { reperes, dessin } = await sonde()
  const boite = (await toile.boundingBox())!
  const dansLImage = reperes.filter(([n, x, y]) => JOUETS.includes(n) && x >= 0 && y >= 0 && x < boite.width && y < boite.height)
  for (const genre of JOUETS) expect(dansLImage.some(([n]) => n === genre), genre).toBe(true)
  // Les jouets sont réunis en quelques objets : le téléphone doit rester fluide.
  expect(dessin.appels).toBeLessThanOrEqual(80)

  // Peints pour de vrai : là où on les vise, ce n'est pas le vert du pré. Quelques-uns sont cachés derrière plus grand.
  const image = await toile.screenshot({ scale: 'css' })
  const autres = await page.evaluate(
    async ({ donnees, points }) => {
      const img = new Image()
      img.src = `data:image/png;base64,${donnees}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const ctx = c.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      // Le pré, pris là où rien ne se pose : un coin bas de l'image.
      const pre = ctx.getImageData(img.width - 6, Math.round(img.height * 0.6), 1, 1).data
      return points.filter(([, x, y]) => {
        const p = ctx.getImageData(x, y, 1, 1).data
        return Math.abs(p[0]! - pre[0]!) + Math.abs(p[1]! - pre[1]!) + Math.abs(p[2]! - pre[2]!) > 40
      }).length
    },
    { donnees: image.toString('base64'), points: dansLImage },
  )
  expect(autres).toBeGreaterThan(dansLImage.length * 0.6)
})
