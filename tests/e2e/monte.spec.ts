import { arriver, recharger, remplirCaisse, jeNeLaTrouvePas, passerLePlateau } from './entree'
import { expect, test, type Page } from '@playwright/test'

async function remplir(page: Page) {
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
}

const monte = (page: Page) => page.getByRole('button', { name: 'On l’a monté !' })
const carte = (page: Page, nom: string) => page.locator('.idee').filter({ has: page.getByRole('heading', { name: nom, exact: true }) })

test('« On l’a monté ! » depuis la fiche : la marque se retrouve partout, même après rechargement', async ({ page }) => {
  await remplir(page)
  await expect(carte(page, 'Le petit tour')).toBeVisible()
  await expect(page.getByText('Déjà monté')).toHaveCount(0)
  const forme = await carte(page, 'Le petit tour').getAttribute('data-signature')
  expect(forme).toBeTruthy()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await expect(monte(page)).not.toHaveAttribute('aria-disabled')
  // Le gros bouton de l'enfant : plus haut que les 44 px des autres.
  await monte(page).scrollIntoViewIfNeeded()
  const cadre = await monte(page).boundingBox()
  expect(cadre!.height).toBeGreaterThanOrEqual(56)
  expect(cadre!.width).toBeGreaterThanOrEqual(56)

  // Un petit doigt tape souvent deux fois : le circuit reste marqué.
  const c = (await monte(page).boundingBox())!
  await page.mouse.dblclick(c.x + c.width / 2, c.y + c.height / 2)
  // Le bouton reste en place, enfoncé : y retaper ne fait plus rien.
  await expect(monte(page)).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByRole('status').filter({ hasText: 'Bravo, tu l’as monté !' })).toBeVisible()
  expect((await page.locator('.fete').getByRole('button', { name: 'Annuler' }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
  // Marquer un circuit le garde aussi.
  await expect(page.getByRole('button', { name: 'Ne plus garder ce circuit' })).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(carte(page, 'Le petit tour').locator('.marque-monte')).toHaveText('Déjà monté')
  await expect(page.locator('.marque-monte')).toHaveCount(1)

  await recharger(page)
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.getByText('Ton circuit est monté')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Déjà montés' }).locator('.idee')).toHaveCount(1)
  await expect(page.getByRole('list', { name: 'À monter' })).toHaveCount(0)
  await expect(carte(page, 'Le petit tour').locator('.marque-monte')).toHaveText('Monté aujourd’hui')
  await page.getByRole('button', { name: 'Idées' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  // Le lot d'avant le rechargement est toujours là, le circuit monté y porte sa marque. Aux idées suivantes il ne revient
  // plus, comme tout ce lot, déjà vu ; qu'un circuit monté soit écarté sans avoir été vu est tenu par parcours.spec.ts.
  await expect(page.locator(`.idee[data-signature="${forme}"] .marque-monte`)).toHaveText('Déjà monté')
  await page.getByRole('button', { name: 'D’autres idées' }).click()
  await expect(page.locator(`.idee[data-signature="${forme}"]`)).toHaveCount(0)
  await expect(page.locator('.idee')).toHaveCount(6)
  await expect(page.locator('.idee .marque-monte')).toHaveCount(0)
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await expect(page.locator('.bouton.monte')).toHaveText('Monté encore une fois')
  await expect(page.locator('.fiche .marque-monte')).toHaveText('Monté aujourd’hui')
})

test('un appui par erreur s’annule', async ({ page }) => {
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await monte(page).click()
  await expect(monte(page)).toHaveAttribute('aria-disabled', 'true')
  await page.getByRole('button', { name: 'Annuler' }).dblclick()
  await expect(monte(page)).not.toHaveAttribute('aria-disabled')
  await expect(page.locator('.marque-monte')).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'C’est annulé.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Annuler' })).toBeDisabled()
  // Il n'était pas gardé avant l'appui : il ne l'est plus après l'annulation.
  await expect(page.getByRole('button', { name: 'Garder ce circuit', exact: true })).toHaveAttribute('aria-pressed', 'false')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.favoris)).toEqual([])

  // Après l'annulation, le bouton sert de nouveau.
  await monte(page).click()
  await expect(monte(page)).toHaveAttribute('aria-disabled', 'true')
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.getByRole('list', { name: 'Déjà montés' }).locator('.idee')).toHaveCount(1)
})

