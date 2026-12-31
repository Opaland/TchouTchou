import { expect, test, type Page } from '@playwright/test'
import { decoder } from '../../src/domaine/partage'
import { semerAuPremierChargement } from './memoire'

// D'anciens constats bas : l'atelier, les défis et « Décorer ». Chaque mesure se fait à la taille d'écran du constat.

const CAISSE = { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 2, pilier: 3 }
const bouton = (page: Page, nom: string | RegExp) => page.getByRole('button', { name: nom })
const etat = (page: Page) => page.locator('.atelier .etat')
const palette = (page: Page) => page.getByRole('group', { name: 'Pièces à poser' })
const agrandir = (page: Page) => page.addStyleTag({ content: 'html { font-size: 200% !important }' })
async function ouvrir(page: Page, lettres: string, reste: object = {}) {
  await semerAuPremierChargement(page, { inventaire: CAISSE, atelier: true, brouillon: { elements: lettres ? decoder(lettres)! : [], nom: '' }, ...reste })
  await page.goto('/')
  await expect(page.locator('.atelier')).toBeVisible()
}
/** De combien le bas de ce bouton dépasse de l'écran, la page tout en haut. */
const sousLEcran = (page: Page, nom: string) => bouton(page, nom).evaluate((b) => Math.round(b.getBoundingClientRect().bottom + scrollY - innerHeight))

test('320 × 568 : tous les outils de l’atelier, retouche comprise, tiennent à l’écran (issues 783, 841)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrir(page, 'LLGGGG')
  for (const nom of ['Retirer la dernière pièce', 'Finir tout seul', 'Tout effacer', 'Changer un rail']) expect.soft(await sousLEcran(page, nom), nom).toBeLessThanOrEqual(0)
  await bouton(page, 'Changer un rail').click()
  for (const nom of ['Retirer ce rail', 'J’ai fini', 'Rail d’avant', 'Rail d’après']) {
    expect.soft(await sousLEcran(page, nom), nom).toBeLessThanOrEqual(0)
    expect((await bouton(page, nom).boundingBox())!.height, nom).toBeGreaterThanOrEqual(60)
  }
})

test('téléphone couché : « Changer un rail » ne laisse pas la première rangée de pièces sous le bandeau (issue 840)', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 })
  await ouvrir(page, 'LLGGGG')
  await bouton(page, 'Changer un rail').click()
  await expect(etat(page)).toContainText('On pose après')
  const bas = (await etat(page).boundingBox())!
  expect((await palette(page).locator('button').first().boundingBox())!.y).toBeGreaterThanOrEqual(bas.y + bas.height)
})

test('320 px et texte à 200 % : « Garder ce circuit » est entier, à côté ou au-dessus du bouton pause (issue 972)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await ouvrir(page, 'GGGGGGGG')
  await agrandir(page)
  const garder = bouton(page, 'Garder ce circuit')
  expect(await garder.evaluate((b) => b.scrollWidth - b.clientWidth)).toBeLessThanOrEqual(0)
  const [g, p] = [(await garder.boundingBox())!, (await page.locator('.bouton-train').boundingBox())!]
  expect(g.x + g.width <= p.x || g.y + g.height <= p.y).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('à la fermeture de la boucle, le plan garde sa taille et son drapeau de départ (issue 491)', async ({ page }) => {
  await ouvrir(page, 'GGGGGGG')
  const plan = page.locator('.atelier .plan')
  // La taille d'une voie : le cadre peut glisser, il ne grossit pas.
  const echelle = () => plan.evaluate((s: SVGSVGElement) => s.getScreenCTM()!.a)
  const avant = await echelle()
  await bouton(page, /^Grande courbe à gauche/).click()
  await expect(etat(page)).toContainText('La boucle est fermée !')
  await expect(page.getByRole('img', { name: /avec son petit train/ })).toBeVisible()
  expect(Math.abs((await echelle()) / avant - 1)).toBeLessThan(0.05)
  await expect(plan.locator('[data-depart]')).toHaveCount(1)
})

test('la boucle retouchée montre les décors qui la suivent (issue 672)', async ({ page }) => {
  const LETTRES = 'LLGGGGLLGGGG'
  await ouvrir(page, LETTRES.slice(0, -1), { brouillon: { elements: decoder('LLLGGGGLLLGGG')!, nom: 'Ovale', origine: LETTRES }, decors: { [LETTRES]: [{ genre: 'arbre', x: 300, y: 250 }] } })
  await expect(page.locator('.atelier [data-decor]')).toHaveCount(0)
  await bouton(page, /^Grande courbe à gauche/).click()
  await expect(page.getByRole('img', { name: 'Ton circuit, avec son petit train et ses décors' }).locator('[data-decor="arbre"]')).toHaveCount(1)
})

test('défi réussi : un enfant qui tape sans s’arrêter finit par être obéi, et les boutons le montrent', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await semerAuPremierChargement(page, { inventaire: { 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, tunnel: 1 } })
  await page.goto('/')
  await bouton(page, 'Des défis').click()
  await bouton(page, /^Que des virages.*J’essaie$/).click()
  for (let i = 0; i < 8; i++) await bouton(page, /^Grande courbe à gauche/).click()
  await expect(etat(page)).toContainText('Défi réussi !')
  const autre = bouton(page, 'Un autre défi')
  const b = (await autre.boundingBox())!
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
  expect(await autre.evaluate((e) => Number(getComputedStyle(e).opacity))).toBeLessThan(1)
  // Un appui toutes les 400 ms, jamais une seconde de repos.
  await expect(async () => {
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
    await expect(autre).toHaveCount(0, { timeout: 50 })
  }).toPass({ intervals: [350], timeout: 5000 })
})

