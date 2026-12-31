import { expect, test, type Page } from '@playwright/test'
import { decoder } from '../../src/domaine/partage'
import { semerAuPremierChargement } from './memoire'

const CAISSE = { 'courbe-grande': 12, 'droite-longue': 8, 'droite-courte': 8 }
const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true })
const etat = (page: Page) => page.locator('.atelier .etat')
const plan = (page: Page) => page.locator('.atelier .plan').first()
const codes = (page: Page) =>
  page.evaluate(() => {
    const noms: Record<string, string> = { 'droite-longue': 'L', 'droite-courte': 'C', 'courbe-grande': 'G' }
    return (JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.brouillon.elements as { piece: string }[]).map((e) => noms[e.piece]).join('')
  })
async function ouvrir(page: Page, lettres: string) {
  await semerAuPremierChargement(page, { inventaire: CAISSE, atelier: true, brouillon: { elements: decoder(lettres)!, nom: '' } })
  await page.goto('/')
  await expect(page.locator('.atelier')).toBeVisible()
}
/** Un point du circuit, en millimètres, là où il est peint à l'écran. */
const point = (page: Page, x: number, y: number) =>
  plan(page).evaluate((svg: SVGSVGElement, [x, y]) => {
    const p = new DOMPoint(x, -y!).matrixTransform(svg.getScreenCTM()!)
    return { x: p.x, y: p.y }
  }, [x, y] as const)
const bas = async (page: Page) => {
  const c = (await page.locator('.atelier .tapis').boundingBox())!
  return { x: c.x + c.width / 2, y: c.y + c.height + 60 }
}

test('à la souris : un rail tiré hors du tapis retombe dans la caisse, et « Annuler » le remet à sa place', async ({ page }) => {
  await ouvrir(page, 'LCL')
  const p = await point(page, 205 + 73, 0)
  const loin = await bas(page)
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  await page.mouse.move(p.x + 20, p.y + 20, { steps: 3 })
  await expect(page.locator('.rail-tire')).toContainText('Hors du tapis')
  await page.mouse.move(loin.x, loin.y, { steps: 5 })
  await expect(page.locator('.rail-tire')).toContainText('Lâche !')
  expect(await codes(page)).toBe('LCL')
  await page.mouse.up()
  await expect(page.locator('.rail-tire')).toHaveCount(0)
  await expect(etat(page)).toContainText('Dans la caisse : droite courte.')
  expect(await codes(page)).toBe('LL')
  await bouton(page, 'Annuler').click()
  expect(await codes(page)).toBe('LCL')
})

test('lâché sur le tapis, ou Échap : rien ne part, et rien n’est choisi', async ({ page }) => {
  await ouvrir(page, 'LCL')
  const p = await point(page, 278, 0)
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  await page.mouse.move(p.x, p.y + 30, { steps: 4 })
  await page.mouse.up()
  expect(await codes(page)).toBe('LCL')
  await expect(page.locator('.atelier .plan [data-choisi]')).toHaveCount(0)
  const loin = await bas(page)
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  await page.mouse.move(loin.x, loin.y, { steps: 5 })
  await page.keyboard.press('Escape')
  await page.mouse.up()
  expect(await codes(page)).toBe('LCL')
})

test('en tapant : le rail touché se retire par « Retirer ce rail », et « Annuler » le remet', async ({ page }) => {
  await ouvrir(page, 'LCL')
  const p = await point(page, 278, 0)
  await page.mouse.click(p.x, p.y)
  await expect(etat(page)).toContainText('Rail 2 sur 3.')
  await bouton(page, 'Retirer ce rail').click()
  expect(await codes(page)).toBe('LL')
  await bouton(page, 'Annuler').click()
  expect(await codes(page)).toBe('LCL')
})

test('une boucle fermée s’ouvre quand on en jette un rail', async ({ page }) => {
  await ouvrir(page, 'GGGGGGG')
  await page.getByRole('button', { name: /^Grande courbe à gauche/ }).click()
  await expect(etat(page)).toContainText('La boucle est fermée')
  await expect(page.locator('.atelier.gele')).toHaveCount(0)
  // Le haut du rond, entre le quatrième et le cinquième rail.
  const p = await point(page, -60, 401)
  const loin = await bas(page)
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  await page.mouse.move(loin.x, loin.y, { steps: 6 })
  await page.mouse.up()
  expect(await codes(page)).toBe('GGGGGGG')
  await expect(page.locator('.palette')).toBeVisible()
})

