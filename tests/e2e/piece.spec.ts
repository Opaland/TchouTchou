import { arriver, recharger, remplirCaisse } from './entree'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { degage, focusDerriereLaBarre } from './barre'
import { semerAChaqueChargement } from './memoire'

async function remplir(page: Page) {
  await arriver(page)
  await remplirCaisse(page)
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

/** La pièce telle qu'elle est gardée sur l'appareil. */
const gardee = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.piece)

/** Vrai si la voie peinte sur ce plan passe sur un meuble peint (coins, bords et centre de chaque meuble). */
const voieSurUnMeuble = (plan: Locator) =>
  plan.evaluate((svg) => {
    const voie = svg.querySelector<SVGPathElement>('[data-voie] path')!
    const versVoie = voie.getCTM()!.inverse()
    return [...svg.querySelectorAll<SVGRectElement>('[data-meuble] .contour')].some((meuble) => {
      const b = meuble.getBBox()
      const m = versVoie.multiply(meuble.getCTM()!)
      for (let i = 0; i <= 8; i++) {
        for (let j = 0; j <= 8; j++) {
          const surLeBord = i === 0 || i === 8 || j === 0 || j === 8
          if (!surLeBord && !(i === 4 && j === 4)) continue
          const p = new DOMPoint(b.x + (b.width * i) / 8, b.y + (b.height * j) / 8).matrixTransform(m)
          if (voie.isPointInStroke(p)) return true
        }
      }
      return false
    })
  })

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
  // La carte donne la place que prend le circuit une fois posé : jamais plus que la pièce.
  for (const texte of await page.locator('.idee .mesures-idee').allTextContents()) {
    const [, l, p] = texte.match(/(\d+)\s×\s(\d+)\scm une fois posé/)!.map(Number)
    expect(l, texte).toBeLessThanOrEqual(120)
    expect(p, texte).toBeLessThanOrEqual(150)
  }
  // Un circuit plus large que la pièce n'y tient que tourné : la carte et la fiche le disent.
  const tournee = page.locator('.idee', { hasText: 'Tourné d’un quart de tour pour tenir.' }).first()
  await expect(tournee).toBeVisible()
  const [, large, long] = (await tournee.locator('.mesures-idee').textContent())!.match(/(\d+)\s×\s(\d+)\scm/)!.map(Number)
  await expect(tournee.locator('.plan-piece')).toHaveAttribute('data-rotation', /^(90|270)$/)
  await tournee.locator('.apercu').click()
  // Sur la fiche, le circuit couché est plus large que la pièce ; posé, il prend ce que la carte annonçait.
  const [couche] = [...(await page.locator('.fiche .chapo').textContent())!.matchAll(/(\d+)\scm/g)].map((m) => Number(m[1]))
  expect(couche).toBeGreaterThan(120)
  await expect(page.getByRole('heading', { name: 'Dans ma pièce' })).toBeVisible()
  await expect(page.getByText(`Tourné d’un quart de tour pour tenir. Ainsi posé, il prend ${large} × ${long} cm. Pièce de 120 × 150 cm.`)).toBeVisible()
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
  await expect(page.getByRole('status').filter({ hasText: 'Aucun circuit ne passe entre les meubles. Il faut en retirer ou en déplacer un.' })).toBeVisible()
  await expect(page.locator('.idee')).toHaveCount(0)
  // Un autre tirage n'y changerait rien : on ne le propose pas, et « Modifier ma pièce » n'est là qu'une fois.
  await expect(page.getByRole('button', { name: 'D’autres idées' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Modifier ma pièce' })).toHaveCount(1)

  // La table devient un pouf de 40 cm au centre : des circuits reviennent, différents.
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await page.getByRole('list', { name: 'Meubles posés' }).getByRole('button', { name: 'Table, 120 × 80' }).click()
  await taper(page, 'Largeur du meuble', '40')
  await taper(page, 'Longueur du meuble', '40')
  await taper(page, 'Distance au mur de gauche', '40')
  await taper(page, 'Distance au mur du haut', '55')
  // Les quatre champs ont agi : le pouf est là où on l'a dit, à la taille dite.
  const pouf = page.locator('.plan-piece.editable .meuble')
  await expect(pouf).toHaveAttribute('data-x', '400')
  await expect(pouf).toHaveAttribute('data-y', '550')
  await expect(page.getByRole('list', { name: 'Meubles posés' }).getByRole('button', { name: 'Table, 40 × 40 cm' })).toBeVisible()
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.getByText('120 × 150 cm, 1 meuble')).toBeVisible()
  await expect(page.locator('.idee').first()).toBeVisible()
  expect(await idees(page)).not.toEqual(sansMeuble)
  await expect(page.locator('.idee .plan-piece [data-meuble="table"]').first()).toBeVisible()
  // Sur chaque carte, la voie dessinée ne passe pas sur le pouf dessiné.
  for (const idee of await page.locator('.idee').all()) {
    await entreLesMurs(idee)
    expect(await voieSurUnMeuble(idee.locator('.plan-piece'))).toBe(false)
  }

  // Sans meuble ni pièce, on retrouve les circuits sans limite.
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await page.getByRole('list', { name: 'Meubles posés' }).getByRole('button', { name: 'Table, 40 × 40' }).click()
  await page.getByRole('button', { name: 'Retirer ce meuble' }).click()
  await expect(page.locator('.plan-piece.editable .meuble')).toHaveCount(0)
  await page.getByRole('button', { name: 'Effacer la pièce' }).click()
  await expect(page.getByLabel('Largeur', { exact: true })).toHaveValue('')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.getByRole('button', { name: 'Dessiner ma pièce' })).toBeVisible()
  await expect(page.locator('.idee').nth(2)).toBeVisible()
  await expect(page.locator('.idee .plan-piece')).toHaveCount(0)
})