test('l’atelier vide montre la première droite en pointillé, puis elle s’en va (issue 174)', async ({ page }) => {
  await ouvrir(page, '')
  await expect(page.locator('.atelier [data-premiere]')).toHaveCount(1)
  // Le drapeau au départ, la flèche au bout : la droite se voit entre les deux.
  const bords = (s: string) => page.locator(`.atelier ${s}`).evaluate((e) => [e.getBoundingClientRect().left, e.getBoundingClientRect().right])
  const [[debut, fin], [, drapeau], [fleche]] = [await bords('[data-premiere]'), await bords('[data-depart]'), await bords('[data-fleche]')]
  expect((Math.min(fin, fleche) - Math.max(debut, drapeau)) / (fin - debut)).toBeGreaterThan(0.6)
  await bouton(page, /^Droite longue/).click()
  await expect(page.locator('.atelier [data-premiere]')).toHaveCount(0)
})

test('une rampe posée au milieu : la pièce restée en l’air est entourée (issue 843)', async ({ page }) => {
  await ouvrir(page, 'LMGG')
  await expect(etat(page)).toContainText('Une pièce est à la mauvaise hauteur.')
  await expect(page.locator('.atelier [data-chevauchement]')).toHaveCount(1)
})

for (const [quoi, code, lettres] of [['un pilier gêne', 'pilier', 'LLGGCCCGGGGLLMNCCCDDDDLLDD'], ['une rampe touche un passage à niveau', 'rampe', 'LPM']] as const)
  test(`${quoi} : poser plus loin n’arrangerait rien, la palette s’éteint (issue 844)`, async ({ page }) => {
    await ouvrir(page, lettres, { inventaire: { ...CAISSE, pilier: 9, 'passage-a-niveau': 1 } })
    await expect(etat(page)).toHaveAttribute('data-etat', code)
    for (const b of await palette(page).locator('button').all()) await expect(b).toHaveAccessibleName(/Retire d’abord une pièce$/)
  })

test('Ctrl+Z tenu enfoncé ne défait qu’un geste (issue 971)', async ({ page }) => {
  await ouvrir(page, '')
  for (let i = 0; i < 4; i++) await bouton(page, /^Droite longue/).click()
  await page.keyboard.down('Control')
  for (let i = 0; i < 3; i++) await page.keyboard.down('z')
  await page.keyboard.up('z')
  await page.keyboard.up('Control')
  await expect(page.locator('.atelier [data-rail]')).toHaveCount(3)
})

