import { expect, test, type Page } from '@playwright/test'

async function remplir(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
}

const monte = (page: Page) => page.getByRole('button', { name: 'On l’a monté !' })
const carte = (page: Page, nom: string) => page.locator('.idee').filter({ has: page.getByRole('heading', { name: nom, exact: true }) })

test('« On l’a monté ! » depuis la fiche : la marque se retrouve partout, même après rechargement', async ({ page }) => {
  await remplir(page)
  await expect(carte(page, 'Le petit tour')).toBeVisible()
  await expect(page.getByText('Déjà monté')).toHaveCount(0)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await expect(monte(page)).toHaveAttribute('aria-pressed', 'false')
  // Une cible assez grande pour un doigt d'enfant.
  const cadre = await monte(page).boundingBox()
  expect(cadre!.height).toBeGreaterThanOrEqual(44)
  expect(cadre!.width).toBeGreaterThanOrEqual(44)

  // Un petit doigt tape souvent deux fois : le circuit reste marqué.
  await monte(page).dblclick()
  await expect(monte(page)).toHaveAttribute('aria-pressed', 'true')
  const fete = page.getByRole('status').filter({ hasText: 'Bravo, tu l’as monté !' })
  await expect(fete).toBeVisible()
  expect((await fete.getByRole('button', { name: 'Annuler' }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
  // Marquer un circuit le garde aussi.
  await expect(page.getByRole('button', { name: 'Ne plus garder ce circuit' })).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(carte(page, 'Le petit tour').locator('.marque-monte')).toHaveText('Déjà monté')
  await expect(page.locator('.marque-monte')).toHaveCount(1)

  await page.reload()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.getByText('Ton circuit est monté')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Déjà montés' }).locator('.idee')).toHaveCount(1)
  await expect(page.getByRole('list', { name: 'À monter' })).toHaveCount(0)
  await expect(carte(page, 'Le petit tour').locator('.marque-monte')).toHaveText('Monté aujourd’hui')
  // Les idées sont recalculées après le rechargement : la marque y revient.
  await page.getByRole('button', { name: 'Idées' }).click()
  await expect(carte(page, 'Le petit tour').locator('.marque-monte')).toHaveText('Déjà monté')
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await expect(monte(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.fiche .marque-monte')).toHaveText('Monté aujourd’hui')
})

test('un appui par erreur s’annule, et la marque se retire', async ({ page }) => {
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await monte(page).click()
  await expect(monte(page)).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Annuler' }).dblclick()
  await expect(monte(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.marque-monte')).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'C’est annulé.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Annuler' })).toBeDisabled()
  // Il n'était pas gardé avant l'appui : il ne l'est plus après l'annulation.
  await expect(page.getByRole('button', { name: 'Garder ce circuit', exact: true })).toHaveAttribute('aria-pressed', 'false')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.favoris)).toEqual([])

  // Le bouton est réversible : on le retouche, le drapeau s'en va, le circuit reste gardé.
  await page.waitForTimeout(500)
  await monte(page).click()
  await expect(monte(page)).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(500)
  await monte(page).click()
  await expect(monte(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByRole('status').filter({ hasText: 'Tu as enlevé le drapeau.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ne plus garder ce circuit' })).toBeVisible()
  // Et ce retrait aussi se rattrape.
  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect(monte(page)).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.getByRole('list', { name: 'Déjà montés' }).locator('.idee')).toHaveCount(1)
})

test('le bilan du montage propose « On l’a monté ! », même avec une pièce en moins, et compte les fois', async ({ page }) => {
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await page.getByRole('button', { name: 'Je ne la trouve pas' }).click()
  for (let i = 0; i < 7; i++) {
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
  }
  await expect(page.getByRole('status').first()).toContainText('il manque 1 pièce')
  await page.waitForTimeout(500)
  await monte(page).click()
  await expect(page.getByRole('status').filter({ hasText: 'Bravo, tu l’as monté !' })).toBeVisible()
  await expect(monte(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Retour au circuit' }).click()
  await expect(monte(page)).toHaveAttribute('aria-pressed', 'true')

  // L'enfant refait son préféré : la deuxième fois se compte.
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  for (let i = 0; i < 7; i++) {
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
  }
  await page.waitForTimeout(500)
  // Le dernier « Pièce posée », tapé deux fois : le second appui, un dixième de seconde
  // plus tard, tombe sur « On l'a monté ! » et ne doit pas marquer le circuit à la place de l'enfant.
  await page.evaluate(async () => {
    const bouton = (nom: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === nom)
    bouton('Pièce posée')!.click()
    await new Promise((r) => setTimeout(r, 100))
    bouton('On l’a monté !')!.click()
  })
  await expect(page.getByRole('status').first()).toContainText('toutes les pièces y sont')
  await expect(monte(page)).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Bravo, tu l’as monté !' })).toHaveCount(0)
  await page.waitForTimeout(500)
  await monte(page).click()
  await expect(page.getByRole('status').filter({ hasText: 'Bravo, tu l’as monté !' })).toBeVisible()
  await page.getByRole('button', { name: 'Retour au circuit' }).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(carte(page, 'Le petit tour').locator('.marque-monte')).toHaveText('Monté 2 fois, aujourd’hui')
})

test('les circuits gardés avant cette marque restent lus, et le compte est exact', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    const G = { piece: 'courbe-grande', sens: 1 }
    const g = { piece: 'courbe-petite', sens: 1 }
    const L = { piece: 'droite-longue' }
    const hier = Date.now() - 24 * 3600 * 1000
    const favoris = [
      // Enregistré par l'ancienne version : pas de champ « monte ».
      { circuit: { id: 'ancien', nom: 'Ancien tour', elements: Array(8).fill(G) }, ajoute: 1 },
      { circuit: { id: 'fait', nom: 'Ovale du salon', elements: [G, G, G, G, L, G, G, G, G, L] }, ajoute: 2, monte: { dernier: hier, fois: 3 } },
      // Une marque abîmée ne fait pas perdre le circuit.
      { circuit: { id: 'abime', nom: 'Seize petites', elements: Array(16).fill(g) }, ajoute: 3, monte: { dernier: 'hier', fois: -2 } },
    ]
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { favoris }, version: 0 }))
  })
  await page.reload()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(3)
  await expect(page.getByText('1 circuit monté sur 3')).toBeVisible()
  const aMonter = page.getByRole('list', { name: 'À monter' })
  await expect(aMonter.getByRole('heading')).toHaveText(['Ancien tour', 'Seize petites'])
  await expect(aMonter.locator('.marque-monte')).toHaveCount(0)
  const montes = page.getByRole('list', { name: 'Déjà montés' })
  await expect(montes.getByRole('heading')).toHaveText(['Ovale du salon'])
  await expect(montes.locator('.marque-monte')).toHaveText('Monté 3 fois, hier')

  // On monte l'ancien : le compte suit.
  await page.getByRole('button', { name: 'Ouvrir le circuit Ancien tour' }).click()
  await monte(page).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByText('2 circuits montés sur 3')).toBeVisible()
  await expect(montes.getByRole('heading')).toHaveText(['Ancien tour', 'Ovale du salon'])
})