test('une pièce trop petite : on dit de l’agrandir ou de l’effacer', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '35', '35')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'elle est trop petite. Agrandissez-la, ou effacez-la' })).toBeVisible()
  await page.getByRole('button', { name: 'Effacer la pièce' }).click()
  await expect(page.locator('.idee').nth(2)).toBeVisible()
  // Effacée d'un seul appui, la pièce se rattrape d'un seul appui.
  await page.getByRole('button', { name: 'Remettre la pièce effacée' }).click()
  await expect(page.getByText('35 × 35 cm, sans meuble')).toBeVisible()
  expect(await gardee(page)).toMatchObject({ largeur: 350, profondeur: 350 })
})

test('un meuble se fait glisser, se règle au clavier, et la pièce survit au rechargement', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '300', '300')
  await page.getByRole('button', { name: 'Ajouter : Autre' }).click()
  const meuble = page.locator('.plan-piece.editable .meuble')
  await expect(meuble).toHaveAttribute('data-x', '1250')
  await expect(meuble).toHaveAttribute('data-y', '1250')
  // Le meuble ajouté est choisi d'office : ses mesures sont là sans avoir à le toucher.
  await expect(page.getByLabel('Largeur du meuble')).toBeVisible()
  await expect(meuble).toHaveAttribute('aria-pressed', 'true')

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
  // Une fois le bouton relâché, la souris ne l'entraîne plus, même en restant dessus.
  await page.mouse.move(depart.x + 65, depart.y + 45)
  await page.mouse.move(depart.x + 70, depart.y + 50)
  await expect(meuble).toHaveAttribute('data-x', String(x))
  // Pendant le glissé, la souris peut sortir du meuble d'un bond : il la suit.
  await page.mouse.move(depart.x + 60, depart.y + 40)
  await page.mouse.down()
  await page.mouse.move(depart.x - 90, depart.y + 40)
  await expect.poll(async () => Number(await meuble.getAttribute('data-x'))).toBeLessThan(x - 100 / pxParMm)
  await page.mouse.move(depart.x + 60, depart.y + 40)
  await page.mouse.up()
  await expect(meuble).toHaveAttribute('data-x', String(x))

  // Sans glisser : les flèches du clavier, par pas de 5 cm, sans sortir de la pièce.
  await meuble.focus()
  await page.keyboard.press('ArrowRight')
  await expect(meuble).toHaveAttribute('data-x', String(x + 50))
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(meuble).toHaveAttribute('data-x', String(x - 50))
  // Avec Maj, centimètre par centimètre.
  await page.keyboard.press('Shift+ArrowRight')
  await expect(meuble).toHaveAttribute('data-x', String(x - 40))
  // Les flèches déplacent le meuble, pas la page.
  const defilement = await page.evaluate(() => window.scrollY)
  await page.keyboard.press('ArrowDown')
  await expect(meuble).toHaveAttribute('data-y', String(y + 50))
  expect(await page.evaluate(() => window.scrollY)).toBe(defilement)
  for (let i = 0; i < 80; i++) await page.keyboard.press('ArrowUp')
  await expect(meuble).toHaveAttribute('data-y', '0')
  // Un lecteur d'écran entend où est le meuble.
  await expect(meuble).toHaveAttribute('aria-label', new RegExp(`à ${(x - 40) / 10} cm du mur de gauche et 0 cm du mur du haut`))

  // Une mesure en cours de frappe n'est pas refusée ; hors bornes, elle est signalée sans rien casser.
  const largeur = page.getByLabel('Largeur du meuble')
  await largeur.fill('')
  await largeur.pressSequentially('5')
  await expect(largeur).toHaveValue('5')
  await expect(largeur).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Largeur du meuble : entre 10 et 300 cm. En attendant, 50 cm.')).toBeVisible()
  await largeur.pressSequentially('0')
  await expect(largeur).toHaveValue('50')
  await largeur.pressSequentially('0')
  await expect(largeur).toHaveValue('500')
  await expect(largeur).toHaveAttribute('aria-invalid', 'true')
  await taper(page, 'Largeur du meuble', '120')
  await expect(page.getByRole('list', { name: 'Meubles posés' }).getByRole('button', { name: 'Autre, 120 × 50' })).toBeVisible()

  const gardeX = await meuble.getAttribute('data-x')
  await recharger(page)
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
  await arriver(page)
  await page.getByRole('button', { name: 'Idées' }).click()
  await expect(page.getByText('120 × 150 cm, sans meuble')).toBeVisible()
  await expect(page.locator('.idee .plan-piece [data-voie]').first()).toBeVisible()
  // La limite reprise agit : chaque circuit proposé tient entre ces murs.
  for (const idee of await page.locator('.idee').all()) await entreLesMurs(idee)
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

