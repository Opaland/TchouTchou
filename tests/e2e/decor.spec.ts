import { expect, test, type Page } from '@playwright/test'
import { arriver, remplirCaisse } from './entree'

/** Un ovale reçu par lien : deux droites de chaque côté, pas besoin de caisse. */
const OVALE = '/#circuit=GGGGLLGGGGLL&nom=Ovale'
const palette = (page: Page) => page.getByRole('group', { name: 'Décors à poser' })
const outil = (page: Page, nom: string) => palette(page).getByRole('button', { name: nom, exact: true })
const tapis = (page: Page) => page.locator('.decorer .plan')
const poses = (page: Page, genre: string) => tapis(page).locator(`[data-decor="${genre}"]`)

async function decorer(page: Page) {
  await page.goto(OVALE)
  await page.getByRole('button', { name: 'Décorer' }).click()
}

test.use({ viewport: { width: 390, height: 844 } })

test('de grosses images : on choisit, on touche le tapis, et c’est gardé', async ({ page }) => {
  await decorer(page)
  for (const b of await palette(page).getByRole('button').all()) {
    const c = (await b.boundingBox())!
    expect(Math.min(c.width, c.height)).toBeGreaterThanOrEqual(60)
    // Tout tient à l'écran sans défiler.
    expect(c.y + c.height).toBeLessThanOrEqual(844)
  }
  const c = (await tapis(page).boundingBox())!
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2)
  await expect(poses(page, 'arbre')).toHaveCount(1)
  await outil(page, 'Gare').click()
  await page.mouse.click(c.x + c.width / 2, c.y + c.height * 0.2)
  await expect(poses(page, 'gare')).toHaveCount(1)
  await outil(page, 'Tunnel').click()
  await expect(tapis(page).locator('[data-place]')).toHaveCount(4)
  await page.mouse.click(c.x + c.width * 0.3, c.y + c.height / 2)
  await expect(tapis(page).locator('[data-habit="tunnel"]')).toHaveCount(1)
  await outil(page, 'Passage').click()
  await page.mouse.click(c.x + c.width * 0.7, c.y + c.height / 2)
  await expect(tapis(page).locator('[data-habit="passage"]')).toHaveCount(1)

  await outil(page, 'Fini').click()
  await page.reload()
  const fiche = page.locator('.fiche .tapis').first()
  await expect(fiche.locator('[data-decor="arbre"]')).toHaveCount(1)
  await expect(fiche.locator('[data-decor="gare"]')).toHaveCount(1)
  await expect(fiche.locator('[data-habit="tunnel"]')).toHaveCount(1)
  await expect(fiche.locator('[data-habit="passage"]')).toHaveCount(1)
})

test('la gomme et « Annuler » défont, et le bouton retour du téléphone referme', async ({ page }) => {
  await decorer(page)
  const c = (await tapis(page).boundingBox())!
  await outil(page, 'Vache').click()
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2)
  // Deux tapes au même endroit : un petit doigt, une seule vache.
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2)
  await expect(poses(page, 'animal')).toHaveCount(1)
  await outil(page, 'Enlever').click()
  await page.waitForTimeout(500)
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2)
  await expect(poses(page, 'animal')).toHaveCount(0)
  await outil(page, 'Annuler').click()
  await expect(poses(page, 'animal')).toHaveCount(1)
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
})

test('au clavier, le décor se pose tout seul', async ({ page }) => {
  await decorer(page)
  await outil(page, 'Gare').focus()
  await page.keyboard.press('Enter')
  await expect(poses(page, 'gare')).toHaveCount(1)
  await outil(page, 'Fini').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Décorer' })).toBeFocused()
})

test('au clavier, un bouton qui s’éteint garde le focus : « Tunnel », « Passage », « Annuler »', async ({ page }) => {
  await decorer(page)
  for (const nom of ['Tunnel', 'Passage']) {
    const b = outil(page, nom)
    await b.focus()
    for (let i = 0; i < 4 && (await b.isEnabled()); i++) await page.keyboard.press('Enter')
    await expect(b).toBeDisabled()
    await expect(b).toBeFocused()
  }
  await outil(page, 'Annuler').focus()
  for (let i = 0; i < 20 && (await outil(page, 'Annuler').isEnabled()); i++) await page.keyboard.press('Enter')
  await expect(outil(page, 'Annuler')).toBeDisabled()
  await expect(outil(page, 'Annuler')).toBeFocused()
  // Éteint, il ne fait rien.
  await page.keyboard.press('Enter')
  await expect(tapis(page).locator('[data-habit]')).toHaveCount(0)
})

