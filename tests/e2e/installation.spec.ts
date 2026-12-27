import { expect, test, type Page } from '@playwright/test'

/** Largeur et hauteur lues dans l'en-tête d'un PNG. */
function taille(png: Buffer): [number, number] {
  expect(png.subarray(1, 4).toString('latin1'), 'signature PNG').toBe('PNG')
  return [png.readUInt32BE(16), png.readUInt32BE(20)]
}

interface Icone {
  src: string
  sizes: string
  type: string
  purpose?: string
}

async function manifeste(page: Page): Promise<{ icons: Icone[]; theme_color: string }> {
  const adresse = await page.locator('link[rel="manifest"]').getAttribute('href')
  const reponse = await page.request.get(new URL(adresse!, page.url()).href)
  expect(reponse.ok()).toBe(true)
  return (await reponse.json()) as { icons: Icone[]; theme_color: string }
}

test('l’application installée a ses icônes en PNG : 192 et 512 pour Android, une icône à découper, et 180 pour l’iPhone', async ({ page }) => {
  await page.goto('/')
  const { icons, theme_color } = await manifeste(page)
  // La barre du téléphone garde la même couleur, que l'application soit installée ou non.
  expect(theme_color).toBe(await page.locator('meta[name="theme-color"]').getAttribute('content'))
  const png = icons.filter((i) => i.type === 'image/png')
  const voulues = [
    { sizes: '192x192', purpose: 'any' },
    { sizes: '512x512', purpose: 'any' },
    { sizes: '512x512', purpose: 'maskable' },
  ]
  for (const v of voulues) {
    const icone = png.find((i) => i.sizes === v.sizes && (i.purpose ?? 'any') === v.purpose)
    expect(icone, `${v.sizes} ${v.purpose}`).toBeTruthy()
    const reponse = await page.request.get(new URL(icone!.src, page.url()).href)
    expect(reponse.ok(), icone!.src).toBe(true)
    expect(reponse.headers()['content-type']).toContain('image/png')
    const cote = Number(v.sizes.split('x')[0])
    expect(taille(await reponse.body())).toEqual([cote, cote])
  }
  // Une même image ne sert pas aux deux usages : découpée en rond, l'icône ordinaire perdrait le haut de sa locomotive.
  expect(icons.filter((i) => (i.purpose ?? '').includes('any') && (i.purpose ?? '').includes('maskable'))).toEqual([])

  // L'iPhone ne sait pas lire une icône en SVG sur l'écran d'accueil.
  const pomme = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
  expect(pomme).toMatch(/\.png$/)
  const reponse = await page.request.get(new URL(pomme!, page.url()).href)
  expect(reponse.ok()).toBe(true)
  expect(taille(await reponse.body())).toEqual([180, 180])
  // L'iPhone arrondit lui-même : un coin transparent y deviendrait noir.
  const coins = await page.evaluate(async (src) => {
    const image = new Image()
    image.src = src
    await image.decode()
    const toile = document.createElement('canvas')
    toile.width = toile.height = 180
    const ctx = toile.getContext('2d')!
    ctx.drawImage(image, 0, 0)
    return [[0, 0], [179, 0], [0, 179], [179, 179]].map(([x, y]) => [...ctx.getImageData(x!, y!, 1, 1).data])
  }, new URL(pomme!, page.url()).href)
  expect(coins).toEqual(Array(4).fill([0x3f, 0x9a, 0x6f, 255]))
})

test('l’icône à découper garde tout son dessin dans le rond du milieu : hors de lui, rien que le fond', async ({ page }) => {
  await page.goto('/')
  const { icons } = await manifeste(page)
  const decoupe = icons.find((i) => i.purpose === 'maskable')!
  const hors = await page.evaluate(async (src) => {
    const image = new Image()
    image.src = src
    await image.decode()
    const toile = document.createElement('canvas')
    toile.width = image.naturalWidth
    toile.height = image.naturalHeight
    const ctx = toile.getContext('2d')!
    ctx.drawImage(image, 0, 0)
    const { data, width, height } = ctx.getImageData(0, 0, toile.width, toile.height)
    const fond = [data[0]!, data[1]!, data[2]!]
    // La zone sûre d'une icône à découper : un rond de 80 % du côté.
    const rayon = width * 0.4
    let dessines = 0
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        if (Math.hypot(x + 0.5 - width / 2, y + 0.5 - height / 2) <= rayon) continue
        const i = (y * width + x) * 4
        if (data[i + 3] !== 255 || Math.abs(data[i]! - fond[0]!) + Math.abs(data[i + 1]! - fond[1]!) + Math.abs(data[i + 2]! - fond[2]!) > 12) dessines++
      }
    return { dessines, fond }
  }, new URL(decoupe.src, page.url()).href)
  expect(hors.dessines).toBe(0)
  // Le fond est le vert de l'application, plein jusqu'aux coins.
  expect(hors.fond).toEqual([0x3f, 0x9a, 0x6f])
})