test('corriger la taille d’une pièce meublée, touche par touche, ne rabote pas les meubles', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '400', '300')
  await page.getByRole('button', { name: 'Ajouter : Canapé' }).click()
  const canape = page.locator('.plan-piece.editable .meuble')
  await taper(page, 'Distance au mur de gauche', '150')
  await expect(canape).toHaveAttribute('data-x', '1500')
  const liste = page.getByRole('list', { name: 'Meubles posés' })
  await expect(liste.getByRole('button', { name: 'Canapé, 200 × 90' })).toBeVisible()

  // « 400 » devient « 450 » : on efface un chiffre (40 cm, une vraie mesure), puis on tape le 5 et le 0.
  const largeur = page.getByLabel('Largeur', { exact: true })
  await largeur.press('End')
  await largeur.press('Backspace')
  await expect(largeur).toHaveValue('40')
  await largeur.press('Backspace')
  await largeur.pressSequentially('50')
  await expect(largeur).toHaveValue('450')
  await expect(page.getByRole('group', { name: 'Plan de la pièce, 450 × 300 cm' })).toBeVisible()
  await expect(liste.getByRole('button', { name: 'Canapé, 200 × 90 cm' })).toBeVisible()
  await expect(canape).toHaveAttribute('data-x', '1500')
  expect(await gardee(page)).toMatchObject({ largeur: 4500, meubles: [{ x: 1500, largeur: 2000, profondeur: 900 }] })

  // On sort du champ : 450 est la largeur. Puis un chiffre de trop : « 4500 » n'est pas une mesure,
  // la pièce reste comme elle était en entrant dans le champ, et l'écran le dit.
  await largeur.blur()
  await largeur.press('End')
  await largeur.pressSequentially('0')
  await expect(largeur).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Largeur : entre 30 et 2000 cm. En attendant, la pièce reste à 450 × 300 cm.')).toBeVisible()
  expect(await gardee(page)).toMatchObject({ largeur: 4500, meubles: [{ x: 1500, largeur: 2000 }] })

  // Ni « 1e2 » ni « 0x40 » ne sont des mesures.
  for (const texte of ['1e2', '0x40']) {
    await largeur.fill('')
    await largeur.pressSequentially(texte)
    await expect(largeur).toHaveAttribute('aria-invalid', 'true')
    expect(await gardee(page)).toMatchObject({ largeur: 4500 })
  }
  // Une virgule, si : 420,5 cm.
  await largeur.fill('')
  await largeur.pressSequentially('420,5')
  await expect.poll(async () => (await gardee(page)).largeur).toBe(4205)
  await expect(liste.getByRole('button', { name: 'Canapé, 200 × 90 cm' })).toBeVisible()
})

test('une mesure à moitié effacée sur une pièce neuve : la pièce, et les circuits, restent à la dernière mesure', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '200', '300')
  const largeur = page.getByLabel('Largeur', { exact: true })
  await largeur.blur()
  await largeur.press('End')
  await largeur.press('Backspace')
  await largeur.press('Backspace')
  await expect(largeur).toHaveValue('2')
  await expect(page.getByText('En attendant, la pièce reste à 200 × 300 cm.')).toBeVisible()
  expect(await gardee(page)).toMatchObject({ largeur: 2000, profondeur: 3000 })
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee .plan-piece').first()).toBeVisible()
  expect(await gardee(page)).toMatchObject({ largeur: 2000, profondeur: 3000 })
})

test('un champ de meuble ne retient pas le début d’un nombre trop grand', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '120', '150')
  await page.getByRole('button', { name: 'Ajouter : Autre' }).click()
  const meuble = page.locator('.plan-piece.editable .meuble')
  await taper(page, 'Distance au mur de gauche', '10')
  await expect(meuble).toHaveAttribute('data-x', '100')
  // 71 cm : le meuble de 50 cm ne tiendrait plus dans 120. Le « 7 » tapé d'abord n'est pas la mesure voulue.
  const champ = page.getByLabel('Distance au mur de gauche')
  await champ.blur()
  await champ.fill('')
  await champ.pressSequentially('71')
  await expect(champ).toHaveValue('71')
  await expect(champ).toHaveAttribute('aria-invalid', 'true')
  await expect(meuble).toHaveAttribute('data-x', '100')
  expect((await gardee(page)).meubles[0].x).toBe(100)
  await expect(page.getByText('Distance au mur de gauche : entre 0 et 70 cm. En attendant, 10 cm.')).toBeVisible()
})

test('tourner un meuble ne le rétrécit jamais ; retirer et effacer se rattrapent', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '300', '150')
  const liste = page.getByRole('list', { name: 'Meubles posés' })
  const suivi = page.locator('.suivi [role=status]')

  // Un canapé de 2 m ne tient pas debout dans 1,5 m : on le dit, rien ne change.
  await page.getByRole('button', { name: 'Ajouter : Canapé' }).click()
  await page.getByRole('button', { name: 'Tourner' }).click()
  await page.getByRole('button', { name: 'Tourner' }).click()
  await expect(liste.getByRole('button', { name: 'Canapé, 200 × 90' })).toBeVisible()
  expect((await gardee(page)).meubles[0]).toMatchObject({ largeur: 2000, profondeur: 900 })
  await expect(suivi).toContainText('Pas la place de tourner : Canapé, 200 × 90 cm.')

  // Une table, elle, tourne ; deux quarts de tour la rendent telle quelle, à sa place.
  await page.getByRole('button', { name: 'Ajouter : Table' }).click()
  const table = page.locator('.plan-piece.editable .meuble').nth(1)
  await taper(page, 'Distance au mur de gauche', '100')
  await taper(page, 'Distance au mur du haut', '20')
  await page.getByRole('button', { name: 'Tourner' }).click()
  await expect(liste.getByRole('button', { name: 'Table, 80 × 120 cm' })).toBeVisible()
  await expect(suivi).toHaveText('Tourné : Table, 80 × 120 cm.')
  await page.getByRole('button', { name: 'Tourner' }).click()
  await expect(liste.getByRole('button', { name: 'Table, 120 × 80 cm' })).toBeVisible()
  await expect(table).toHaveAttribute('data-x', '1000')
  await expect(table).toHaveAttribute('data-y', '200')

  // Retirer un meuble : le clavier arrive sur « Remettre le meuble », qui le remet où il était.
  await page.getByRole('button', { name: 'Retirer ce meuble' }).click()
  await expect(page.locator('.plan-piece.editable .meuble')).toHaveCount(1)
  await expect(suivi).toHaveText('Retiré : Table.')
  const remettre = page.getByRole('button', { name: 'Remettre le meuble' })
  await expect(remettre).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('.plan-piece.editable .meuble')).toHaveCount(2)
  await expect(table).toHaveAttribute('data-x', '1000')
  await expect(remettre).toHaveCount(0)

  // Effacer la pièce : tout revient d'un appui, meubles compris.
  await page.getByRole('button', { name: 'Effacer la pièce' }).click()
  expect(await gardee(page)).toBeNull()
  const remettrePiece = page.getByRole('button', { name: 'Remettre la pièce' })
  await expect(remettrePiece).toBeFocused()
  await remettrePiece.click()
  await expect(page.getByLabel('Largeur', { exact: true })).toHaveValue('300')
  await expect(page.locator('.plan-piece.editable .meuble')).toHaveCount(2)
  expect((await gardee(page)).meubles).toHaveLength(2)
})