test('au doigt : tenu puis tiré, le rail part ; un doigt qui file fait défiler la page', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone')
  await page.setViewportSize({ width: 390, height: 640 })
  await ouvrir(page, 'LCL')
  await page.addStyleTag({ content: '.atelier { padding-bottom: 60rem !important }' })
  const doigt = await page.context().newCDPSession(page)
  // L'heure de chaque toucher est donnée : une machine lente ne change pas un doigt qui file en doigt qui tient.
  const debut = Date.now()
  let passe = 0
  const envoyer = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: { x: number; y: number }, apres = 12) => {
    passe += apres
    return doigt.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [], timestamp: (debut + passe) / 1000 })
  }
  const p = await point(page, 278, 0)

  await envoyer('touchStart', p)
  const loin = await bas(page)
  for (let i = 1; i <= 6; i++) await envoyer('touchMove', { x: p.x + ((loin.x - p.x) * i) / 6, y: p.y + ((loin.y - p.y) * i) / 6 }, i === 1 ? 250 : 12)
  await expect(page.locator('.rail-tire')).toContainText('Lâche !')
  await envoyer('touchEnd')
  await expect(etat(page)).toContainText('Dans la caisse : droite courte.')
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  expect(await codes(page)).toBe('LL')
  await bouton(page, 'Annuler').click()
  expect(await codes(page)).toBe('LCL')

  await envoyer('touchStart', p, 2000)
  for (let i = 1; i <= 6; i++) await envoyer('touchMove', { x: p.x, y: p.y - 20 * i })
  await envoyer('touchEnd')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(40)
  expect(await codes(page)).toBe('LCL')
})

for (const lents of [false, true]) {
  test(`au doigt${lents ? ', « Appuis lents » allumé' : ''} : trembler choisit le rail sans le jeter, même au bord`, async ({ page }, info) => {
    test.skip(info.project.name !== 'telephone')
    if (lents) await page.addInitScript(() => localStorage.setItem('tchoutchou-appuis-lents-v1', 'oui'))
    await page.setViewportSize({ width: 390, height: 640 })
    await ouvrir(page, 'LCL')
    const doigt = await page.context().newCDPSession(page)
    const debut = Date.now()
    let passe = 0
    const glisser = async (de: { x: number; y: number }, dx: number, dy: number) => {
      passe += 2000
      const envoyer = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: { x: number; y: number }) => {
        passe += 60
        return doigt.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [], timestamp: (debut + passe) / 1000 })
      }
      await envoyer('touchStart', de)
      for (let i = 1; i <= 4; i++) await envoyer('touchMove', { x: de.x + (dx * i) / 4, y: de.y + (dy * i) / 4 })
      await envoyer('touchEnd')
    }
    for (const [dx, dy] of [[12, 0], [0, 14], [-15.5, 0]] as const) {
      // Rechargée, la page n'a plus de rail choisi : chaque essai prouve le sien.
      await page.reload()
      await expect(page.locator('.atelier .plan')).toBeVisible()
      await expect(page.locator('.atelier .plan [data-choisi]')).toHaveCount(0)
      await glisser(await point(page, 278, 0), dx, dy)
      await expect(etat(page), `${dx} ${dy}`).toContainText('Rail 2 sur 3.')
      await expect(page.locator('.atelier .plan [data-choisi]')).toHaveCount(1)
    }
    await page.reload()
    if (lents) await expect(page.locator('.atelier .note').first()).toContainText('Pour enlever un rail, touche-le')
    // Le tapis rogné juste sous le rail : le doigt posé dessus dépasse le bord en tremblant.
    const p = await point(page, 278, 0)
    const haut = (await page.locator('.atelier .tapis').boundingBox())!.y
    await page.addStyleTag({ content: `.atelier .tapis { height: ${p.y - haut + 6}px !important; min-height: 0 !important; overflow: hidden }` })
    const bord = await point(page, 278, 0)
    await glisser(bord, 0, 13)
    await page.waitForTimeout(300)
    expect(await codes(page)).toBe('LCL')
    if (!lents) return
    // On ne tire pas : un vrai glissé ne jette rien non plus.
    await glisser(bord, 0, 120)
    await expect(page.locator('.rail-tire')).toHaveCount(0)
    expect(await codes(page)).toBe('LCL')
  })
}

test('« Décorer » : la vache et la gare posées tournent d’un toucher, sans choisir « Tourner », et ça s’annule', async ({ page }) => {
  await page.goto('/#circuit=GGGGLLGGGGLL&nom=Ovale')
  await page.getByRole('button', { name: 'Décorer' }).click()
  const outil = (nom: string) => page.getByRole('group', { name: 'Décors à poser' }).getByRole('button', { name: nom, exact: true })
  const decor = (genre: string) => page.locator(`.decorer .plan [data-decor="${genre}"]`)
  const consigne = page.locator('.decorer .consigne')
  const toucher = async (genre: string) => {
    const c = (await decor(genre).boundingBox())!
    // Deux tapes de suite au même endroit n'en font qu'une.
    await page.waitForTimeout(600)
    await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2)
  }
  await outil('Vache').press('Enter')
  await expect(consigne).toContainText('Touche-la pour la tourner.')
  await toucher('animal')
  await expect(decor('animal').locator('[transform="rotate(-45)"]')).toHaveCount(1)
  await expect(decor('animal')).toHaveCount(1)
  await outil('Annuler').click()
  await expect(decor('animal').locator('[transform="rotate(-45)"]')).toHaveCount(0)

  await outil('Gare').press('Enter')
  const avant = await decor('gare').getAttribute('transform')
  await toucher('gare')
  await expect(consigne).toContainText('La gare a traversé la voie.')
  await expect(decor('gare')).not.toHaveAttribute('transform', avant!)
})
