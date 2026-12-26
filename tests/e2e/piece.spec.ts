import { expect, test, type Locator, type Page } from '@playwright/test'

async function remplir(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await expect(page.locator('.idee').nth(2)).toBeVisible()
}

/** Dessine une pièce en tapant ses mesures touche par touche. */
async function dessiner(page: Page, largeur: string, longueur: string) {
  await page.getByRole('button', { name: 'Dessiner ma pièce' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ma pièce' })).toBeVisible()
  await page.getByLabel('Largeur', { exact: true }).pressSequentially(largeur)
  await page.getByLabel('Longueur', { exact: true }).pressSequentially(longueur)
  await expect(page.getByRole('group', { name: `Plan de la pièce, ${largeur} × ${longueur} cm` })).toBeVisible()
}

/** Remplace le contenu d'un champ en tapant touche par touche. */
async function taper(page: Page, nom: string, texte: string) {
  const champ = page.getByLabel(nom, { exact: true })
  await champ.fill('')
  await champ.pressSequentially(texte)
  await expect(champ).toHaveValue(texte)
}

/** La voie peinte sur le petit plan reste entre les murs (mesuré quand elle n'est pas en biais). */
async function entreLesMurs(idee: Locator) {
  const plan = idee.locator('.plan-piece')
  await expect(plan).toHaveAttribute('data-rotation', /^\d+$/)
  const sol = (await plan.locator('rect').first().boundingBox())!
  const voie = (await plan.locator('[data-voie]').boundingBox())!
  expect(voie.width).toBeGreaterThan(10)
  if (Number(await plan.getAttribute('data-rotation')) % 90 !== 0) return
  expect(voie.x).toBeGreaterThanOrEqual(sol.x - 0.5)
  expect(voie.y).toBeGreaterThanOrEqual(sol.y - 0.5)
  expect(voie.x + voie.width).toBeLessThanOrEqual(sol.x + sol.width + 0.5)
  expect(voie.y + voie.height).toBeLessThanOrEqual(sol.y + sol.height + 0.5)
}

const idees = (page: Page) => page.locator('.idee .resume').evaluateAll((l) => l.map((e) => e.querySelector('h2')!.textContent + ' ' + e.querySelector('p')!.textContent))

test('Camille dessine son salon : les circuits proposés y tiennent, posés sur le plan', async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  await remplir(page)
  const avant = await idees(page)
  await dessiner(page, '120', '150')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.getByText('120 × 150 cm, sans meuble')).toBeVisible()
  await expect(page.locator('.idee').nth(2)).toBeVisible()
  expect(await idees(page)).not.toEqual(avant)
  for (const idee of await page.locator('.idee').all()) await entreLesMurs(idee)
  // Un circuit plus large que la pièce n'y tient que tourné : la carte et la fiche le disent.
  const tournee = page.locator('.idee', { hasText: 'Tourné d’un quart de tour pour tenir.' }).first()
  await expect(tournee).toBeVisible()
  const [l] = [...(await tournee.locator('.resume p').first().textContent())!.matchAll(/(\d+) cm/g)].map((m) => Number(m[1]))
  expect(l).toBeGreaterThan(120)
  await expect(tournee.locator('.plan-piece')).toHaveAttribute('data-rotation', /^(90|270)$/)
  await tournee.locator('.apercu').click()
  await expect(page.getByRole('heading', { name: 'Dans votre pièce' })).toBeVisible()
  await expect(page.getByText('Tourné d’un quart de tour pour tenir. Pièce de 120 × 150 cm.')).toBeVisible()
  await expect(page.locator('.pose .plan-piece [data-voie]')).toBeVisible()
  expect(erreurs).toEqual([])
})