test('douze meubles au plus, chacun avec son nom ; dans une petite pièce, on dit ce qui est réduit ou recouvert', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '120', '150')
  const suivi = page.locator('.suivi [role=status]')
  await page.getByRole('button', { name: 'Ajouter : Canapé' }).click()
  await expect(suivi).toHaveText('Ajouté : Canapé, 120 × 90 cm. Réduit pour tenir dans la pièce.')
  await page.getByRole('button', { name: 'Ajouter : Lit' }).click()
  await expect(suivi).toHaveText('Ajouté : Lit, 120 × 150 cm. Réduit pour tenir dans la pièce. Il recouvre un autre meuble : il faut le déplacer.')
  const ajouter = page.getByRole('button', { name: 'Ajouter : Autre' })
  // Des appuis posés : deux appuis trop rapprochés n'en font qu'un.
  for (let i = 0; i < 10; i++) {
    await page.waitForTimeout(500)
    await ajouter.click()
  }
  await expect(page.locator('.plan-piece.editable .meuble')).toHaveCount(12)
  // Dix « Autre » : chacun a son numéro, dans la liste comme sur le plan.
  const liste = page.getByRole('list', { name: 'Meubles posés' })
  await expect(liste.getByRole('button', { name: 'Autre 1, 50 × 50 cm' })).toBeVisible()
  await expect(liste.getByRole('button', { name: 'Autre 10, 50 × 50 cm' })).toBeVisible()
  await expect(page.locator('.plan-piece.editable .meuble').last()).toHaveAttribute('aria-label', /^Autre 10, /)
  // Le treizième ne s'ajoute pas, et on dit pourquoi.
  await expect(ajouter).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Ajouter : Table' })).toBeDisabled()
  await expect(page.getByText('12 meubles au plus : en retirer un fait de la place.')).toBeVisible()
  expect((await gardee(page)).meubles).toHaveLength(12)
})

test('« Voir les circuits » reste à l’écran, aussi longue que soit la page', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '300', '400')
  for (const genre of ['Canapé', 'Table', 'Lit']) await page.getByRole('button', { name: `Ajouter : ${genre}` }).click()
  const voir = page.getByRole('button', { name: 'Voir les circuits' })
  for (const y of [0, 400, 800]) {
    await page.evaluate((v) => window.scrollTo(0, v), y)
    await expect(voir).toBeInViewport({ ratio: 1 })
    // Entièrement au-dessus du menu, pas dessous.
    const bouton = (await voir.boundingBox())!
    const menu = (await page.locator('.train').boundingBox())!
    expect(bouton.y + bouton.height).toBeLessThanOrEqual(menu.y)
  }
})

test('un circuit gardé qui ne tient plus dans la pièce le dit sur sa fiche', async ({ page }) => {
  await remplir(page)
  // Le plus grand circuit ouvre le lot ; son nom change d'une caisse à l'autre.
  const grand = page.locator('.idee').first()
  const ouvrir = (await grand.locator('.apercu').getAttribute('aria-label'))!
  await grand.getByRole('button', { name: /^Garder/ }).click()
  await dessiner(page, '60', '60')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: ouvrir, exact: true }).click()
  await expect(page.getByText('Ce circuit ne tient pas dans la pièce de 60 × 60 cm.')).toBeVisible()
  await expect(page.locator('.pose .plan-piece [data-voie]')).toHaveCount(0)
})