test('en relief, ce qu’on a posé est là', async ({ page }) => {
  await decorer(page)
  await outil(page, 'Vache').focus()
  await page.keyboard.press('Enter')
  await outil(page, 'Fini').click()
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('.scene canvas')).toBeVisible()
  await expect.poll(() => page.locator('.scene canvas').evaluate((c) => (c as unknown as { sonde: () => { reperes: [string, number, number][] } }).sonde().reperes.filter(([niveau]) => niveau === 'animal').length)).toBe(1)
})

test('sur un grand circuit, les figures passent sous les rails : la voie reste entière', async ({ page }) => {
  await page.goto('/#circuit=GGGGLLLLLLGGGGLLLLLL&nom=Grand')
  await page.getByRole('button', { name: 'Décorer' }).click()
  await outil(page, 'Vache').press('Enter')
  await expect(poses(page, 'animal')).toHaveCount(1)
  // Ce qui vient après dans le dessin est peint par-dessus.
  expect(
    await tapis(page).evaluate((svg) => {
      const figure = svg.querySelector('[data-decor]')!
      return [...svg.querySelectorAll('[data-rail]')].every((r) => figure.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING)
    }),
  ).toBe(true)
  expect(await tapis(page).locator('[data-rail]').count()).toBe(20)
})

// Le texte grossi par la page (zoom) comme par le réglage du navigateur.
for (const largeur of [320, 390, 640] as const) {
  test(`texte à 200 % en ${largeur} : ni mots qui se chevauchent ni dessins qui sortent des boutons`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: largeur === 640 ? 400 : 844 })
    await decorer(page)
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    const debordent = await palette(page)
      .getByRole('button')
      .evaluateAll((boutons) =>
        boutons.flatMap((b) => {
          const c = b.getBoundingClientRect()
          return [...b.children].some((f) => {
            const r = f.getBoundingClientRect()
            return r.left < c.left - 0.5 || r.right > c.right + 0.5 || r.top < c.top - 0.5 || r.bottom > c.bottom + 0.5
          })
            ? [b.textContent]
            : []
        }),
      )
    expect(debordent).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  })
}

for (const [largeur, hauteur] of [[320, 568], [640, 400]] as const) {
  test(`en ${largeur} × ${hauteur}, les images restent de gros boutons, sans déborder ni défiler`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await decorer(page)
    for (const b of await palette(page).getByRole('button').all()) {
      const c = (await b.boundingBox())!
      expect(Math.min(c.width, c.height)).toBeGreaterThanOrEqual(60)
      expect(c.y + c.height).toBeLessThanOrEqual(hauteur)
      // Ni le dessin ni le mot ne sortent du bouton.
      expect(await b.evaluate((e) => [...e.children].every((f) => f.getBoundingClientRect().width <= e.clientWidth))).toBe(true)
    }
  })
}

