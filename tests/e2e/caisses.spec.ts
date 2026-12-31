import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { arriver, arriverAvec, recharger } from './entree'
import { ecrireMemoire } from './memoire'
import { franchirLaPorte } from './porte'

/** Plusieurs caisses : les nommer, passer de l'une à l'autre, envoyer la sienne (issue 917). */

const RANGEE = { materiel: { locomotive: 0, wagon: 0, voiture: 0 }, avant: null, materielAvant: null, plusAvant: [] }
/** Trois caisses, la rouge ouverte. */
const TROIS = {
  idCaisse: 2,
  nomCaisse: 'Caisse rouge',
  inventaire: { 'courbe-grande': 16, 'droite-longue': 4 },
  materiel: { locomotive: 1, wagon: 2, voiture: 0 },
  autresCaisses: [{ ...RANGEE, id: 1, nom: 'Caisse bleue', inventaire: { 'courbe-grande': 8 } }, { ...RANGEE, id: 3, nom: 'Petite caisse', inventaire: { arbre: 3 } }],
  cotesRevues: true,
}

const choix = (page: Page) => page.getByLabel('Caisse ouverte')
const deplier = (page: Page) => page.locator('.caisses summary').click()
const courbes = (page: Page) => page.getByLabel('Nombre de pièces : Grande courbe')
const garde = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state)

test('la famille à caisse unique ne voit qu’une ligne ; nommée puis suivie d’une autre, chacune garde ses rails', async ({ page }) => {
  await arriverAvec(page, { inventaire: { 'courbe-grande': 16 } })
  await expect(choix(page)).toHaveCount(0)
  expect((await page.locator('.caisses').boundingBox())!.height).toBeLessThanOrEqual(60)

  await deplier(page)
  const nom = page.getByLabel('Nom de cette caisse')
  await nom.pressSequentially('Caisse de la ludothèque, salle du haut')
  // Le champ s'arrête à 24 caractères, sans rien refuser en route.
  await expect(nom).toHaveValue('Caisse de la ludothèque,')
  await nom.fill('')
  await nom.pressSequentially('Rouge')
  await nom.press('Enter')
  const neuve = page.getByLabel('Nom de la nouvelle caisse')
  await neuve.pressSequentially('rouge')
  await neuve.press('Enter')
  await expect(page.locator('.caisses [role=alert]')).toContainText('porte déjà ce nom')
  await expect(neuve).toHaveValue('rouge')
  await expect(neuve).toBeFocused()
  await neuve.fill('')
  await neuve.pressSequentially('Bleue')
  await neuve.press('Enter')

  await expect(choix(page)).toBeFocused()
  await expect(choix(page).locator('option')).toHaveText(['Rouge', 'Bleue'])
  await expect(page.locator('.caisses [role=status]')).toHaveText('« Bleue » est ouverte : vide.')
  await expect(courbes(page)).toHaveValue('0')
  await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await recharger(page)
  await expect(courbes(page)).toHaveValue('1')
  await choix(page).selectOption('Rouge')
  await expect(courbes(page)).toHaveValue('16')
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.ecran-idees .chapo')).toContainText('16 rails de « Rouge »')
})

test('supprimer demande, se rattrape, et n’est pas proposé pour la dernière', async ({ page }) => {
  await arriverAvec(page, TROIS)
  await deplier(page)
  await page.getByRole('button', { name: /^Supprimer « Caisse rouge »/ }).click()
  const question = page.getByRole('group', { name: /Supprimer « Caisse rouge »/ })
  await expect(question).toBeFocused()
  await expect(question).toContainText('20 pièces et 3 véhicules')
  await question.getByRole('button', { name: 'Non, la garder' }).click()
  await expect(page.getByRole('button', { name: /^Supprimer « Caisse rouge »/ })).toBeFocused()
  expect((await garde(page)).autresCaisses).toHaveLength(2)

  await page.keyboard.press('Enter')
  await question.getByRole('button', { name: 'Oui, la supprimer' }).click()
  await expect(choix(page).locator('option')).toHaveText(['Caisse bleue', 'Petite caisse'])
  const remettre = page.getByRole('button', { name: /Remettre « Caisse rouge »/ })
  await expect(remettre).toBeFocused()
  await remettre.click()
  await expect(courbes(page)).toHaveValue('16')
  await expect(choix(page).locator('option')).toHaveText(['Caisse bleue', 'Caisse rouge', 'Petite caisse'])

  for (const nom of ['Caisse rouge', 'Caisse bleue']) {
    await deplier(page)
    await page.getByRole('button', { name: new RegExp(`^Supprimer « ${nom} »`) }).click()
    await page.getByRole('button', { name: 'Oui, la supprimer' }).click()
  }
  await deplier(page)
  await expect(page.getByRole('button', { name: /^Supprimer/ })).toHaveCount(0)
  await expect(choix(page)).toHaveCount(0)
})