test('une caisse sans courbes, avec une pièce : on renvoie aux rails, pas à la pièce', async ({ page }) => {
  await semerAChaqueChargement(page, { inventaire: { 'droite-longue': 4 }, piece: { largeur: 2000, profondeur: 2000, meubles: [] } })
  await arriver(page)
  await page.getByRole('button', { name: 'Idées' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Je n’ai pas trouvé de circuit avec ces rails.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Effacer la pièce' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Voir mes rails' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
})

test('à l’impression, le titre « Dans ma pièce » ne quitte pas son plan', async ({ page }, info) => {
  test.skip(info.project.name !== 'ordinateur', 'La mise en page imprimée ne dépend pas de l’écran.')
  await remplir(page)
  await dessiner(page, '300', '400')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await page.locator('.idee .apercu').first().click()
  await expect(page.getByRole('heading', { name: 'Dans ma pièce' })).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  // En mode impression, à la largeur d'une page A4 : le bloc entier est insécable et plus court qu'une page.
  await page.setViewportSize({ width: 794, height: 1123 })
  const bloc = page.locator('.pose')
  expect(await bloc.evaluate((e) => getComputedStyle(e).breakInside)).toBe('avoid')
  expect((await bloc.boundingBox())!.height).toBeLessThan(1123 - 150)
})

test('modifier la pièce pendant une recherche : la recherche s’arrête, et au retour tout tient dans la nouvelle pièce', async ({ page }) => {
  // La course se joue à coup sûr : tant que `__retenir` est vrai, la réponse d'une recherche attend qu'on la lâche,
  // comme sur un téléphone lent. Une recherche arrêtée se compte dans `__arretees`.
  await page.addInitScript(() => {
    const w = window as unknown as { __retenir: boolean; __retenues: Array<() => void>; __arretees: number }
    w.__retenir = false
    w.__retenues = []
    w.__arretees = 0
    const Vrai = window.Worker
    window.Worker = class extends Vrai {
      set onmessage(f: ((e: MessageEvent) => void) | null) {
        super.onmessage = f && ((e: MessageEvent) => (w.__retenir ? w.__retenues.push(() => f(e)) : f(e)))
      }
      terminate() {
        w.__arretees++
        super.terminate()
      }
    }
  })
  await remplir(page)
  await dessiner(page, '400', '400')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee').nth(2)).toBeVisible()

  // Une recherche est en cours pour la pièce de 4 m quand on rouvre « Ma pièce ».
  await page.evaluate(() => ((window as unknown as { __retenir: boolean }).__retenir = true))
  await page.getByRole('button', { name: 'D’autres idées' }).click()
  await expect(page.locator('.attente')).toBeVisible()
  await page.evaluate(() => ((window as unknown as { __arretees: number }).__arretees = 0))
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ma pièce' })).toBeVisible()
  // Elle s'arrête : ses circuits vaudraient pour la pièce d'avant.
  await expect.poll(() => page.workers().length).toBe(0)
  expect(await page.evaluate(() => (window as unknown as { __arretees: number }).__arretees)).toBe(1)

  // Tant qu'on dessine, aucune recherche ne part.
  let lancees = 0
  page.on('worker', () => lancees++)
  await taper(page, 'Largeur', '120')
  await taper(page, 'Longueur', '150')
  await expect(page.getByRole('group', { name: 'Plan de la pièce, 120 × 150 cm' })).toBeVisible()
  expect(lancees).toBe(0)

  // La réponse de l'ancienne recherche, si elle arrive maintenant, ne doit rien remplir : on la lâche.
  await page.waitForFunction(() => {
    const w = window as unknown as { __retenues: unknown[]; __arretees: number }
    return w.__retenues.length > 0 || w.__arretees > 0
  })
  await page.evaluate(() => {
    const w = window as unknown as { __retenir: boolean; __retenues: Array<() => void> }
    w.__retenir = false
    w.__retenues.splice(0).forEach((livrer) => livrer())
  })

  // Au retour, une recherche part pour la nouvelle pièce : chaque carte y est posée, entre ses murs.
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.getByText('120 × 150 cm, sans meuble')).toBeVisible()
  await expect(page.locator('.idee').nth(2)).toBeVisible()
  expect(lancees).toBe(1)
  for (const idee of await page.locator('.idee').all()) await entreLesMurs(idee)
  for (const texte of await page.locator('.idee .mesures-idee').allTextContents()) {
    expect(texte).toMatch(/une fois posé/)
    const [, l, p] = texte.match(/(\d+)\s×\s(\d+)\scm une fois posé/)!.map(Number)
    expect(l, texte).toBeLessThanOrEqual(120)
    expect(p, texte).toBeLessThanOrEqual(150)
  }
})

test('après un ajout, le meuble, le message et ses boutons sont à l’écran, ni sous la barre ni sous le menu', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '300', '400')
  const suivi = page.locator('.suivi [role=status]')
  // Le premier arrive au milieu, le deuxième dans le coin du haut, le troisième recouvre : trois endroits du plan.
  for (const genre of ['Table', 'Canapé', 'Lit']) {
    await page.getByRole('button', { name: `Ajouter : ${genre}` }).click()
    await expect(suivi).toContainText(`Ajouté : ${genre}`)
    const meuble = page.locator('.plan-piece.editable .meuble').last()
    // Le clavier est sur le meuble arrivé : les flèches le déplacent aussitôt.
    await expect(meuble).toBeFocused()
    await expect(meuble.locator('.contour')).toBeInViewport({ ratio: 0.99 })
    // Le plan entier tient à l'écran avec le message et les boutons : rien à faire défiler pour tourner un meuble.
    await expect(page.locator('.cadre-piece')).toBeInViewport({ ratio: 0.99 })
    for (const cible of [suivi, page.getByRole('button', { name: 'Tourner' }), page.getByRole('button', { name: 'Retirer ce meuble' })]) {
      await expect.poll(() => degage(cible), `${genre} : ${await cible.textContent()}`).toBe(true)
    }
  }
})

test('sur un écran bas (portable zoomé à 200 %), la barre du bas ne cache ni les champs ni le message d’ajout', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 400 })
  await remplir(page)
  await page.getByRole('button', { name: 'Dessiner ma pièce' }).click()
  const largeur = page.getByLabel('Largeur', { exact: true })
  await expect(page.getByRole('heading', { level: 1, name: 'Ma pièce' })).toBeFocused()
  expect(await degage(largeur)).toBe(true)
  await largeur.pressSequentially('300')
  await page.getByLabel('Longueur', { exact: true }).pressSequentially('400')
  await page.evaluate(() => window.scrollTo(0, 0))
  expect(await degage(largeur)).toBe(true)

  await page.getByRole('button', { name: 'Ajouter : Table' }).focus()
  await page.keyboard.press('Enter')
  const suivi = page.locator('.suivi [role=status]')
  await expect(suivi).toHaveText('Ajouté : Table, 120 × 80 cm.')
  await expect.poll(() => degage(suivi)).toBe(true)
  // Le focus n'est pas resté sur un bouton sorti de l'écran : il est sur le meuble, visible.
  const meuble = page.locator('.plan-piece.editable .meuble')
  await expect(meuble).toBeFocused()
  await expect(meuble.locator('.contour')).toBeInViewport({ ratio: 0.99 })
  // Ses boutons sont à côté du plan, au-dessus du menu.
  for (const nom of ['Tourner', 'Retirer ce meuble']) await expect.poll(() => degage(page.getByRole('button', { name: nom })), nom).toBe(true)
  // « Voir les circuits » n'est plus collé, mais reste au bout de la page.
  const voir = page.getByRole('button', { name: 'Voir les circuits' })
  await voir.scrollIntoViewIfNeeded()
  await expect.poll(() => degage(voir)).toBe(true)

  // Effacer puis « Remettre la pièce », au clavier : le titre qui reçoit le focus est à l'écran.
  await page.getByRole('button', { name: 'Effacer la pièce' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Remettre la pièce' })).toBeFocused()
  await page.keyboard.press('Enter')
  const titre = page.getByRole('heading', { level: 1, name: 'Ma pièce' })
  await expect(titre).toBeFocused()
  await expect(titre).toBeInViewport({ ratio: 0.99 })
})