test('après un échange de rails, les décors restent au même endroit : fiche, impression, « Décorer » et relief', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await decorer(page)
  for (const nom of ['Tunnel', 'Passage', 'Vache']) await outil(page, nom).press('Enter')
  await outil(page, 'Fini').click()
  /** Où chaque décor est dessiné, sur le plan donné. */
  const ou = (plan: string) =>
    page.locator(plan).first().evaluate((svg) => [...svg.querySelectorAll('[data-decor], [data-habit], [data-dessous]')].map((g) => `${g.getAttribute('data-decor') ?? g.getAttribute('data-habit') ?? `sous-${g.getAttribute('data-dessous')}`} ${g.getAttribute('transform')}`).sort())
  const avant = await ou('.fiche .tapis .plan')
  expect(avant).toHaveLength(4)

  await page.getByRole('button', { name: 'Je ne l’ai pas : Grande courbe' }).click()
  await page.locator('.proposition').getByRole('button', { name: 'J’échange' }).click()
  await expect(page.locator('.chapo')).toContainText('13 rails')
  expect(await ou('.fiche .tapis .plan')).toEqual(avant)
  await page.emulateMedia({ media: 'print' })
  // La feuille a son propre plan, numéroté : les mêmes décors y sont.
  await expect(page.locator('.plan-imprime svg')).toBeVisible()
  const surLaFeuille = () => page.locator('.plan-imprime [data-quoi]:not([data-quoi="voie"])').evaluateAll((l) => l.map((g) => `${g.getAttribute('data-quoi')} ${g.querySelector('path')!.getAttribute('d')}`))
  const imprimes = await surLaFeuille()
  expect([...new Set(imprimes.map((d) => d.split(' ')[0]))].sort()).toEqual(['animal', 'passage', 'tunnel'])
  await page.emulateMedia({ media: 'screen' })

  await page.getByRole('button', { name: 'Décorer' }).click()
  await expect(tapis(page).locator('[data-rail]')).toHaveCount(13)
  // Le cadre de « Décorer » est plus large : les figures y sont dessinées à une autre échelle, au même endroit.
  const sansEchelle = (l: string[]) => l.map((d) => d.replace(/ scale\(.*\)/, ''))
  expect(sansEchelle(await ou('.decorer .plan'))).toEqual(sansEchelle(avant))
  await outil(page, 'Fini').click()

  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('.scene canvas')).toBeVisible()
  await expect.poll(() => page.locator('.scene canvas').evaluate((c) => (c as unknown as { sonde: () => { reperes: [string, number, number][] } }).sonde().reperes.filter(([niveau]) => niveau === 'animal').length)).toBe(1)
  // L'impression depuis le relief sort le même plan ; il ne se dessine qu'au moment d'imprimer.
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.plan-imprime svg')).toBeVisible()
  expect(await surLaFeuille()).toEqual(imprimes)
})

/** La place à l'écran d'un décor dessiné. */
const centre = async (page: Page, genre: string) => {
  const c = (await poses(page, genre).boundingBox())!
  return { x: c.x + c.width / 2, y: c.y + c.height / 2 }
}
/** Deux tapes de suite au même endroit n'en font qu'une : on laisse passer le délai. */
const toucher = async (page: Page, p: { x: number; y: number }) => {
  await page.waitForTimeout(500)
  await page.mouse.click(p.x, p.y)
}

test('« Déplacer » prend un décor posé et le remet ailleurs, « Tourner » fait tourner la vache', async ({ page }) => {
  await decorer(page)
  const c = (await tapis(page).boundingBox())!
  await outil(page, 'Vache').click()
  await page.mouse.click(c.x + c.width * 0.2, c.y + c.height * 0.15)
  const avant = await centre(page, 'animal')
  await outil(page, 'Déplacer').click()
  await toucher(page, avant)
  await expect(tapis(page).locator('[data-saisi]')).toHaveCount(1)
  await toucher(page, { x: c.x + c.width * 0.8, y: avant.y })
  await expect(tapis(page).locator('[data-saisi]')).toHaveCount(0)
  await expect.poll(async () => (await centre(page, 'animal')).x).toBeGreaterThan(avant.x + 100)
  await expect(poses(page, 'animal')).toHaveCount(1)

  await outil(page, 'Tourner').click()
  await toucher(page, await centre(page, 'animal'))
  await expect(poses(page, 'animal').locator('[transform="rotate(-45)"]')).toHaveCount(1)
  await outil(page, 'Annuler').click()
  await expect(poses(page, 'animal').locator('[transform="rotate(-45)"]')).toHaveCount(0)
  await toucher(page, await centre(page, 'animal'))
  const garde = await poses(page, 'animal').getAttribute('transform')

  await outil(page, 'Fini').click()
  await page.reload()
  const fiche = page.locator('.fiche .tapis').first().locator('[data-decor="animal"]')
  await expect(fiche.locator('[transform="rotate(-45)"]')).toHaveCount(1)
  expect((await fiche.getAttribute('transform'))!.split(' scale')[0]).toBe(garde!.split(' scale')[0])
})

