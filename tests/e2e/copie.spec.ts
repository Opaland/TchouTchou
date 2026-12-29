import { readFile } from 'node:fs/promises'
import { arriver } from './entree'
import { expect, test, type Page } from '@playwright/test'
import { franchirLaPorte } from './porte'

const reglages = async (page: Page) => {
  await page.getByRole('button', { name: 'Réglages' }).click()
  await franchirLaPorte(page)
  await expect(page.getByRole('button', { name: 'Enregistrer une copie' })).toBeVisible()
}

/** Un appareil avec une caisse de 50 pièces et « Le rond » gardé ; rend le texte de la copie qu'il enregistre. */
async function copieDUnAppareilRempli(page: Page): Promise<string> {
  await page.goto('/#circuit=GGGGGGGG&nom=Le%20rond')
  // Reçu par lien : il est déjà rangé dans « Mes circuits ».
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Mes rails' }).click()
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await reglages(page)
  const [telechargement] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Enregistrer une copie' }).click()])
  expect(telechargement.suggestedFilename()).toMatch(/^tchoutchou-\d{4}-\d{2}-\d{2}\.json$/)
  return readFile(await telechargement.path(), 'utf8')
}

const donner = (page: Page, texte: string, nom = 'tchoutchou-2026-12-27.json') =>
  page.getByLabel('Fichier de copie').setInputFiles({ name: nom, mimeType: 'application/json', buffer: Buffer.from(texte, 'utf8') })

test('une copie enregistrée sur un appareil se reprend sur un autre : la caisse et les circuits gardés y sont', async ({ page, browser }) => {
  const texte = await copieDUnAppareilRempli(page)
  await expect(page.locator('.copie [role=status]')).toContainText('1 circuit gardé')
  expect(texte).toContain('"application": "tchoutchou"')

  const autre = await (await browser.newContext()).newPage()
  await autre.goto('/')
  await reglages(autre)
  await donner(autre, texte)
  const annonce = autre.getByRole('group', { name: 'Reprendre cette copie ?' })
  await expect(annonce).toContainText('1 circuit gardé')
  await expect(annonce).toContainText('Cet appareil est vide : rien ne sera perdu.')
  // Tant qu'on n'a pas dit oui, rien n'a changé.
  expect(await autre.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1') ?? '{}').state?.favoris?.length ?? 0)).toBe(0)
  await autre.getByRole('button', { name: 'Remplacer par la copie' }).click()
  await expect(autre.locator('.copie [role=status]')).toContainText('La copie est en place')

  await autre.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(autre.getByRole('button', { name: 'Ouvrir le circuit Le rond' })).toBeVisible()
  await autre.getByRole('button', { name: 'Mes rails' }).click()
  await expect(autre.getByRole('button', { name: 'Chercher des circuits' })).toBeVisible()
  // Et cela tient au rechargement.
  await autre.reload()
  await autre.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(autre.getByRole('button', { name: 'Ouvrir le circuit Le rond' })).toBeVisible()
})

test('reprendre une copie se rattrape : « Annuler ce remplacement » rend ce que l’appareil avait', async ({ page, browser }) => {
  const texte = await copieDUnAppareilRempli(page)
  const autre = await (await browser.newContext()).newPage()
  await autre.goto('/#circuit=LGGGGLGGGG&nom=L%E2%80%99ovale')
  // Reçu par lien : il est déjà rangé dans « Mes circuits ».
  await autre.getByRole('button', { name: 'Retour aux circuits' }).click()
  await reglages(autre)
  await donner(autre, texte)
  await expect(autre.getByRole('group', { name: 'Reprendre cette copie ?' })).toContainText('sur cet appareil : 1 circuit gardé, et vos mesures de rails.')
  await autre.getByRole('button', { name: 'Remplacer par la copie' }).click()
  await autre.getByRole('button', { name: 'Annuler ce remplacement' }).click()
  await expect(autre.locator('.copie [role=status]')).toContainText('C’est annulé')
  await autre.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(autre.getByRole('button', { name: 'Ouvrir le circuit L’ovale' })).toBeVisible()
  await expect(autre.getByRole('button', { name: 'Ouvrir le circuit Le rond' })).toHaveCount(0)
})

test('un fichier qui n’est pas une copie est refusé en clair, et rien ne change', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  const avant = await page.evaluate(() => localStorage.getItem('tchoutchou-v1'))
  await reglages(page)
  for (const [texte, dit] of [
    ['bonjour', 'Ce fichier ne se lit pas'],
    ['', 'Ce fichier est vide'],
    ['{"photos":[1,2,3]}', 'Ce fichier n’est pas une copie de TchouTchou'],
    ['{"application":"tchoutchou","format":7,"donnees":{}}', 'version plus récente'],
  ] as const) {
    await donner(page, texte, 'vacances.json')
    await expect(page.locator('.copie .avis.alerte')).toContainText(dit)
    await expect(page.locator('.copie .avis.alerte')).toContainText('Rien n’a été changé.')
    await expect(page.getByRole('button', { name: 'Remplacer par la copie' })).toHaveCount(0)
  }
  expect(await page.evaluate(() => localStorage.getItem('tchoutchou-v1'))).toBe(avant)
})