test('« Envoyer » : le lien contient la caisse, pas son nom, et l’autre appareil peut en faire une caisse de plus', async ({ page, browser }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined })
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t: string) => { document.body.dataset.copie = t; return Promise.resolve() } } })
  })
  await arriverAvec(page, TROIS)
  await page.locator('summary', { hasText: 'Envoyer « Caisse rouge »' }).click()
  const envoi = page.locator('details.partage')
  await expect(envoi).toContainText('ni le nom')
  await expect(envoi.getByRole('img', { name: 'QR code de la caisse' })).toBeVisible()
  await envoi.getByRole('button', { name: 'Envoyer le lien' }).click()
  await expect(envoi.getByRole('status')).toHaveText('Lien copié.')
  const lien = (await page.evaluate(() => document.body.dataset.copie))!
  expect(lien).toMatch(/#caisse=gare\.0,courbe-grande\.16,droite-longue\.4&trains=locomotive\.1,wagon\.2,locomotive\.0$/)
  expect(decodeURIComponent(lien)).not.toMatch(/rouge/i)

  const autre = await (await browser.newContext({ viewport: { width: 360, height: 640 } })).newPage()
  await autre.goto('/')
  await ecrireMemoire(autre, { inventaire: { 'courbe-grande': 3 } })
  await autre.goto('about:blank')
  await autre.goto(lien)
  const question = autre.getByRole('group', { name: 'Remplacer la caisse par celle du lien ?' })
  await expect(question).not.toContainText('illisible')
  await question.getByRole('button', { name: 'En faire une caisse de plus' }).click()
  await expect(choix(autre).locator('option:checked')).toHaveText('Caisse reçue')
  await expect(courbes(autre)).toHaveValue('16')
  await choix(autre).selectOption('Ma caisse')
  await expect(courbes(autre)).toHaveValue('3')
})

test('une caisse vide ne s’envoie pas', async ({ page }) => {
  await arriver(page)
  await expect(page.locator('details.partage')).toHaveCount(0)
})

test('la copie de secours porte le nom de la caisse et les rend toutes sur un autre appareil', async ({ page, browser }) => {
  await arriverAvec(page, TROIS)
  const reglages = async (p: Page) => {
    await p.getByRole('button', { name: 'Réglages' }).click()
    await franchirLaPorte(p)
  }
  await reglages(page)
  const [fichier] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Enregistrer une copie' }).click()])
  expect(fichier.suggestedFilename()).toMatch(/^tchoutchou-caisse-rouge-et-2-autres-\d{4}-\d{2}-\d{2}\.json$/)
  await expect(page.locator('.copie [role=status]')).toContainText('3 caisses')

  const autre = await (await browser.newContext()).newPage()
  await arriver(autre)
  await reglages(autre)
  await autre.getByLabel('Fichier de copie').setInputFiles({ name: 'copie.json', mimeType: 'application/json', buffer: await readFile(await fichier.path()) })
  await autre.getByRole('button', { name: 'Remplacer par la copie' }).click()
  await autre.getByRole('button', { name: 'Mes rails' }).click()
  await expect(choix(autre).locator('option')).toHaveText(['Caisse bleue', 'Caisse rouge', 'Petite caisse'])
  await choix(autre).selectOption('Caisse bleue')
  await expect(courbes(autre)).toHaveValue('8')

  // Une copie d'avant, à une seule caisse, le dit avant de prendre la place des trois.
  await reglages(autre)
  await autre.getByLabel('Fichier de copie').setInputFiles({ name: 'vieille.json', mimeType: 'application/json', buffer: Buffer.from('{"application":"tchoutchou","format":1,"donnees":{"inventaire":{"arbre":2}}}') })
  await expect(autre.getByRole('group', { name: 'Reprendre cette copie ?' })).toContainText('Elle ne contient qu’une seule caisse. Elle remplacera tout ce qu’il y a sur cet appareil : 3 caisses')
})