test('le bilan du montage propose « On l’a monté ! », même avec une pièce en moins, et compte les fois', async ({ page }) => {
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await jeNeLaTrouvePas(page)
  for (let i = 0; i < 7; i++) {
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
  }
  await expect(page.locator('.bilan > .avis').filter({ hasText: 'il manque 1 pièce' })).toBeVisible()
  // « On l'a monté ! » n'obéit pas dans la seconde qui suit la dernière pièce.
  await page.waitForTimeout(1100)
  await monte(page).click()
  await expect(page.getByRole('status').filter({ hasText: 'Bravo, tu l’as monté !' })).toBeVisible()
  await expect(monte(page)).toHaveAttribute('aria-disabled', 'true')
  // La sortie n'obéit pas dans la demi-seconde qui suit « On l'a monté ! ».
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Retour au circuit' }).click()
  await expect(page.locator('.fiche h1')).toHaveText('Le petit tour')
  await expect(monte(page)).toHaveAttribute('aria-disabled', 'true')

  // L'enfant refait son préféré : la deuxième fois se compte.
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  for (let i = 0; i < 7; i++) {
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
  }
  // « Pièce posée » n'obéit qu'une seconde après la précédente.
  await page.waitForTimeout(1100)
  // Le dernier « Pièce posée », tapé deux fois : le second appui, daté d'un dixième de seconde
  // plus tard quelle que soit la lenteur de la machine, tombe sur « On l'a monté ! » et ne doit pas marquer le circuit à la place de l'enfant.
  await page.evaluate(async () => {
    // Les espaces du texte affiché sont insécables : on compare à espaces ordinaires.
    const bouton = (nom: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.replace(/\s+/g, ' ').trim() === nom)
    const premier = new MouseEvent('click', { bubbles: true, cancelable: true })
    bouton('Pièce posée')!.dispatchEvent(premier)
    while (!bouton('On l’a monté !')) await new Promise(requestAnimationFrame)
    const second = new MouseEvent('click', { bubbles: true, cancelable: true })
    Object.defineProperty(second, 'timeStamp', { value: premier.timeStamp + 100 })
    bouton('On l’a monté !')!.dispatchEvent(second)
  })
  await expect(page.locator('.bilan > .avis').filter({ hasText: 'toutes les pièces y sont' })).toBeVisible()
  await expect(monte(page)).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Bravo, tu l’as monté !' })).toHaveCount(0)
  await page.waitForTimeout(1100)
  await monte(page).click()
  await expect(page.getByRole('status').filter({ hasText: 'Bravo, tu l’as monté !' })).toBeVisible()
  // La sortie n'obéit pas dans la demi-seconde qui suit « On l'a monté ! ».
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Retour au circuit' }).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(carte(page, 'Le petit tour').locator('.marque-monte')).toHaveText('Monté 2 fois, aujourd’hui')
})

test('les circuits gardés avant cette marque restent lus, et le compte est exact', async ({ page }) => {
  await arriver(page)
  await page.evaluate(() => {
    const G = { piece: 'courbe-grande', sens: 1 }
    const g = { piece: 'courbe-petite', sens: 1 }
    const L = { piece: 'droite-longue' }
    // À midi : « il y a 24 heures » n'est pas toujours hier, les jours où l'heure change.
    const hier = new Date(new Date().setDate(new Date().getDate() - 1)).setHours(12, 0, 0, 0)
    const favoris = [
      // Enregistré par l'ancienne version : pas de champ « monte ».
      { circuit: { id: 'ancien', nom: 'Ancien tour', elements: Array(8).fill(G) }, ajoute: 1 },
      { circuit: { id: 'fait', nom: 'Ovale du salon', elements: [G, G, G, G, L, G, G, G, G, L] }, ajoute: 2, monte: { dernier: hier, fois: 3 } },
      // Une marque abîmée ne fait pas perdre le circuit.
      { circuit: { id: 'abime', nom: 'Seize petites', elements: Array(16).fill(g) }, ajoute: 3, monte: { dernier: 'hier', fois: -2 } },
    ]
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { favoris }, version: 0 }))
  })
  await recharger(page)
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(3)
  await expect(page.getByText('1 circuit monté sur 3')).toBeVisible()
  const aMonter = page.getByRole('list', { name: 'À monter' })
  await expect(aMonter.getByRole('heading')).toHaveText(['Ancien tour', 'Seize petites'])
  await expect(aMonter.locator('.marque-monte')).toHaveCount(0)
  // Monté trois fois : il est parmi les préférés.
  const preferes = page.getByRole('list', { name: 'Tes préférés' })
  await expect(preferes.getByRole('heading')).toHaveText(['Ovale du salon'])
  await expect(preferes.locator('.marque-monte')).toHaveText('Monté 3 fois, hier')

  // On monte l'ancien : le compte suit.
  await page.getByRole('button', { name: 'Ouvrir le circuit Ancien tour' }).click()
  await monte(page).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByText('2 circuits montés sur 3')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Déjà montés' }).getByRole('heading')).toHaveText(['Ancien tour'])
  await expect(preferes.getByRole('heading')).toHaveText(['Ovale du salon'])
})

test('au bout du guide, un second appui lent sur « Pièce posée » ne marque pas le circuit (issue 496)', async ({ page }) => {
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  for (let i = 0; i < 7; i++) {
    await page.getByRole('button', { name: 'Pièce posée' }).click()
    await page.waitForTimeout(500)
  }
  // La septième vient d'être posée : « Pièce posée » n'obéit qu'une seconde après.
  await page.waitForTimeout(600)
  // Tout se joue dans la page, pour que l'écart ne dépende pas de la machine : la huitième pièce,
  // puis, six dixièmes de seconde plus tard, le même doigt au même endroit, où « On l'a monté ! » est venu.
  await page.evaluate(async () => {
    const bouton = (nom: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.replace(/\s+/g, ' ').trim() === nom)!
    bouton('Pièce posée').click()
    await new Promise((r) => setTimeout(r, 600))
    bouton('On l’a monté !').click()
  })
  await expect(page.locator('.bilan > .avis').filter({ hasText: 'toutes les pièces y sont' })).toBeVisible()
  await expect(monte(page)).not.toHaveAttribute('aria-disabled')
  await expect(page.getByRole('status').filter({ hasText: 'Bravo, tu l’as monté !' })).toHaveCount(0)
  // Voulu, il marche toujours : une seconde après la dernière pièce.
  await page.waitForTimeout(500)
  await monte(page).click()
  await expect(page.getByRole('status').filter({ hasText: 'Bravo, tu l’as monté !' })).toBeVisible()
})