test('sur un très petit téléphone, le meuble ajouté et le message restent à l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await remplir(page)
  await dessiner(page, '300', '400')
  const suivi = page.locator('.suivi [role=status]')
  // Tout ne tient pas sur cet écran : c'est le meuble arrivé qu'on montre, au milieu comme dans le coin du haut.
  for (const genre of ['Table', 'Canapé']) {
    await page.getByRole('button', { name: `Ajouter : ${genre}` }).click()
    await expect(suivi).toContainText(`Ajouté : ${genre}`)
    await expect(page.locator('.plan-piece.editable .meuble').last().locator('.contour')).toBeInViewport({ ratio: 0.99 })
    await expect.poll(() => degage(suivi), genre).toBe(true)
  }
})

test('au clavier : le focus suit chaque geste et reste à l’écran, les flèches disent où va le meuble', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '300', '400')
  const suivi = page.locator('.suivi [role=status]')
  const meubles = page.locator('.plan-piece.editable .meuble')
  const liste = page.getByRole('list', { name: 'Meubles posés' })
  for (const genre of ['Table', 'Canapé', 'Lit']) {
    await page.getByRole('button', { name: `Ajouter : ${genre}` }).focus()
    await page.keyboard.press('Enter')
    await expect(meubles.last()).toBeFocused()
  }
  await expect(meubles).toHaveCount(3)

  // Les flèches déplacent le meuble arrivé, et l'annonce dit où il est ; contre le mur, elle le dit aussi.
  const lit = meubles.last()
  const x = Number(await lit.getAttribute('data-x'))
  const y = Number(await lit.getAttribute('data-y'))
  await page.keyboard.press('Shift+ArrowRight')
  await expect(lit).toHaveAttribute('data-x', String(x + 10))
  await expect(suivi).toContainText(`Déplacé : Lit, à ${(x + 10) / 10} cm du mur de gauche et ${y / 10} cm du mur du haut.`)
  await taper(page, 'Distance au mur de gauche', '0')
  await lit.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(suivi).toHaveText('Lit est contre le mur : il ne va pas plus loin.')

  // Deux retraits d'affilée : le focus arrive chaque fois sur « Remettre le meuble », visible.
  const remettre = page.getByRole('button', { name: 'Remettre le meuble' })
  for (const genre of ['Lit', 'Canapé']) {
    await liste.getByRole('button', { name: new RegExp(`^${genre}`) }).focus()
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: 'Retirer ce meuble' }).focus()
    await page.keyboard.press('Enter')
    await expect(suivi).toHaveText(`Retiré : ${genre}.`)
    await expect(remettre).toBeFocused()
    await expect.poll(() => degage(remettre), genre).toBe(true)
    expect((await remettre.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  }
  await expect(meubles).toHaveCount(1)

  // « Remettre le meuble » : le meuble remis est choisi, le focus est sur lui, à l'écran.
  await page.keyboard.press('Enter')
  await expect(meubles).toHaveCount(2)
  await expect(suivi).toHaveText('Le meuble est remis. Encore un meuble retiré à remettre.')
  const canape = meubles.last()
  await expect(canape).toHaveAttribute('aria-label', /^Canapé, /)
  await expect(canape).toHaveAttribute('aria-pressed', 'true')
  await expect(canape).toBeFocused()
  await expect(canape.locator('.contour')).toBeInViewport({ ratio: 0.99 })
  await expect.poll(() => degage(page.getByRole('button', { name: 'Tourner' }))).toBe(true)

  // Les boutons de la liste et l'action principale ont la hauteur d'un bouton d'enfant.
  for (const bouton of [liste.getByRole('button').first(), page.getByRole('button', { name: 'Voir les circuits' })]) {
    expect((await bouton.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  }

  // Effacer puis « Remettre la pièce » : le titre reçoit le focus, et il est à l'écran.
  await page.getByRole('button', { name: 'Effacer la pièce' }).focus()
  await page.keyboard.press('Enter')
  const remettrePiece = page.getByRole('button', { name: 'Remettre la pièce' })
  await expect(remettrePiece).toBeFocused()
  expect((await remettrePiece.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  await page.keyboard.press('Enter')
  await expect(meubles).toHaveCount(2)
  const titre = page.getByRole('heading', { level: 1, name: 'Ma pièce' })
  await expect(titre).toBeFocused()
  await expect(titre).toBeInViewport({ ratio: 0.99 })

  // Retour aux idées depuis le bas de la page, sans avoir rien changé (les cartes sont déjà là, la page est longue) :
  // on arrive en haut, titre à l'écran.
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee').nth(2)).toBeVisible()
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await page.getByRole('button', { name: 'Effacer la pièce' }).scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100)
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  const idees = page.getByRole('heading', { level: 1, name: 'Idées de circuits' })
  await expect(idees).toBeFocused()
  await expect(idees).toBeInViewport({ ratio: 0.99 })
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  expect((await page.getByRole('button', { name: 'Modifier ma pièce' }).boundingBox())!.height).toBeGreaterThanOrEqual(60)

  // Sans pièce : « Dessiner ma pièce » et « Remettre la pièce effacée » ont la même hauteur.
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await page.getByRole('button', { name: 'Effacer la pièce' }).click()
  await page.getByRole('button', { name: 'Retour aux idées' }).click()
  for (const nom of ['Dessiner ma pièce', 'Remettre la pièce effacée']) {
    expect((await page.getByRole('button', { name: nom }).boundingBox())!.height, nom).toBeGreaterThanOrEqual(60)
  }
})

test('la barre « Voir les circuits » a un fond plein : la page qui défile dessous ne se lit pas à travers', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '300', '400')
  for (const genre of ['Canapé', 'Table', 'Lit']) await page.getByRole('button', { name: `Ajouter : ${genre}` }).click()
  const barre = page.locator('.barre-bas')
  await expect(barre).toHaveCSS('position', 'sticky')
  // Un fond plein : la couleur de la page, sans transparence.
  const page_ = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
  await expect(barre).toHaveCSS('background-color', page_)
  expect(page_).toMatch(/^rgb\(/)
  // Le titre « Ajouter un meuble », amené sous la barre, est caché par elle et non mêlé au bouton.
  const titre = page.getByRole('heading', { name: 'Ajouter un meuble' })
  const voir = page.getByRole('button', { name: 'Voir les circuits' })
  await page.evaluate(
    ([t, b]) => window.scrollBy(0, t!.getBoundingClientRect().top - b!.getBoundingClientRect().top - 4),
    [await titre.elementHandle(), await voir.elementHandle()],
  )
  await expect.poll(async () => Math.abs((await titre.boundingBox())!.y - (await voir.boundingBox())!.y)).toBeLessThan(12)
  expect(await degage(titre)).toBe(false)
  expect(await degage(voir)).toBe(true)
  // La barre va d'un bord à l'autre de la page, jusqu'au menu : rien ne dépasse à côté d'elle.
  const b = (await barre.boundingBox())!
  const menu = (await page.locator('.train').boundingBox())!
  expect(Math.abs(b.y + b.height - menu.y)).toBeLessThanOrEqual(1)
})

test('le menu grandit (texte agrandi) : un bouton qui reçoit le focus au clavier reste au-dessus de la barre et du menu', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '300', '400')
  for (const genre of ['Canapé', 'Table', 'Lit']) await page.getByRole('button', { name: `Ajouter : ${genre}` }).click()
  // Un menu deux fois plus haut, comme avec un très gros texte : « --menu » le suit.
  const avant = (await page.locator('.train').boundingBox())!.height
  await page.addStyleTag({ content: '.train { min-height: 12rem; }' })
  await expect.poll(async () => (await page.locator('.train').boundingBox())!.height).toBeGreaterThan(avant + 60)
  await expect
    .poll(() => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--menu'))))
    .toBeGreaterThan(avant + 60)
  await page.evaluate(() => window.scrollTo(0, 0))
  // Le navigateur amène à l'écran ce qui reçoit le focus : il doit s'arrêter au-dessus de la barre collée.
  for (const nom of ['Ajouter : Autre', 'Effacer la pièce']) {
    const cible = page.getByRole('button', { name: nom })
    await cible.evaluate((el: HTMLElement) => el.focus())
    await expect(cible).toBeFocused()
    await expect.poll(() => degage(cible), nom).toBe(true)
    await page.evaluate(() => window.scrollTo(0, 0))
  }
})