test('sur téléphone, les deux boutons de la copie sont des cibles de doigt et tiennent dans la largeur', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/')
  await reglages(page)
  for (const nom of ['Enregistrer une copie', 'Reprendre une copie']) {
    const c = (await page.getByRole('button', { name: nom }).boundingBox())!
    expect(c.height).toBeGreaterThanOrEqual(48)
    expect(c.x + c.width).toBeLessThanOrEqual(360)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})

const COPIE = (plus: Record<string, unknown> = {}) =>
  JSON.stringify({ application: 'tchoutchou', format: 1, date: '2026-12-26T10:00:00Z', donnees: { inventaire: { 'courbe-grande': 8 }, favoris: [], ...plus } })

test('l’annulation reste proposée quand on va voir le résultat, et s’efface dès qu’on change la caisse', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await reglages(page)
  await donner(page, COPIE())
  await page.getByRole('button', { name: 'Remplacer par la copie' }).click()
  // On va vérifier dans « Mes rails », puis on revient : le remplacement se rattrape toujours.
  await page.getByRole('button', { name: 'Mes rails' }).click()
  await reglages(page)
  await expect(page.getByRole('button', { name: 'Annuler ce remplacement' })).toBeVisible()
  // Un coffret ajouté depuis : annuler effacerait cet ajout, on ne le propose plus.
  await page.getByRole('button', { name: 'Mes rails' }).click()
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await reglages(page)
  await expect(page.getByRole('button', { name: 'Annuler ce remplacement' })).toHaveCount(0)
  // Et enregistrer une copie ne le fait pas revenir.
  await page.getByRole('button', { name: 'Enregistrer une copie' }).click()
  await expect(page.locator('.copie [role=status]')).toContainText('part avec vos téléchargements')
  await expect(page.getByRole('button', { name: 'Annuler ce remplacement' })).toHaveCount(0)
})

test('les mesures de la copie se voient aussitôt dans « Mesurer mes rails », et les enregistrer ne remet pas les anciennes', async ({ page }) => {
  const cotes = { droiteLongue: 226, droiteCourte: 144, rayon: 182, angleGrande: 45, anglePetite: 22.5, rampe: 216, hauteurPont: 64, largeur: 40 }
  await page.goto('/')
  await reglages(page)
  const longue = page.getByLabel('Droite longue')
  await expect(longue).toHaveValue('20,5')
  // Une mesure tapée et pas enregistrée ne cache pas celles de la copie.
  await longue.fill('')
  await longue.pressSequentially('19,9')
  await donner(page, COPIE({ cotes }))
  await page.getByRole('button', { name: 'Remplacer par la copie' }).click()
  await expect(longue).toHaveValue('22,6')
  // L'annulation remet aussi les mesures d'avant dans les champs.
  await page.getByRole('button', { name: 'Annuler ce remplacement' }).click()
  await expect(longue).toHaveValue('20,5')
  await donner(page, COPIE({ cotes }))
  await page.getByRole('button', { name: 'Remplacer par la copie' }).click()
  await expect(longue).toHaveValue('22,6')
  await page.getByRole('button', { name: 'Enregistrer mes mesures' }).click()
  await expect(page.getByText('Mesures enregistrées')).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1') ?? '{}').state.cotes.droiteLongue)).toBe(226)
})

for (const [largeur, hauteur] of [[360, 640], [640, 360]] as const) {
  test(`${largeur} × ${hauteur} : « Remplacer par la copie » et « Ne rien changer » ne restent pas sous le menu`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.goto('/')
    await reglages(page)
    await page.getByRole('button', { name: 'Reprendre une copie' }).scrollIntoViewIfNeeded()
    await donner(page, COPIE())
    const menu = (await page.getByRole('navigation', { name: 'Menu principal' }).boundingBox())!
    for (const nom of ['Remplacer par la copie', 'Ne rien changer']) {
      const bouton = page.getByRole('button', { name: nom })
      await expect(bouton).toBeVisible()
      const c = (await bouton.boundingBox())!
      expect(c.y, nom).toBeGreaterThanOrEqual(0)
      expect(c.y + c.height, nom).toBeLessThanOrEqual(menu.y + 1)
    }
  })
}

