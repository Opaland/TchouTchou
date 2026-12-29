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

/** Relève tout ce qu'une zone annoncée dit à partir de maintenant, dans l'ordre. */
async function ecouter(page: Page) {
  await page.evaluate(() => {
    const dits: string[] = []
    ;(window as unknown as { dits: string[] }).dits = dits
    const dire = (n: Node | null) => {
      const zone = (n instanceof Element ? n : n?.parentElement)?.closest('[role="status"], [role="alert"], [aria-live]')
      const texte = zone?.textContent?.replace(/\s+/g, ' ').trim()
      if (texte && dits.at(-1) !== texte) dits.push(texte)
    }
    new MutationObserver((changements) => {
      for (const c of changements) {
        dire(c.target)
        for (const n of c.addedNodes) {
          if (!n.isConnected) continue
          dire(n)
          // Une zone arrivée dans un bloc entier, comme la barre du bas après un coffret.
          if (n instanceof Element) n.querySelectorAll('[role="status"]').forEach(dire)
        }
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true })
  })
  return () => page.evaluate(() => (window as unknown as { dits: string[] }).dits)
}

test('« + » et « − » annoncent le nouveau nombre, une seule fois après des appuis rapides (issue 902)', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  const dits = await ecouter(page)
  await bouton(page, 'Ajouter une pièce : Grande courbe').focus()
  // Le rythme d'un doigt pressé : chaque appui laisse à la page le temps de parler trop tôt.
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Enter')
    await page.waitForTimeout(120)
  }
  await expect.poll(dits).toEqual(['Grande courbe : 20'])
  await bouton(page, 'Retirer une pièce : Grande courbe').focus()
  await page.keyboard.press('Space')
  await expect.poll(dits).toEqual(['Grande courbe : 20', 'Grande courbe : 19'])
  // Revenu au même nombre : cela se dit encore.
  await page.keyboard.press('Space')
  await bouton(page, 'Ajouter une pièce : Grande courbe').focus()
  await page.keyboard.press('Space')
  await expect(page.locator('.annonce-nombre')).toHaveText('')
  await expect(page.locator('.annonce-nombre')).toHaveText(/^Grande courbe\s: 19$/)
  // Les trains se comptent de la même façon.
  await bouton(page, 'Ajouter un véhicule : Wagon de marchandises').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.annonce-nombre')).toHaveText(/^Wagon de marchandises\s: 1$/)
})

test('un nombre en attente ne passe pas par-dessus l’annonce d’un coffret (issue 902)', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  const dits = await ecouter(page)
  // D'une traite dans la page : l'écart ne dépend pas de la machine.
  await page.evaluate(() => {
    const trouver = (nom: RegExp) => [...document.querySelectorAll('button')].find((b) => nom.test(b.getAttribute('aria-label') ?? b.textContent ?? ''))!
    trouver(/^Ajouter une pièce : Grande courbe$/).click()
    trouver(/^Ajouter .*20/).click()
  })
  await page.waitForTimeout(1500)
  const entendu = await dits()
  expect(entendu).toHaveLength(1)
  expect(entendu[0]).toMatch(/^La caisse vient de changer/)
})

/** Le rond, caisse remplie : une grande courbe introuvable s'échange contre deux petites. */
async function guideDuRond(page: Page) {
  await arriver(page)
  await remplirCaisse(page)
  await page.goto(ROND)
  await entrer(page, bouton(page, 'Monter ce circuit'))
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 1 sur 8')
}

/** L'écart entre deux appuis se mesure à l'heure des appuis eux-mêmes : un test qui a traîné ne prouve rien. */
async function chronometrer(page: Page) {
  await page.evaluate(() => {
    const instants: number[] = []
    ;(window as unknown as { instants: number[] }).instants = instants
    document.addEventListener('click', (e) => instants.push(e.timeStamp), true)
  })
  return () => page.evaluate(() => (window as unknown as { instants: number[] }).instants)
}

test('« Je ne la trouve pas », puis des appuis au même point : l’échange reste à lire (issue 906)', async ({ page }) => {
  await guideDuRond(page)
  const cible = bouton(page, 'Je ne la trouve pas')
  await cible.scrollIntoViewIfNeeded()
  const boite = (await cible.boundingBox())!
  const instants = await chronometrer(page)
  const point = [boite.x + boite.width / 2, boite.y + boite.height / 2] as const
  // Un enfant qui tapote : le délai repart à chaque appui, même au-delà d'une seconde en tout.
  for (let i = 0; i < 4; i++) {
    if (i > 0) await page.waitForTimeout(500)
    await page.mouse.click(...point)
  }
  const passer = bouton(page, 'Passer ce rail')
  await expect(passer).toHaveAttribute('aria-disabled', 'true')
  await expect(page.locator('.etape .consigne')).toHaveText(/^À la place/)
  const [premier, ...suite] = await instants()
  expect(suite.at(-1)! - premier!).toBeGreaterThan(1000)
  // Voulu, l'appui suivant compte, au même endroit.
  await expect(passer).not.toHaveAttribute('aria-disabled')
  await page.mouse.click(...point)
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 2 sur 8')
})

test('au clavier aussi : un second Entrée ne passe pas le rail, le suivant oui (issue 906)', async ({ page }) => {
  await guideDuRond(page)
  await entrer(page, bouton(page, 'Je ne la trouve pas'))
  await page.waitForTimeout(500)
  await page.keyboard.press('Enter')
  await expect(page.locator('.etape .consigne')).toHaveText(/^À la place/)
  const passer = bouton(page, 'Passer ce rail')
  await expect(passer).toBeFocused()
  await expect(passer).not.toHaveAttribute('aria-disabled')
  await expect(page.locator('.etape .consigne')).toHaveText(/^À la place/)
  await page.keyboard.press('Enter')
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 2 sur 8')
  // Le rail suivant se cherche de la même façon, sans avoir quitté le bouton.
  await expect(bouton(page, 'Je ne la trouve pas')).toBeFocused()
})

test('« J’échange » répond tout de suite, sans attendre la seconde (issue 906)', async ({ page }) => {
  await guideDuRond(page)
  await entrer(page, bouton(page, 'Je ne la trouve pas'))
  await page.waitForTimeout(500)
  await entrer(page, bouton(page, 'J’échange'))
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 1 sur 9')
})