test('une caisse ajoutée dans un onglet arrive dans l’autre, sans perdre ce qu’on y change', async ({ page, context }) => {
  await arriverAvec(page, { inventaire: { 'courbe-grande': 2 } })
  const autre = await context.newPage()
  await arriver(autre)
  await deplier(autre)
  await autre.getByLabel('Nom de la nouvelle caisse').fill('Chez Papi')
  await autre.getByRole('button', { name: 'Ajouter une caisse' }).click()
  const appui = Date.now()
  await page.bringToFront()
  await expect(choix(page).locator('option')).toHaveText(['Ma caisse', 'Chez Papi'])
  // Le temps de changer de fenêtre : sous une demi-seconde, l'application croit que les deux onglets se sont croisés.
  await expect.poll(() => Date.now() - appui).toBeGreaterThan(600)
  await choix(page).selectOption('Ma caisse')
  await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await recharger(page)
  await expect(courbes(page)).toHaveValue('3')
  await expect(choix(page).locator('option')).toHaveText(['Ma caisse', 'Chez Papi'])
})

test('mémoire pleine : la caisse neuve se dit non enregistrée, celles d’avant sont intactes au rechargement', async ({ page }) => {
  await arriverAvec(page, TROIS)
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('plein', 'QuotaExceededError') }
  })
  await deplier(page)
  await page.getByLabel('Nom de la nouvelle caisse').fill('Verte')
  await page.getByRole('button', { name: 'Ajouter une caisse' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'n’enregistre pas' })).toBeVisible()
  await expect(choix(page).locator('option')).toHaveCount(4)
  await recharger(page)
  await expect(choix(page).locator('option')).toHaveText(['Caisse bleue', 'Caisse rouge', 'Petite caisse'])
  await expect(courbes(page)).toHaveValue('16')
})

for (const [nom, largeur, hauteur, taille] of [['320 px', 320, 568, 100], ['téléphone à 200 %', 390, 844, 200], ['320 px à 200 %', 320, 568, 200], ['paysage', 740, 360, 100]] as const) {
  test(`${nom} : rien ne déborde, et chaque cible se touche`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await arriverAvec(page, { ...TROIS, nomCaisse: 'LudothèqueMunicipaleHaut' })
    await page.addStyleTag({ content: `html { font-size: ${taille}% !important }` })
    await deplier(page)
    await page.getByRole('button', { name: /^Supprimer/ }).click()
    await page.locator('details.partage summary').click()
    const debords = await page.evaluate(() => [...document.querySelectorAll('.caisses *, .partage *')].filter((e) => !e.closest('.cache, svg') && e.getBoundingClientRect().right > innerWidth + 0.5).map((e) => e.outerHTML.slice(0, 80)))
    expect(debords).toEqual([])
    // Comparée à elle-même sans les caisses : elles n'élargissent pas la page.
    const large = () => page.evaluate(() => document.documentElement.scrollWidth)
    const avec = await large()
    for (const c of await page.locator('.caisses :is(button, select, input, summary), .partage :is(summary, button)').all()) expect((await c.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await page.addStyleTag({ content: '.caisses, .partage { display: none !important }' })
    expect(avec).toBeLessThanOrEqual(await large())
  })
}

test('un comptage par photo versé, puis une autre caisse regardée : l’annuler le rend encore à relire', async ({ page }) => {
  const resultat = { quantites: { 'courbe-grande': 16 }, confiances: { 'courbe-grande': 'sure' }, remarques: [] }
  await arriver(page)
  await ecrireMemoire(page, { ...TROIS, avant: { arbre: 1 }, materielAvant: TROIS.materiel })
  await page.evaluate((r) => sessionStorage.setItem('tchoutchou-verse', JSON.stringify({ resultat: r, quantites: r.quantites, avant: { arbre: 1 }, caisse: 2 })), resultat)
  await recharger(page)
  await choix(page).selectOption('Caisse bleue')
  await expect(courbes(page)).toHaveValue('8')
  await choix(page).selectOption('Caisse rouge')
  // Retrouvé en revenant : ce changement-là n'est pas d'à l'instant.
  await expect(page.locator('.annulation')).toContainText('Dernier changement de la caisse')
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await expect(page.getByRole('button', { name: 'Relire le comptage' })).toBeVisible()
})

test('un lien reçu en bas de « Mes rails » montre sa question, titre et réponses', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await arriverAvec(page, TROIS)
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
  await page.evaluate(() => (location.hash = '#caisse=courbe-grande.12'))
  const question = page.getByRole('group', { name: 'Remplacer « Caisse rouge » par la caisse du lien ?' })
  await expect(question.getByRole('heading')).toBeInViewport({ ratio: 1 })
  await expect(question.getByRole('button', { name: 'En faire une caisse de plus' })).toBeInViewport({ ratio: 1 })
})

