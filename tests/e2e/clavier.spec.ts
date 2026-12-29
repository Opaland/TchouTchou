import { expect, test, type Page } from '@playwright/test'
import { arriver, remplirCaisse } from './entree'

/** Au clavier et au lecteur d'écran, on ne perd plus sa place (issues 899, 901, 902 et 906). */

const ROND = '/#circuit=GGGGGGGG&nom=Rond'

const bouton = (page: Page, nom: string | RegExp) => page.getByRole('button', { name: nom })
const titre = (page: Page, nom: string | RegExp, level = 1) => page.getByRole('heading', { level, name: nom })

/** Un appui au clavier réel sur ce bouton. */
async function entrer(page: Page, b: ReturnType<typeof bouton>) {
  await b.focus()
  await page.keyboard.press('Enter')
}

async function idees(page: Page) {
  await arriver(page)
  await remplirCaisse(page)
  await entrer(page, bouton(page, 'Idées'))
  await expect(page.locator('.idee')).toHaveCount(6)
}

test('de la fiche au guide et retour : le focus va au titre, puis à la carte (issue 899)', async ({ page }) => {
  await idees(page)
  const apercu = page.locator('.idee').last().locator('.apercu')
  const nom = (await apercu.getAttribute('aria-label'))!.replace('Ouvrir le circuit ', '')
  await entrer(page, apercu)
  await expect(titre(page, nom)).toBeFocused()
  await expect(page).toHaveTitle(`${nom} · TchouTchou`)

  await entrer(page, bouton(page, 'Monter ce circuit'))
  await expect(titre(page, /^On monte/)).toBeFocused()
  await expect(page).toHaveTitle(`Montage : ${nom} · TchouTchou`)

  // La touche Tab continue de là : le premier outil du guide, pas le haut de la page.
  await page.keyboard.press('Tab')
  await expect(page.locator('.montage :focus')).toHaveCount(1)
  await expect(bouton(page, 'Quitter le montage')).not.toBeFocused()

  await entrer(page, bouton(page, 'Quitter le montage'))
  await expect(titre(page, nom)).toBeFocused()
  await expect(page).toHaveTitle(`${nom} · TchouTchou`)

  await entrer(page, bouton(page, 'Retour aux circuits'))
  await expect(apercu).toBeFocused()
  await expect(page).toHaveTitle('Idées · TchouTchou')
})

test('venu d’un lien, sans carte où revenir : le focus va au titre de la liste (issue 899)', async ({ page }) => {
  await page.goto(ROND)
  await entrer(page, bouton(page, /^Retour/))
  await expect(page.locator('main h1')).toBeFocused()
})

test('à la fin du guide, le focus va au bilan, et « Revenir d’une pièce » le rend au guide (issue 899)', async ({ page }) => {
  await page.goto(ROND)
  await entrer(page, bouton(page, 'Monter ce circuit'))
  for (let i = 1; i <= 8; i++) {
    await expect(page.locator('.etape .rang')).toHaveText(`Pièce ${i} sur 8`)
    await expect(bouton(page, 'Pièce posée')).not.toHaveAttribute('aria-disabled')
    await entrer(page, bouton(page, 'Pièce posée'))
  }
  await expect(titre(page, /^Circuit terminé/, 2)).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(bouton(page, 'On l’a monté !')).toBeFocused()

  await expect(bouton(page, 'On l’a monté !')).not.toHaveAttribute('aria-disabled')
  await entrer(page, bouton(page, 'Revenir d’une pièce'))
  await expect(titre(page, /^On monte/)).toBeFocused()
})

test('au doigt, le titre qui reçoit le focus ne porte pas de contour (issue 899)', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await bouton(page, 'Idées').click()
  await page.locator('.idee').last().locator('.apercu').click()
  const sansContour = async () => {
    await expect(page.locator('main h1')).toBeFocused()
    await expect(page.locator('main h1')).toHaveCSS('outline-style', 'none')
  }
  await sansContour()
  await bouton(page, 'Monter ce circuit').click()
  await expect(titre(page, /^On monte/)).toBeVisible()
  await sansContour()
  await bouton(page, 'Quitter le montage').click()
  await expect(bouton(page, 'Monter ce circuit')).toBeVisible()
  await sansContour()
})

test('« D’autres idées » : le focus attend sur le bouton, puis va à la première carte neuve (issue 901)', async ({ page }) => {
  await idees(page)
  const avant = await page.locator('.idee').first().getAttribute('data-carte')
  const autres = bouton(page, 'D’autres idées')
  await autres.focus()
  await page.evaluate(() => {
    const vus: string[] = []
    ;(window as unknown as { vus: string[] }).vus = vus
    // Le lot ne change pas dans l'instant : on relève qui a le focus dès que la liste a disparu.
    new MutationObserver(() => {
      if (!document.querySelector('.idee')) vus.push(document.activeElement?.textContent?.trim() ?? '')
    }).observe(document.querySelector('main')!, { childList: true, subtree: true })
  })
  await page.keyboard.press('Enter')
  const premiere = page.locator('.idee').first()
  await expect(premiere).not.toHaveAttribute('data-carte', avant!)
  await expect(premiere.locator('.apercu')).toBeFocused()
  await expect(premiere.locator('.apercu')).toBeInViewport()
  const vus = await page.evaluate(() => (window as unknown as { vus: string[] }).vus)
  expect(vus.length).toBeGreaterThan(0)
  expect(new Set(vus)).toEqual(new Set(['D’autres idées']))
  // La suite se lit de là : Tab mène au bouton suivant de la même carte.
  await page.keyboard.press('Tab')
  await expect(premiere.getByRole('button', { name: /^Voir le train rouler/ })).toBeFocused()
})

test('« D’autres idées » au doigt : la page reste en haut, sans contour (issue 901)', async ({ page }) => {
  await idees(page)
  const avant = await page.locator('.idee').first().getAttribute('data-carte')
  await bouton(page, 'D’autres idées').click()
  const premiere = page.locator('.idee').first()
  await expect(premiere).not.toHaveAttribute('data-carte', avant!)
  await expect(premiere.locator('.apercu')).toBeFocused()
  await expect(premiere.locator('.apercu')).toHaveCSS('outline-style', 'none')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})