test('un bouton glissé derrière la barre « Voir les circuits » en ressort quand il reçoit le focus au clavier, menu normal ou agrandi', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '300', '400')
  for (const genre of ['Canapé', 'Table', 'Lit']) await page.getByRole('button', { name: `Ajouter : ${genre}` }).click()
  const barre = page.locator('.barre-bas')
  await expect(barre).toHaveCSS('position', 'sticky')
  const essayer = async (etat: string) => {
    for (const nom of ['Ajouter : Lit', 'Ajouter : Autre']) {
      const cible = page.getByRole('button', { name: nom })
      await focusDerriereLaBarre(page, cible, barre)
      await expect.poll(() => degage(cible), `${etat}, ${nom}`).toBe(true)
    }
  }
  // Menu normal : la place réservée compte la barre, dont la hauteur est mesurée.
  await essayer('menu normal')
  const hauteur = (await barre.boundingBox())!.height
  await expect
    .poll(() => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--barre'))))
    .toBeCloseTo(hauteur, 0)
  // Menu deux fois plus haut, comme avec un très gros texte : la place suit « --menu », sans hauteur écrite en dur.
  const avant = (await page.locator('.train').boundingBox())!.height
  await page.addStyleTag({ content: '.train { min-height: 12rem; }' })
  await expect
    .poll(() => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--menu'))))
    .toBeGreaterThan(avant + 60)
  await essayer('menu agrandi')
})