test('la question du lien, texte à 200 % : elle ne montre pas « Oui, remplacer » sans son titre', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await arriverAvec(page, TROIS)
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
  await page.evaluate(() => (location.hash = '#caisse=courbe-grande.12'))
  const question = page.getByRole('group', { name: 'Remplacer « Caisse rouge » par la caisse du lien ?' })
  await expect(question).toBeFocused()
  await expect(question.getByRole('heading')).toBeInViewport({ ratio: 0.6 })
  expect((await question.getByRole('heading').boundingBox())!.y).toBeGreaterThanOrEqual(-1)
})

test('« En faire une caisse de plus » dit ce qui est ouvert', async ({ page }) => {
  await arriverAvec(page, TROIS)
  await page.evaluate(() => (location.hash = '#caisse=courbe-grande.16,droite-longue.10&trains=locomotive.1,wagon.2'))
  await page.getByRole('button', { name: 'En faire une caisse de plus' }).click()
  const dit = page.locator('.caisses [role=status]')
  await expect(dit).toHaveText('« Caisse reçue » est ouverte : 26 pièces et 3 véhicules.')
  await expect(dit).toHaveClass('avis')
  await expect(dit).toBeInViewport({ ratio: 1 })
})

test('un nom tapé sans être enregistré l’est avant d’ouvrir une autre caisse ; déjà pris, on reste sur place', async ({ page }) => {
  await arriverAvec(page, TROIS)
  await deplier(page)
  const nom = page.getByLabel('Nom de cette caisse')
  const alerte = page.locator('.caisses [role=alert]')
  await nom.fill('')
  await nom.pressSequentially('Petite caisse')
  // Changer de caisse, volet replié : il se rouvre sur le refus.
  await deplier(page)
  await expect(nom).toBeHidden()
  await choix(page).selectOption('Caisse bleue')
  await expect(alerte).toContainText('porte déjà ce nom')
  await expect(nom).toBeFocused()
  await expect(nom).toHaveValue('Petite caisse')
  await expect(choix(page).locator('option:checked')).toHaveText('Caisse rouge')
  // En ajouter une, ou en recevoir une par un lien : pareil.
  await page.getByLabel('Nom de la nouvelle caisse').fill('Verte')
  await page.getByRole('button', { name: 'Ajouter une caisse' }).click()
  await expect(alerte).toHaveCount(1)
  await expect(nom).toBeFocused()
  await page.evaluate(() => (location.hash = '#caisse=courbe-grande.12'))
  await page.getByRole('button', { name: 'En faire une caisse de plus' }).click()
  await expect(nom).toBeFocused()
  await page.getByRole('button', { name: 'Non, garder la mienne' }).click()
  await expect(choix(page).locator('option')).toHaveCount(3)

  await nom.fill('Grenier')
  await choix(page).selectOption('Caisse bleue')
  await expect(page.locator('.caisses [role=status]')).toHaveText('Le nom « Grenier » est enregistré. « Caisse bleue » est ouverte : 8 pièces.')
  await nom.fill('Salon')
  await page.getByRole('button', { name: 'Ajouter une caisse' }).click()
  await expect(choix(page).locator('option')).toHaveText(['Salon', 'Grenier', 'Petite caisse', 'Verte'])
  await expect(choix(page).locator('option:checked')).toHaveText('Verte')
})

test('« Enregistrer le nom » garde le focus ; seule et nommée, la caisse se lit sur sa ligne', async ({ page }) => {
  await arriverAvec(page, { inventaire: { 'courbe-grande': 16 } })
  await deplier(page)
  const nom = page.getByLabel('Nom de cette caisse')
  await nom.pressSequentially(' Rouge ')
  const bouton = page.getByRole('button', { name: 'Enregistrer le nom' })
  await bouton.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.caisses [role=status]')).toContainText('« Rouge »')
  await expect(bouton).toBeFocused()
  await expect(nom).toHaveValue('Rouge')
  await expect(page.locator('.caisses summary')).toHaveText('« Rouge » : la renommer, en ajouter une')
})