test('l’atelier se rouvre au rechargement même si un autre onglet a écrit entre-temps (issue 482)', async ({ page, context }) => {
  await ouvrir(page, 'LLG')
  const autre = await context.newPage()
  await autre.goto('/')
  await autre.evaluate(() => {
    const garde = JSON.parse(localStorage.getItem('tchoutchou-v1')!)
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ ...garde, state: { ...garde.state, atelier: false, materiel: { ...garde.state.materiel, locomotives: 1 } } }))
  })
  await autre.close()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'L’atelier' })).toBeVisible()
  await expect(page.locator('.atelier [data-rail]')).toHaveCount(3)
  // Quitté, il ne se rouvre pas.
  await bouton(page, 'Sortir de l’atelier').click()
  await page.reload()
  await expect(page.locator('nav.train')).toBeVisible()
  await expect(page.locator('.atelier')).toHaveCount(0)
})

test('défi réussi : taper encore ne quitte pas la fête, et aucun champ n’ouvre le clavier (issues 475, 495, 888)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await semerAuPremierChargement(page, { inventaire: { 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, tunnel: 1 } })
  await page.goto('/')
  await bouton(page, 'Des défis').click()
  // Avant la première étoile, l'invitation à essayer passe devant tout le reste (issue 475).
  await expect(page.locator('.defi').first()).toBeVisible()
  await expect.soft(page.locator('.collection')).toHaveCount(0)
  const fond = (l: string) => page.locator(l).first().evaluate((e) => getComputedStyle(e).backgroundColor)
  expect.soft(await fond('.defi .etat-defi')).not.toBe('rgba(0, 0, 0, 0)')
  expect.soft(await page.locator('.defi .bouton.discret').first().evaluate((e) => Number(getComputedStyle(e).fontWeight))).toBeLessThan(600)

  await bouton(page, /^Que des virages.*J’essaie$/).click()
  for (let i = 0; i < 8; i++) await bouton(page, /^Grande courbe à gauche/).click()
  await expect(etat(page)).toContainText('Défi réussi !')
  await expect.soft(page.getByLabel('Son nom')).toHaveCount(0)
  const b = (await bouton(page, 'Un autre défi').boundingBox())!
  // Cinq appuis, une seconde et demie en tout : jamais une seconde de repos.
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(300)
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
  }
  await expect(etat(page)).toContainText('Défi réussi !')
  // Un doigt reposé, lui, est obéi ; et le circuit gardé se nomme sur sa fiche.
  await bouton(page, 'Garder ce circuit').click()
  await expect(bouton(page, 'Renommer')).toBeVisible()
})

test('« Décorer », 320 px et texte à 200 % : le tapis reste sous les yeux pendant qu’on choisit une image (issue 881)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/#circuit=LLGGGGLLGGGG&nom=Ovale')
  await bouton(page, 'Décorer').click()
  await agrandir(page)
  const images = page.getByRole('group', { name: 'Décors à poser' })
  const tapis = page.locator('.decorer .tapis')
  for (const nom of ['Tunnel', 'Enlever', 'Fini']) {
    const image = images.getByRole('button', { name: nom, exact: true })
    await image.evaluate((e) => e.scrollIntoView({ block: 'end' }))
    const [t, i] = [(await tapis.boundingBox())!, (await image.boundingBox())!]
    expect(t.y, nom).toBeGreaterThanOrEqual(0)
    expect(t.height, nom).toBeGreaterThan(180)
    expect(i.y, nom).toBeGreaterThanOrEqual(t.y + t.height)
  }
  const [un, deux] = await images.locator('button').evaluateAll((l) => l.slice(0, 2).map((x) => x.getBoundingClientRect().toJSON() as DOMRect))
  expect(deux!.left - un!.right).toBeGreaterThanOrEqual(8)
})

test('un bouton armé s’annonce au lecteur d’écran, et se tait désarmé (issue 605)', async ({ page }) => {
  await ouvrir(page, 'LLG')
  const annonce = page.locator('#annonce-confirmer')
  await expect(annonce).toHaveAttribute('aria-live', 'assertive')
  await expect(annonce).toHaveText('')
  await bouton(page, 'Tout effacer').click()
  await expect(annonce).toHaveText('Pour confirmer, appuyez une seconde fois.')
  await page.keyboard.press('Escape')
  await expect(annonce).toHaveText('')
})
