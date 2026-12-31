import { expect, test, type Page } from '@playwright/test'
import { caisses50 } from '../unit/caisses'
import { arriver, arriverAvec, remplirCaisse } from './entree'
import { ecrireMemoire } from './memoire'
import { nombreDePages } from './papier'
import { codeDeLaPorte, champPorte, ouvrirReglages } from './porte'

/** Anciens constats bas : la caisse, ses liens, sa copie, sa feuille, et ce qui se dit autour. */

const ROND = 'GGGGGGGG'
const OVALE = 'LGGGGLGGGG'
const onglet = (page: Page, nom: string) => page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: nom })
const etat = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1') ?? '{"state":{}}').state)
const garde = (code: string, nom: string) => ({ circuit: { id: code, nom, elements: [...code].map((c) => (c === 'L' ? { piece: 'droite-longue' } : { piece: 'courbe-grande', sens: 1 })) }, ajoute: 1 })

test('un lien de caisse sans réponse survit à un détour puis à un rechargement (issue 503)', async ({ page }) => {
  await page.goto('/#caisse=courbe-grande.12,droite-longue.3')
  const question = page.getByRole('group', { name: 'Remplacer la caisse par celle du lien ?' })
  await expect(question).toBeVisible()
  await onglet(page, 'Idées').click()
  await page.reload()
  await onglet(page, 'Mes rails').click()
  await expect(question).toBeVisible()
  await question.getByRole('button', { name: 'Non, garder la mienne' }).click()
  await page.reload()
  await onglet(page, 'Mes rails').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
  await expect(question).toHaveCount(0)
})