test('retirer deux meubles d’affilée : « Remettre le meuble » les rend l’un après l’autre', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '300', '400')
  for (const genre of ['Canapé', 'Table', 'Lit']) await page.getByRole('button', { name: `Ajouter : ${genre}` }).click()
  const meubles = page.locator('.plan-piece.editable .meuble')
  const liste = page.getByRole('list', { name: 'Meubles posés' })
  const suivi = page.locator('.suivi [role=status]')
  await expect(meubles).toHaveCount(3)
  await page.getByRole('button', { name: 'Retirer ce meuble' }).click()
  await expect(suivi).toHaveText('Retiré : Lit.')
  await liste.getByRole('button', { name: /^Table/ }).click()
  await page.getByRole('button', { name: 'Retirer ce meuble' }).click()
  await expect(suivi).toHaveText('Retiré : Table.')
  await expect(meubles).toHaveCount(1)

  // Le dernier retiré revient d'abord ; le bouton reste tant qu'il y a un retrait à rattraper.
  const remettre = page.getByRole('button', { name: 'Remettre le meuble' })
  await remettre.click()
  await expect(meubles).toHaveCount(2)
  await expect(suivi).toHaveText('Le meuble est remis. Encore un meuble retiré à remettre.')
  await expect(liste.getByRole('button', { name: /^Table/ })).toBeVisible()
  // Le bouton qui rattrape le retrait suivant et ceux du meuble remis tiennent ensemble au-dessus de la barre.
  for (const cible of [remettre, page.getByRole('button', { name: 'Tourner' }), page.getByRole('button', { name: 'Retirer ce meuble' })]) {
    await expect.poll(() => degage(cible)).toBe(true)
  }
  await remettre.click()
  await expect(meubles).toHaveCount(3)
  await expect(suivi).toHaveText('Le meuble est remis.')
  await expect(remettre).toHaveCount(0)
  expect((await gardee(page)).meubles.map((m: { genre: string }) => m.genre)).toEqual(['canape', 'table', 'lit'])

  // Un autre geste sur les meubles, et les retraits ne se rattrapent plus : on ne défait pas ce geste-là.
  await page.getByRole('button', { name: 'Retirer ce meuble' }).click()
  await expect(remettre).toBeVisible()
  await page.getByRole('button', { name: 'Ajouter : Autre' }).click()
  await expect(remettre).toHaveCount(0)
})

test('la pièce effacée se rattrape encore après un rechargement', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '300', '400')
  await page.getByRole('button', { name: 'Ajouter : Table' }).click()
  await page.getByRole('button', { name: 'Effacer la pièce' }).click()
  await expect(page.getByRole('button', { name: 'Remettre la pièce' })).toBeVisible()
  await recharger(page)
  await page.getByRole('button', { name: 'Idées' }).click()
  await page.getByRole('button', { name: 'Remettre la pièce effacée' }).click()
  await expect(page.getByText('300 × 400 cm')).toBeVisible()
  expect(await gardee(page)).toMatchObject({ largeur: 3000, profondeur: 4000, meubles: [{ genre: 'table' }] })
})

test('en 320 px de large, ni les idées ni « Ma pièce » ne dépassent de l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await remplir(page)
  const deborde = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  const dansLEcran = async (cible: Locator) => {
    const b = (await cible.boundingBox())!
    expect(b.x).toBeGreaterThanOrEqual(0)
    expect(b.x + b.width).toBeLessThanOrEqual(320)
  }
  // Sans pièce, puis avec : le bloc « Ma pièce » et chaque carte tiennent entre les deux bords.
  expect(await deborde()).toBe(0)
  for (const bloc of await page.locator('.entre-idees').all()) await dansLEcran(bloc)
  for (const outil of await page.locator('.entre-idees button').all()) await dansLEcran(outil)
  await dessiner(page, '300', '400')
  expect(await deborde()).toBe(0)
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee').nth(2)).toBeVisible()
  expect(await deborde()).toBe(0)
  await dansLEcran(page.locator('.bloc-piece'))
  for (const idee of await page.locator('.idee').all()) await dansLEcran(idee)
})

test('le chapô de « Ma pièce » ne laisse pas son deux-points passer seul à la ligne', async ({ page }) => {
  await remplir(page)
  await page.getByRole('button', { name: 'Dessiner ma pièce' }).click()
  // Une espace insécable devant le deux-points, comme partout ailleurs sur l'écran.
  expect(await page.locator('.ma-piece .chapo').textContent()).toBe('La taille de la pièce, puis les meubles\u00a0: les circuits tiendront entre eux.')
})

test('un glissé interrompu par le système s’arrête là ; le meuble qui reçoit le focus devient le meuble choisi', async ({ page }) => {
  await remplir(page)
  await dessiner(page, '300', '400')
  await page.getByRole('button', { name: 'Ajouter : Table' }).click()
  await page.getByRole('button', { name: 'Ajouter : Canapé' }).click()
  const table = page.locator('.plan-piece.editable .meuble').first()
  const canape = page.locator('.plan-piece.editable .meuble').nth(1)
  await expect(canape).toHaveAttribute('aria-pressed', 'true')

  // Au clavier : le focus sur un meuble le choisit, ses boutons le suivent.
  await table.focus()
  await expect(table).toHaveAttribute('aria-pressed', 'true')
  await expect(canape).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByRole('group', { name: 'Meuble choisi : Table, 120 × 80 cm' })).toBeVisible()

  // Un glissé coupé (appel entrant, geste du système) : le meuble reste où il était arrivé, et ne suit plus le pointeur.
  const b = (await table.locator('.contour').boundingBox())!
  const x = b.x + b.width / 2
  const y = b.y + b.height / 2
  const x0 = Number(await table.getAttribute('data-x'))
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 30, y, { steps: 3 })
  await expect.poll(async () => Number(await table.getAttribute('data-x'))).toBeLessThan(x0)
  const arrive = (await table.getAttribute('data-x'))!
  await table.dispatchEvent('pointercancel')
  await page.mouse.move(x + 40, y + 40, { steps: 3 })
  await page.mouse.up()
  await expect(table).toHaveAttribute('data-x', arrive)
  expect((await gardee(page)).meubles[0].x).toBe(Number(arrive))
})

test('sur une tablette (820 px de large), le plan et les boutons du meuble sont côte à côte, sans rien sous la barre', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 })
  await remplir(page)
  await dessiner(page, '300', '400')
  await page.getByRole('button', { name: 'Ajouter : Table' }).click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  const plan = (await page.locator('.cadre-piece').boundingBox())!
  const tourner = page.getByRole('button', { name: 'Tourner' })
  expect((await tourner.boundingBox())!.x).toBeGreaterThanOrEqual(plan.x + plan.width)
  for (const cible of [tourner, page.getByRole('button', { name: 'Retirer ce meuble' }), page.getByRole('button', { name: 'Voir les circuits' })]) {
    await expect.poll(() => degage(cible)).toBe(true)
  }
})