test('un meuble au milieu : on l’explique, puis les circuits le contournent', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '120', '150')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee').nth(2)).toBeVisible()
  const sansMeuble = await idees(page)

  // Une table de toute la largeur, au milieu : il ne reste que deux bandes de 35 cm.
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await page.getByRole('button', { name: 'Ajouter : Table' }).click()
  await expect(page.locator('.plan-piece.editable .meuble')).toHaveCount(1)
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.getByRole('status')).toContainText('Aucun circuit ne passe entre les meubles. Retirez ou déplacez un meuble.')
  await expect(page.locator('.idee')).toHaveCount(0)

  // La table devient un pouf de 40 cm au centre : des circuits reviennent, différents.
  await page.getByRole('status').getByRole('button', { name: 'Modifier ma pièce' }).click()
  await page.getByRole('list', { name: 'Meubles posés' }).getByRole('button', { name: 'Table, 120 × 80' }).click()
  await taper(page, 'Largeur du meuble', '40')
  await taper(page, 'Longueur du meuble', '40')
  await taper(page, 'Distance au mur de gauche', '40')
  await taper(page, 'Distance au mur du haut', '55')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.getByText('120 × 150 cm, 1 meuble')).toBeVisible()
  await expect(page.locator('.idee').first()).toBeVisible()
  expect(await idees(page)).not.toEqual(sansMeuble)
  await expect(page.locator('.idee .plan-piece [data-meuble="table"]').first()).toBeVisible()

  // Sans meuble ni pièce, on retrouve les circuits sans limite.
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await page.getByRole('list', { name: 'Meubles posés' }).getByRole('button', { name: 'Table, 40 × 40' }).click()
  await page.getByRole('button', { name: 'Retirer ce meuble' }).click()
  await expect(page.locator('.plan-piece.editable .meuble')).toHaveCount(0)
  await page.getByRole('button', { name: 'Effacer la pièce' }).click()
  await expect(page.getByLabel('Largeur', { exact: true })).toHaveValue('')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.getByRole('button', { name: 'Dessiner ma pièce' })).toBeVisible()
})

test('une pièce trop petite : on dit de l’agrandir ou de l’effacer', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '35', '35')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.getByRole('status')).toContainText('elle est trop petite. Agrandissez-la, ou effacez-la')
  await page.getByRole('status').getByRole('button', { name: 'Effacer la pièce' }).click()
  await expect(page.locator('.idee').nth(2)).toBeVisible()
})

test('un meuble se fait glisser, se règle au clavier, et la pièce survit au rechargement', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '300', '300')
  await page.getByRole('button', { name: 'Ajouter : Autre' }).click()
  const meuble = page.locator('.plan-piece.editable .meuble')
  await expect(meuble).toHaveAttribute('data-x', '1250')
  await expect(meuble).toHaveAttribute('data-y', '1250')

  // Glissé à la souris : 60 px vers la droite, 40 px vers le bas.
  await meuble.scrollIntoViewIfNeeded()
  const cadre = (await meuble.locator('.contour').boundingBox())!
  const pxParMm = (await page.locator('.plan-piece.editable rect').first().boundingBox())!.width / 3000
  const depart = { x: cadre.x + cadre.width / 2, y: cadre.y + cadre.height / 2 }
  await page.mouse.move(depart.x, depart.y)
  await page.mouse.down()
  await page.mouse.move(depart.x + 30, depart.y + 20, { steps: 4 })
  await page.mouse.move(depart.x + 60, depart.y + 40, { steps: 4 })
  await page.mouse.up()
  const x = Number(await meuble.getAttribute('data-x'))
  const y = Number(await meuble.getAttribute('data-y'))
  expect(Math.abs(x - (1250 + 60 / pxParMm))).toBeLessThanOrEqual(10)
  expect(Math.abs(y - (1250 + 40 / pxParMm))).toBeLessThanOrEqual(10)
  const apres = (await meuble.locator('.contour').boundingBox())!
  expect(Math.abs(apres.x - cadre.x - 60)).toBeLessThanOrEqual(2)
  // Les champs suivent le geste.
  await expect(page.getByLabel('Distance au mur de gauche')).toHaveValue(String(x / 10))
  // Une fois le bouton relâché, la souris ne l'entraîne plus.
  await page.mouse.move(depart.x + 200, depart.y + 200)
  await expect(meuble).toHaveAttribute('data-x', String(x))

  // Sans glisser : les flèches du clavier, par pas de 5 cm, sans sortir de la pièce.
  await meuble.focus()
  await page.keyboard.press('ArrowRight')
  await expect(meuble).toHaveAttribute('data-x', String(x + 50))
  for (let i = 0; i < 80; i++) await page.keyboard.press('ArrowUp')
  await expect(meuble).toHaveAttribute('data-y', '0')

  // Une mesure en cours de frappe n'est pas refusée ; hors bornes, elle est signalée sans rien casser.
  const largeur = page.getByLabel('Largeur du meuble')
  await largeur.fill('')
  await largeur.pressSequentially('5')
  await expect(largeur).toHaveValue('5')
  await expect(largeur).toHaveAttribute('aria-invalid', 'true')
  await largeur.pressSequentially('0')
  await expect(largeur).toHaveValue('50')
  await largeur.pressSequentially('0')
  await expect(largeur).toHaveValue('500')
  await expect(largeur).toHaveAttribute('aria-invalid', 'true')
  await taper(page, 'Largeur du meuble', '120')
  await expect(page.getByRole('list', { name: 'Meubles posés' }).getByRole('button', { name: 'Autre, 120 × 50' })).toBeVisible()

  const gardeX = await meuble.getAttribute('data-x')
  await page.reload()
  await page.getByRole('button', { name: 'Idées' }).click()
  await expect(page.getByText('300 × 300 cm, 1 meuble')).toBeVisible()
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await expect(page.getByLabel('Largeur', { exact: true })).toHaveValue('300')
  await expect(page.locator('.plan-piece.editable .meuble')).toHaveAttribute('data-x', gardeX!)
  await expect(page.locator('.plan-piece.editable .meuble')).toHaveAttribute('data-y', '0')
})