test('deux liens de circuit de suite : « retour » deux fois ne rouvre pas le premier (issue 358)', async ({ page }) => {
  await page.goto(`/#circuit=${ROND}&nom=Premier`)
  await expect(page.getByRole('heading', { level: 1, name: 'Premier' })).toBeVisible()
  await page.evaluate((h) => (window.location.hash = h), `#circuit=${OVALE}&nom=Second`)
  await expect(page.getByRole('heading', { level: 1, name: 'Second' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Second' })).toHaveCount(0)
  await page.goBack().catch(() => undefined)
  await page.waitForTimeout(400)
  await expect(page.getByRole('heading', { level: 1, name: 'Premier' })).toHaveCount(0)
})

test('un nom de caisse en cours de frappe survit au changement fait dans une autre fenêtre (issue 984)', async ({ context, page }) => {
  await arriverAvec(page, { inventaire: { arbre: 1 }, idCaisse: 1, nomCaisse: 'Maison', autresCaisses: [{ id: 2, nom: 'École', inventaire: { gare: 1 }, materiel: {} }] })
  await page.locator('.caisses summary').click()
  const champ = page.getByLabel('Nom de cette caisse')
  await champ.press('End')
  await champ.pressSequentially(' de Mamie')
  const autre = await context.newPage()
  await arriver(autre)
  await autre.locator('.caisses select').selectOption({ label: 'École' })
  await expect.poll(async () => (await etat(page)).autresCaisses.map((c: { nom: string }) => c.nom)).toEqual(['Maison de Mamie'])
  await expect(page.getByText(/est enregistré/)).toBeVisible()
})

test('un nom de caisse déjà enregistré n’écrase pas celui qu’une autre fenêtre donne ensuite (issue 984)', async ({ context, page }) => {
  await arriverAvec(page, { inventaire: { arbre: 1 }, idCaisse: 1, nomCaisse: 'Maison', autresCaisses: [{ id: 2, nom: 'École', inventaire: { gare: 1 }, materiel: {} }] })
  const renommer = async (p: Page, nom: string) => {
    await p.locator('.caisses summary').click()
    await p.getByLabel('Nom de cette caisse').press('ControlOrMeta+a')
    await p.getByLabel('Nom de cette caisse').pressSequentially(nom)
    await p.getByRole('button', { name: 'Enregistrer le nom' }).click()
    await expect.poll(async () => (await etat(p)).nomCaisse).toBe(nom)
  }
  await renommer(page, 'Salon')
  const autre = await context.newPage()
  await arriver(autre)
  await renommer(autre, 'Grenier')
  await autre.locator('.caisses select').selectOption({ label: 'École' })
  // La première fenêtre a suivi : elle montre l'École, et n'a rien réécrit.
  await expect(page.locator('.caisses select')).toHaveValue('2')
  await page.waitForTimeout(300)
  expect((await etat(page)).autresCaisses.map((c: { nom: string }) => c.nom)).toEqual(['Grenier'])
})

test('les flèches comptent d’un en un, et le maximum se dit (issues 134 et 327)', async ({ page }) => {
  await arriverAvec(page, { inventaire: { arbre: 12 }, materiel: { locomotive: 99, wagon: 0, voiture: 0 } })
  const arbres = page.getByLabel('Nombre de pièces : Arbre')
  await arbres.press('ArrowUp')
  await expect(arbres).toHaveValue('13')
  await arbres.press('ArrowDown')
  await arbres.press('ArrowDown')
  await expect(arbres).toHaveValue('11')
  await arbres.press('ControlOrMeta+a')
  await arbres.pressSequentially('5000')
  await expect(page.getByText('999 au plus')).toBeVisible()
  await arbres.blur()
  await expect(arbres).toHaveValue('999')
  const plus = page.getByRole('button', { name: /^Ajouter un véhicule : Locomotive/ })
  await expect(plus).toHaveAttribute('aria-disabled', 'true')
  // Éteint sans perdre le focus.
  await plus.focus()
  await expect(plus).toBeFocused()
})

test('des photos choisies : le navigateur demande avant de recharger la page (issue 134)', async ({ page }) => {
  await arriver(page)
  await ouvrirReglages(page)
  await page.getByLabel('Clé Anthropic').pressSequentially('sk-ant-essai-0123456789-abcdefghijklmnop')
  await page.getByRole('button', { name: 'Enregistrer la clé' }).click()
  await onglet(page, 'Mes rails').click()
  await page.getByRole('button', { name: 'Compter avec des photos' }).click()
  await page.getByLabel('Choisir des photos').setInputFiles({ name: 'rails.png', mimeType: 'image/png', buffer: await page.screenshot() })
  await expect(page.locator('.photos img')).toHaveCount(1)
  const demande = page.waitForEvent('dialog', { timeout: 5000 })
  const recharge = page.reload().catch(() => undefined)
  const boite = await demande
  expect(boite.type()).toBe('beforeunload')
  await boite.accept()
  await recharge
})

const TUNNELS = { inventaire: { ...caisses50(1), tunnel: 3 }, voulu: { tunnel: 3 } }

test('« Je veux… » : la caisse vidée se dit comme telle (issue 883)', async ({ page }) => {
  await page.goto('/')
  await ecrireMemoire(page, { inventaire: {}, voulu: { tunnel: 3 } })
  await page.reload()
  await expect(page.getByText('La caisse est vide : « Je veux… » ne demande plus rien.')).toBeVisible()
})

test('« Je veux… » : une pièce retirée puis remise dans une autre fenêtre rend la demande (issue 885)', async ({ context, page }) => {
  await arriverAvec(page, TUNNELS)
  await onglet(page, 'Idées').click()
  await expect(page.getByText('Je veux au moins : 3 tunnels.')).toBeVisible()
  // La demande se montre aussi en dessins, pour qui ne lit pas (issue 384).
  await expect(page.locator('.demande-dessins svg')).toHaveCount(1)
  await expect(page.locator('.contient').first().locator('svg')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Tout autoriser' }).locator('svg')).toHaveCount(1)
  const autre = await context.newPage()
  await arriver(autre)
  await autre.getByRole('button', { name: 'Retirer une pièce : Tunnel' }).click()
  await expect(page.getByText(/J’ai ajusté.*à vos rails/)).toBeVisible()
  await autre.getByRole('button', { name: 'Ajouter une pièce : Tunnel' }).click()
  await expect(page.getByText('Je veux au moins : 3 tunnels.')).toBeVisible()
  await expect(page.getByText(/J’ai ajusté/)).toHaveCount(0)
})

test('reçu sans caisse saisie, quatre toits sont « des tunnels », pas ceux de la caisse (issue 879)', async ({ page }) => {
  await arriver(page)
  await ecrireMemoire(page, { decors: { LLGGGGLLGGGG: [0, 1, 6, 7].map((rang) => ({ genre: 'tunnel', x: 0, y: 0, variante: 0, rang })) } })
  await page.goto('about:blank')
  await page.goto('/#circuit=LLGGGGLLGGGG&nom=Quatre')
  await expect(page.getByText('Les toits violets, sur le plan, ce sont des tunnels')).toBeVisible()
})

test('la carte d’un circuit gardé et sa feuille disent la caisse (issue 918)', async ({ page }) => {
  await arriverAvec(page, { inventaire: { 'courbe-grande': 6 }, idCaisse: 1, nomCaisse: 'Salle bleue', autresCaisses: [{ id: 2, nom: 'Salle rouge', inventaire: {}, materiel: {} }], favoris: [garde(ROND, 'Le rond')] })
  await onglet(page, 'Mes circuits').click()
  await expect(page.locator('[data-carte]').first()).toContainText('Il manque 2 pièces dans la caisse')
  await page.getByRole('button', { name: 'Ouvrir le circuit Le rond' }).click()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.caisse-imprimee')).toHaveText('Caisse : « Salle bleue ».')
})

test('« Tout remettre à neuf » demande, vide, et se rattrape (issue 919)', async ({ page }) => {
  await arriverAvec(page, { inventaire: { arbre: 3 }, favoris: [garde(ROND, 'Le rond')] })
  await ouvrirReglages(page)
  await page.getByRole('button', { name: 'Tout remettre à neuf' }).click()
  const question = page.getByRole('group', { name: 'Tout remettre à neuf ?' })
  await expect(question).toBeFocused()
  await expect(question).toContainText('1 circuit gardé')
  expect((await etat(page)).inventaire).toEqual({ arbre: 3 })
  await question.getByRole('button', { name: 'Oui, tout remettre à neuf' }).click()
  await expect.poll(async () => (await etat(page)).inventaire).toEqual({})
  expect((await etat(page)).favoris).toEqual([])
  await page.getByRole('button', { name: 'Tout remettre comme avant' }).click()
  await expect.poll(async () => (await etat(page)).inventaire).toEqual({ arbre: 3 })
  expect((await etat(page)).favoris).toHaveLength(1)
})

test('les tiroirs de l’atelier se reconnaissent à leur dessin (issue 782)', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page, 1, { 'passage-a-niveau': 1 })
  await onglet(page, 'Idées').click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  const tiroirs = page.getByRole('group', { name: 'Sortes de pièces' }).getByRole('button')
  await expect(tiroirs).toHaveCount(2)
  for (const t of await tiroirs.all()) await expect(t.locator('svg')).toHaveCount(1)
})

const NEUF_SORTES = { 'droite-240': 2, 'droite-108': 4, 'droite-72': 4, 'passage-a-niveau': 1, gare: 1, arbre: 2 }
test('couchée, la feuille d’un circuit à neuf sortes de pièces tient sur une page, avant celle du grand plan (issue 920)', async ({ page }, info) => {
  test.skip(info.project.name !== 'ordinateur', 'Le papier ne dépend pas de l’écran.')
  await arriver(page)
  await remplirCaisse(page, 1, NEUF_SORTES)
  await page.goto('/#circuit=LCMLNCCddddCCCddddCCCdDdLLLCUTUTUTGGLLGGLUTGG&nom=La%20boucle')
  await page.getByRole('checkbox', { name: 'Imprimer aussi ce tableau' }).waitFor()
  // Un circuit de 47 pièces a toujours, en plus, son plan numéroté en grand sur la seconde page.
  expect(await nombreDePages(page, { landscape: true })).toBe(2)
  expect(await nombreDePages(page, { landscape: true, format: 'Letter' })).toBe(2)
})

test('à 320 × 256, le champ de la porte des grands se voit sans défiler (issue 390)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 })
  await arriver(page)
  await onglet(page, 'Réglages').click()
  const champ = (await champPorte(page).boundingBox())!
  const menu = (await page.locator('nav.train').boundingBox())!
  expect(champ.y + champ.height).toBeLessThanOrEqual(menu.y)
  await champPorte(page).pressSequentially(await codeDeLaPorte(page))
  await page.getByRole('button', { name: 'Entrer', exact: true }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Mesurer mes rails' })).toBeVisible()
})

for (const [width, height, taille] of [[195, 422, 100], [390, 844, 200], [320, 568, 200]] as const)
  test(`à ${width} px et texte à ${taille} %, le train entier se voit et la page se lit (issues 387, 793 et 985)`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.addInitScript((t) => addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = `${t}%`)), taille)
    await page.goto('/#caisse=courbe-grande.12,droite-longue.3')
    const question = page.getByRole('group', { name: 'Remplacer la caisse par celle du lien ?' })
    await expect(question).toBeVisible()
    await expect.poll(async () => { const b = (await onglet(page, 'Jouer').boundingBox())!; return b.x + b.width }).toBeLessThanOrEqual(width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    // Ce qui reste collé en bas laisse au moins la moitié de l'écran à la page.
    const colle = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('nav.train, .barre-suite')].filter((e) => ['fixed', 'sticky'].includes(getComputedStyle(e).position)).reduce((s, e) => s + e.offsetHeight, 0))
    expect(colle).toBeLessThanOrEqual(height / 2)
  })