for (const [largeur, hauteur] of [[390, 664], [740, 360]] as const) {
  test(`${largeur} × ${hauteur} : après une suppression, le message et « Remettre » sont ensemble à l’écran`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    const bleue = { ...TROIS.autresCaisses[0]!, avant: { arbre: 1 } }
    await arriverAvec(page, { ...TROIS, autresCaisses: [bleue, TROIS.autresCaisses[1]] })
    await deplier(page)
    await page.getByRole('button', { name: /^Supprimer « Caisse rouge »/ }).click()
    await page.getByRole('button', { name: 'Oui, la supprimer' }).click()
    const remettre = page.getByRole('button', { name: /Remettre « Caisse rouge »/ })
    await expect(remettre).toBeFocused()
    await expect(page.locator('.caisses [role=status]')).toBeInViewport({ ratio: 1 })
    await expect(remettre).toBeInViewport({ ratio: 1 })
    const menu = (await page.locator('nav.train').boundingBox())!
    const b = (await remettre.boundingBox())!
    // En paysage, le menu peut être sur le côté.
    expect(b.y + b.height <= menu.y || menu.y < 10).toBe(true)
  })
}

test('comptage par photo : la caisse visée est nommée, et la question se referme si un autre onglet en ouvre une autre', async ({ page, context }) => {
  await arriver(page)
  await ecrireMemoire(page, TROIS)
  await page.evaluate(() => sessionStorage.setItem('tchoutchou-relecture', JSON.stringify({ resultat: { quantites: { tunnel: 3 }, confiances: { tunnel: 'sure' }, remarques: [] }, quantites: { tunnel: 3 } })))
  await recharger(page)
  await page.getByRole('button', { name: 'Relire le comptage' }).click()
  await expect(page.getByRole('button', { name: 'Ajouter à « Caisse rouge »' })).toBeVisible()
  await page.getByRole('button', { name: 'Remplacer « Caisse rouge »…' }).click()
  await expect(page.getByRole('group', { name: 'Remplacer toute la caisse « Caisse rouge » ?' })).toContainText('La caisse « Caisse rouge » contient 20 pièces')

  const autre = await context.newPage()
  await arriver(autre)
  await choix(autre).selectOption('Caisse bleue')
  await page.bringToFront()
  await expect(page.getByRole('button', { name: 'Remplacer « Caisse bleue »…' })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Oui, remplacer' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Ajouter à « Caisse bleue »' }).click()
  await expect.poll(async () => (await garde(page)).inventaire).toEqual({ 'courbe-grande': 8, tunnel: 3 })
})

test('sauvegarde disparue, double sain : les autres caisses reviennent, et l’écran dit ce qui manque', async ({ page }) => {
  await arriverAvec(page, TROIS)
  // Un changement écrit le double, puis la sauvegarde se perd.
  await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await page.evaluate(() => localStorage.removeItem('tchoutchou-v1'))
  await recharger(page)
  await expect(choix(page).locator('option')).toHaveText(['Caisse bleue', 'Caisse rouge', 'Petite caisse'])
  const avis = page.locator('.sauvegarde-signalee')
  await expect(avis).toContainText('Vos autres caisses sont revenues. Les rails de « Caisse rouge », eux, ne sont pas revenus')
  await avis.getByRole('button', { name: 'Fermer' }).click()
  await expect(avis).toHaveCount(0)
  await choix(page).selectOption('Caisse bleue')
  await expect(courbes(page)).toHaveValue('8')
})

test('une sauvegarde abîmée de trop de caisses dit combien n’entrent pas', async ({ page }) => {
  const rangee = (id: number) => ({ ...RANGEE, id, nom: `Caisse n${id}`, inventaire: { arbre: 1 } })
  await arriverAvec(page, { inventaire: { arbre: 1 }, autresCaisses: Array.from({ length: 18 }, (_, i) => rangee(i + 2)), cotesRevues: true })
  await page.getByRole('button', { name: 'Réglages' }).click()
  await franchirLaPorte(page)
  // Coupée en route, après trois caisses de plus.
  const texte = JSON.stringify({ state: { inventaire: { arbre: 1 }, autresCaisses: [rangee(100), rangee(101), rangee(102)], favoris: [] } }).slice(0, -3)
  await page.getByLabel('Fichier de copie').setInputFiles({ name: 'abimee.txt', mimeType: 'text/plain', buffer: Buffer.from(texte) })
  await expect(page.getByRole('group', { name: 'Reprendre cette sauvegarde abîmée ?' })).toContainText('vingt caisses au plus : 2 caisses n’entreront pas')
  await page.getByRole('button', { name: 'Ajouter ce qui a été relu' }).click()
  await expect(page.locator('.copie [role=status]')).toContainText('2 caisses ne sont pas entrées. Gardez le fichier.')
})
