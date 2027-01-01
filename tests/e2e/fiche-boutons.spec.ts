import { expect, test, type Page } from '@playwright/test'
import { arriver, remplirCaisse, passerLePlateau } from './entree'
import { semerAuPremierChargement } from './memoire'

/** Les boutons de la fiche se voient dès l'ouverture, et le premier circuit se retrouve après le deuxième (lot 241). */

const HUIT = '/#circuit=CCDDCDDCDDMCCNGGCGGCGGLL&nom=Le%20huit'
const nom = (page: Page, n: string) => page.getByRole('button', { name: n })
const grossir = (page: Page) => page.addStyleTag({ content: 'html { font-size: 200% !important }' })

// Téléphones debout et couché, page raccourcie par les barres du navigateur, tablette, ordinateurs (issues 450, 718 et 719).
for (const [largeur, hauteur] of [[390, 844], [390, 664], [360, 640], [320, 568], [740, 360], [820, 1180], [1024, 768], [1280, 720], [1366, 650]] as const) {
  test(`« Monter » et « Piloter » se voient sans défiler, dans les trois vues, à ${largeur} × ${hauteur}`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.goto(HUIT)
    for (const vue of ['Plan', 'En relief', 'Dans la locomotive']) {
      await page.getByRole('group', { name: 'Façon de voir le circuit' }).getByRole('button', { name: vue }).click()
      if (vue !== 'Plan') await expect(page.locator('.scene canvas')).toBeVisible()
      await page.evaluate(() => window.scrollTo(0, 0))
      for (const n of ['Monter ce circuit', 'Piloter dans le jeu']) await expect(nom(page, n), `${n}, vue ${vue}`).toBeInViewport({ ratio: 1 })
    }
    // Rien ne se recouvre : les deux boutons, puis le choix de la vue, puis l'image.
    const bas = (s: string) => page.locator(s).first().evaluate((e) => e.getBoundingClientRect().bottom)
    const haut = (s: string) => page.locator(s).first().evaluate((e) => e.getBoundingClientRect().top)
    expect(await bas('.lancer')).toBeLessThanOrEqual(await haut('.fiche .tapis'))
    expect(await bas('.modes')).toBeLessThanOrEqual(await haut('.fiche .tapis'))
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
  })
}

for (const [largeur, hauteur] of [[390, 844], [320, 568], [740, 360], [1280, 720]] as const) {
  test(`texte à 200 % : « Monter ce circuit » se voit sans défiler à ${largeur} × ${hauteur}`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.goto(HUIT)
    await grossir(page)
    await page.evaluate(() => window.scrollTo(0, 0))
    // Couché, au plus gros texte, son liseré du bas peut dépasser : le bouton se lit et se touche.
    await expect(nom(page, 'Monter ce circuit')).toBeInViewport({ ratio: hauteur < 400 ? 0.9 : 1 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
  })
}

test('après le deuxième circuit, on revient au premier, jamais gardé, avec le deuxième toujours là (issue 602)', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await nom(page, 'Chercher des circuits').click()
  await nom(page, 'Ouvrir le circuit Le petit tour').click()
  await expect(nom(page, 'Garder ce circuit')).toHaveAttribute('aria-pressed', 'false')
  await nom(page, 'Un deuxième circuit avec le reste').click()
  const ouvrir = nom(page, 'Ouvrir le deuxième circuit')
  const second = await page.locator('.second h3').innerText()
  const titre = page.locator('.fiche h1')

  for (const geste of ['bouton', 'téléphone']) {
    await ouvrir.click()
    await expect(titre).toHaveText(second)
    await expect(titre).toBeInViewport()
    if (geste === 'bouton') await nom(page, 'Retour au premier circuit').click()
    else await page.goBack()
    await expect(titre).toHaveText('Le petit tour')
    // Le deuxième n'est pas à chercher de nouveau : on revient sur le bouton qui y menait.
    await expect(page.locator('.second h3')).toHaveText(second)
    await expect(ouvrir).toBeFocused()
    await expect(ouvrir).toBeInViewport({ ratio: 1 })
  }

  // Du premier, on retrouve la liste, sur sa carte.
  await nom(page, 'Retour aux circuits').click()
  await expect(nom(page, 'Ouvrir le circuit Le petit tour')).toBeInViewport()
  // Ouvert depuis une liste, un circuit y ramène : le « premier » est oublié.
  await nom(page, 'Ouvrir le circuit Le petit tour').click()
  await expect(nom(page, 'Retour aux circuits')).toBeVisible()
  await expect(ouvrir).toHaveCount(0)
})