test('l’ancienne « place libre au sol » est reprise comme une pièce sans meuble', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'tchoutchou-v1',
      JSON.stringify({ state: { inventaire: { 'courbe-grande': 16, 'droite-longue': 10, 'droite-courte': 10 }, espace: { largeur: 1200, profondeur: 1500 } }, version: 0 }),
    ),
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Idées' }).click()
  await expect(page.getByText('120 × 150 cm, sans meuble')).toBeVisible()
  await expect(page.locator('.idee .plan-piece [data-voie]').first()).toBeVisible()
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await expect(page.getByLabel('Largeur', { exact: true })).toHaveValue('120')
  await expect(page.getByLabel('Longueur', { exact: true })).toHaveValue('150')
})

test('au doigt : un petit meuble dans une grande pièce reste attrapable et se fait glisser', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone', 'Geste tactile : écran de téléphone seulement.')
  await remplir(page)
  await dessiner(page, '1000', '1000')
  await page.getByRole('button', { name: 'Ajouter : Autre' }).click()
  const meuble = page.locator('.plan-piece.editable .meuble')
  await meuble.scrollIntoViewIfNeeded()
  // 50 cm sur un plan de 10 m : le dessin fait moins de 20 px, la cible au moins 44.
  const dessin = (await meuble.locator('.contour').boundingBox())!
  const cible = (await meuble.boundingBox())!
  expect(dessin.width).toBeLessThan(25)
  expect(cible.width).toBeGreaterThanOrEqual(44)
  expect(cible.height).toBeGreaterThanOrEqual(44)

  const x0 = Number(await meuble.getAttribute('data-x'))
  const defilement = await page.evaluate(() => window.scrollY)
  const client = await page.context().newCDPSession(page)
  // On pose le doigt au bord de la cible, hors du dessin.
  const doigt = { x: Math.round(cible.x + 5), y: Math.round(cible.y + cible.height / 2) }
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [doigt] })
  for (const pas of [20, 40, 60]) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: doigt.x + pas, y: doigt.y + pas }] })
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  const pxParMm = (await page.locator('.plan-piece.editable rect').first().boundingBox())!.width / 10000
  await expect.poll(async () => Number(await meuble.getAttribute('data-x'))).toBeGreaterThan(x0 + 30 / pxParMm)
  expect(Math.abs(Number(await meuble.getAttribute('data-x')) - (x0 + 60 / pxParMm))).toBeLessThanOrEqual(20 / pxParMm)
  // Le geste déplace le meuble, pas la page.
  expect(await page.evaluate(() => window.scrollY)).toBe(defilement)
})