test('« Déplacer » un tunnel : les droites libres s’allument, il change de droite', async ({ page }) => {
  await decorer(page)
  await outil(page, 'Tunnel').press('Enter')
  const tunnel = tapis(page).locator('[data-habit="tunnel"]')
  const avant = await tunnel.getAttribute('transform')
  await outil(page, 'Déplacer').click()
  await toucher(page, await tunnel.boundingBox().then((b) => ({ x: b!.x + b!.width / 2, y: b!.y + b!.height / 2 })))
  await expect(tapis(page).locator('[data-place]')).toHaveCount(4)
  const places = await tapis(page).locator('[data-place]').all()
  const loin = await Promise.all(places.map(async (p) => (await p.boundingBox())!))
  const ici = (await tunnel.boundingBox())!
  const cible = loin.sort((a, b) => Math.hypot(b.x - ici.x, b.y - ici.y) - Math.hypot(a.x - ici.x, a.y - ici.y))[0]!
  await toucher(page, { x: cible.x + cible.width / 2, y: cible.y + cible.height / 2 })
  await expect(tunnel).not.toHaveAttribute('transform', avant!)
})

test('au clavier : les flèches déplacent le décor tenu', async ({ page }) => {
  await decorer(page)
  await outil(page, 'Vache').press('Enter')
  const avant = await centre(page, 'animal')
  await outil(page, 'Déplacer').press('Enter')
  await expect(tapis(page).locator('[data-saisi]')).toHaveCount(1)
  await expect(page.locator('.decorer .consigne')).toHaveText('Les flèches déplacent une vache.')
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
  await expect.poll(async () => (await centre(page, 'animal')).x).toBeGreaterThan(avant.x + 10)
  await outil(page, 'Tourner').press('Enter')
  await outil(page, 'Tourner').press('Enter')
  await expect(poses(page, 'animal').locator('[transform="rotate(-90)"]')).toHaveCount(1)
})

test('deux réponses identiques de suite s’annoncent toutes les deux (issue 617)', async ({ page }) => {
  await decorer(page)
  // Ce qu'un lecteur d'écran relit : du contenu qui arrive dans la région annoncée.
  await page.locator('.decorer .consigne').evaluate((zone) => {
    const dit: string[] = []
    Object.assign(window, { dit })
    new MutationObserver((faits) => {
      for (const f of faits) if (f.type === 'characterData' || f.addedNodes.length > 0) dit.push(zone.textContent ?? '')
    }).observe(zone, { childList: true, characterData: true, subtree: true })
  })
  const c = (await tapis(page).boundingBox())!
  await page.mouse.click(c.x + c.width / 2, c.y + c.height * 0.3)
  await expect(poses(page, 'arbre')).toHaveCount(1)
  await page.waitForTimeout(500)
  await page.mouse.click(c.x + c.width / 2, c.y + c.height * 0.7)
  await expect(poses(page, 'arbre')).toHaveCount(2)
  const dit = await page.evaluate(() => (window as unknown as { dit: string[] }).dit)
  expect(dit.filter((d) => d.startsWith('Voilà un arbre'))).toHaveLength(2)
})

test('le plan dit au lecteur d’écran ce qui est posé et où, et les places possibles (issue 618)', async ({ page }) => {
  await decorer(page)
  const plan = page.getByRole('img', { name: /^Plan du circuit Ovale/ })
  await expect(plan).toHaveAccessibleName('Plan du circuit Ovale. Rien n’est encore posé.')
  await outil(page, 'Arbre').press('Enter')
  await expect(plan).toHaveAccessibleName('Plan du circuit Ovale. Posé : 1 arbre (au milieu).')
  await outil(page, 'Tunnel').click()
  await expect(plan).toHaveAccessibleName('Plan du circuit Ovale. Posé : 1 arbre (au milieu). Places possibles pour le tunnel : 4 (2 en haut, 2 en bas).')
  const c = (await tapis(page).boundingBox())!
  await page.mouse.click(c.x + c.width * 0.4, c.y + c.height * 0.2)
  await expect(plan).toHaveAccessibleName(/Posé : 1 arbre \(au milieu\), 1 tunnel \(en haut\)\. Places possibles pour le tunnel : 3 \(1 en haut, 2 en bas\)\.$/)
})