test('après le deuxième circuit, le premier garde ses rails échangés, même si l’on a commencé à monter l’autre (issue 602)', async ({ page }) => {
  await arriver(page)
  // Sans les grandes courbes, échangées, il reste de quoi faire un rond de petites.
  await remplirCaisse(page, 1, { 'courbe-petite': 26 })
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await nom(page, 'Je ne l’ai pas : Grande courbe').click()
  await nom(page, 'J’échange').click()
  await expect(page.locator('.echange-fait')).toBeVisible()
  const rails = await page.locator('.fiche .chapo').innerText()
  await nom(page, 'Un deuxième circuit avec le reste').click()
  await nom(page, 'Ouvrir le deuxième circuit').click()
  await nom(page, 'Monter ce circuit').click()
  await passerLePlateau(page)
  await nom(page, 'Pièce posée').click()
  await nom(page, 'Quitter le montage').click()
  await nom(page, 'Retour au premier circuit').click()
  await expect(page.locator('.fiche h1')).toHaveText('Rond')
  await expect(page.locator('.echange-fait')).toBeVisible()
  expect(await page.locator('.fiche .chapo').innerText()).toBe(rails)
  await expect(nom(page, 'Ouvrir le deuxième circuit')).toBeFocused()
})

test.describe('« Envoyer ce circuit sur un autre appareil » (issue 362)', () => {
  for (const [largeur, hauteur] of [[390, 844], [320, 568], [740, 360]] as const) {
    test(`a l’air d’un bouton, et le code vient à l’écran, à ${largeur} × ${hauteur}`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: hauteur })
      await page.goto(HUIT)
      const bouton = page.locator('.partage summary')
      const { bord, haut } = await bouton.evaluate((e) => ({ bord: parseFloat(getComputedStyle(e).borderTopWidth), haut: e.getBoundingClientRect().height }))
      expect(bord).toBeGreaterThanOrEqual(2)
      expect(haut).toBeGreaterThanOrEqual(44)
      // Au clavier : le code vient à l'écran, le focus reste sur le bouton.
      await bouton.focus()
      await page.keyboard.press('Enter')
      await expect(page.locator('.partage .qr')).toBeInViewport({ ratio: 1 })
      await expect(bouton).toBeFocused()
      await expect(page.locator('.partage')).toHaveAttribute('open')
    })
  }
})

test('venu de la collection, le deuxième circuit monté ramène au premier, sans promettre d’étoile', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: { 'courbe-grande': 24, 'droite-longue': 6 } })
  await page.goto('/')
  await nom(page, 'Mes circuits').click()
  await nom(page, 'Ma collection').click()
  await page.getByRole('button', { name: /^Circuit n°\s2,/ }).click()
  const titre = page.locator('.fiche h1')
  const premier = await titre.innerText()
  await nom(page, 'Un deuxième circuit avec le reste').click()
  await nom(page, 'Ouvrir le deuxième circuit').click()
  await nom(page, 'Monter ce circuit').click()
  await passerLePlateau(page)
  const posee = nom(page, 'Pièce posée')
  while (await posee.isVisible()) {
    await posee.click()
    await page.waitForTimeout(450)
  }
  await page.waitForTimeout(650)
  await nom(page, 'On l’a monté !').click()
  await page.waitForTimeout(800)
  await expect(nom(page, 'Voir mon étoile')).toHaveCount(0)
  await nom(page, 'Retour au circuit').click()
  await nom(page, 'Retour au premier circuit').click()
  await expect(titre).toHaveText(premier)
})

test('au clavier, le deuxième circuit trouvé reçoit le focus sur son titre', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await nom(page, 'Chercher des circuits').click()
  await nom(page, 'Ouvrir le circuit Le petit tour').click()
  await nom(page, 'Un deuxième circuit avec le reste').press('Enter')
  const titre = page.locator('.second h3')
  await expect(titre).toBeVisible()
  await expect(titre).toBeFocused()
  await expect(titre).toBeInViewport({ ratio: 1 })
  // La suite du chemin de Tab : les boutons du deuxième.
  await page.keyboard.press('Tab')
  await expect(nom(page, 'Garder le deuxième')).toBeFocused()
})