test('au clavier, le focus suit : sur la question après le choix du fichier, sur le message après la réponse', async ({ page }) => {
  await page.goto('/')
  await reglages(page)
  const actif = () => page.evaluate(() => document.activeElement?.className || document.activeElement?.tagName)
  await donner(page, COPIE())
  await expect.poll(actif).toContain('question-copie')
  await page.getByRole('button', { name: 'Remplacer par la copie' }).click()
  await expect.poll(actif).toContain('retour-copie')
  await page.getByRole('button', { name: 'Annuler ce remplacement' }).click()
  await expect.poll(actif).toContain('retour-copie')
  // Le même fichier refusé deux fois : le message est bien redit, pas laissé tel quel.
  await donner(page, 'bonjour')
  const premier = await page.locator('.copie .avis.alerte').elementHandle()
  await donner(page, 'bonjour')
  await expect(page.locator('.copie .avis.alerte')).toContainText('Rien n’a été changé.')
  expect(await premier!.evaluate((e) => e.isConnected)).toBe(false)
})

test('la question dit tout ce qui sera remplacé, sans « contient rien »', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: { pilier: 3 }, brouillon: { elements: [{ piece: 'droite-longue' }, { piece: 'droite-longue' }], nom: '' } }, version: 0 })))
  await page.reload()
  await reglages(page)
  await donner(page, JSON.stringify({ application: 'tchoutchou', format: 1, donnees: {} }))
  const question = page.getByRole('group', { name: 'Reprendre cette copie ?' })
  await expect(question).toContainText('ne contient pas de caisse')
  await expect(question).toContainText('3 autres pièces et un circuit en cours dans l’atelier, et vos mesures de rails.')
  await expect(question).not.toContainText('rien.')
})

test('une copie qui n’a que des étoiles du jeu : aucun message ne dit « que des mesures » avant de parler des étoiles', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-jeu-v1', '{"n1":2}'))
  await page.goto('/')
  await reglages(page)
  const [telechargement] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Enregistrer une copie' }).click()])
  const retour = page.locator('.copie [role=status]')
  await expect(retour).toContainText('Il contient les étoiles du jeu et vos mesures de rails : la caisse est vide.')
  await expect(retour).not.toContainText('que vos mesures')

  await donner(page, await readFile(await telechargement.path(), 'utf8'))
  const question = page.getByRole('group', { name: 'Reprendre cette copie ?' })
  await expect(question).toContainText(/ne contient pas de caisse\s: seulement des mesures de rails et les étoiles du jeu\./)
  await expect(question).toContainText('Ces étoiles s’ajoutent à celles de l’appareil, sans rien en retirer')
})

test('un appareil qui n’a que des décors posés n’est pas « vide », et l’ajout d’une sauvegarde les compte', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('tchoutchou-v1')) localStorage.setItem('tchoutchou-v1', JSON.stringify({ version: 0, state: { cotesRevues: true, decors: { GGGGGGGG: [{ genre: 'arbre', variante: 0, x: 0, y: 200 }] } } }))
  })
  await page.goto('/')
  await reglages(page)
  await donner(page, JSON.stringify({ application: 'tchoutchou', format: 1, donnees: { inventaire: { 'courbe-grande': 8 } } }))
  await expect(page.getByRole('group', { name: 'Reprendre cette copie ?' })).toContainText('Elle remplacera tout ce qu’il y a sur cet appareil : 1 décor posé, et vos mesures de rails.')
  await page.getByRole('button', { name: 'Ne rien changer' }).click()
  // Une sauvegarde abîmée complète sans remplacer : elle dit ce qu'elle apporte, une seule fois.
  await donner(page, JSON.stringify({ state: { cotesRevues: true, decors: { LGGGGLGGGG: [{ genre: 'arbre', variante: 0, x: 0, y: 0 }, { genre: 'arbre', variante: 0, x: 400, y: 0 }] } }, version: 0 }))
  const question = page.getByRole('group', { name: 'Reprendre cette sauvegarde abîmée ?' })
  await expect(question).toContainText('2 décors posés')
  await expect(question).not.toContainText('des décors')
})
