// Redessine les icônes PNG de l'application installée à partir de `public/icone.svg`.
// À relancer quand le dessin change : `node scripts/icones.mjs`. Se sert du navigateur des tests.
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const FOND = '#3f9a6f'
const svg = await readFile(new URL('../public/icone.svg', import.meta.url), 'utf8')
const dessin = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`

/** `echelle` < 1 : le dessin rétrécit au milieu d'un fond plein, pour tenir dans le rond qu'Android découpe. */
const SORTIES = [
  { fichier: 'icone-192.png', cote: 192, echelle: 1 },
  { fichier: 'icone-512.png', cote: 512, echelle: 1 },
  { fichier: 'icone-decoupe-512.png', cote: 512, echelle: 0.95 },
  { fichier: 'icone-pomme-180.png', cote: 180, echelle: 1 },
]

const navigateur = await chromium.launch()
for (const { fichier, cote, echelle } of SORTIES) {
  const page = await navigateur.newPage({ viewport: { width: cote, height: cote }, deviceScaleFactor: 1 })
  await page.setContent(
    `<body style="margin:0;background:${FOND};display:grid;place-items:center;width:${cote}px;height:${cote}px">` +
      `<img src="${dessin}" style="width:${2 * Math.round((cote * echelle) / 2)}px;height:${2 * Math.round((cote * echelle) / 2)}px;display:block"></body>`,
  )
  await page.locator('img').evaluate((image) => image.decode())
  await page.screenshot({ path: new URL(`../public/${fichier}`, import.meta.url).pathname, omitBackground: false })
  await page.close()
}
await navigateur.close()
