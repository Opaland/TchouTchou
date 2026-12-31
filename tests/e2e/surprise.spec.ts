import { expect, test, type Page } from '@playwright/test'
import { CAISSE_45, CAISSE_50 } from '../unit/caisses'
import { semerAuPremierChargement } from './memoire'

/** « Surprends-moi », « Le circuit du jour » et « environ 30 rails », dans l'écran Idées. */

const bouton = (page: Page, nom: string | RegExp) => page.getByRole('button', { name: nom })
const cadre = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!

async function ouvrir(page: Page, etat: object) {
  await semerAuPremierChargement(page, etat)
  await page.goto('/')
}

/** Ouvre un circuit par ce bouton, dit lequel, et revient aux idées. */
async function tirer(page: Page, nom: string) {
  const ids = () => page.evaluate(() => (JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.dejaVus as string[]).at(-1))
  await bouton(page, nom).click()
  await expect(bouton(page, 'En relief')).toHaveAttribute('aria-pressed', 'true')
  const id = await ids()
  await bouton(page, 'Retour aux circuits').click()
  await expect(bouton(page, nom)).toBeFocused()
  return id
}

test('« Surprends-moi » ouvre un circuit en relief, jamais montré, et un autre la fois d’après', async ({ page }) => {
  await ouvrir(page, { inventaire: CAISSE_50 })
  await expect(page.locator('.idee')).toHaveCount(6)
  const montres = await page.locator('.idee').evaluateAll((l) => l.map((x) => x.getAttribute('data-signature')))
  const un = await tirer(page, 'Surprends-moi')
  const deux = await tirer(page, 'Surprends-moi')
  expect(montres).not.toContain(un)
  expect(montres).not.toContain(deux)
  expect(deux).not.toBe(un)
  // La liste, elle, n'a pas bougé.
  expect(await page.locator('.idee').evaluateAll((l) => l.map((x) => x.getAttribute('data-signature')))).toEqual(montres)
})

test('le circuit du jour : le même jusqu’au soir et après un rechargement, un autre le lendemain', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 6, 8, 0))
  await ouvrir(page, { inventaire: CAISSE_50 })
  const matin = await tirer(page, 'Le circuit du jour')
  await tirer(page, 'Surprends-moi')
  await page.clock.setFixedTime(new Date(2027, 0, 6, 23, 50))
  await page.reload()
  expect(await tirer(page, 'Le circuit du jour')).toBe(matin)
  await page.clock.setFixedTime(new Date(2027, 0, 7, 0, 10))
  expect(await tirer(page, 'Le circuit du jour')).not.toBe(matin)
})

test('caisse vide : la surprise vient du coffret d’essai annoncé ; caisse trop petite : une phrase, pas de bouton qui ne mène à rien', async ({ page }) => {
  await ouvrir(page, {})
  await expect(page.locator('.chapo')).toContainText('en attendant votre caisse')
  await bouton(page, 'Surprends-moi').click()
  await expect(bouton(page, 'En relief')).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: { 'courbe-grande': 4, 'droite-longue': 2 } }, version: 0 })))
  await page.goto('/')
  await expect(page.getByText('Je n’ai pas trouvé de circuit avec ces rails.')).toBeVisible()
  await expect(bouton(page, 'Surprends-moi')).toHaveCount(0)
})

test('les deux boutons : 60 px au moins, sous le premier circuit, sans rien pousser au-dessus, même à 320 px et en très gros', async ({ page }) => {
  for (const [width, height, zoom] of [[390, 844, 100], [320, 640, 100], [320, 640, 200], [844, 390, 100]] as const) {
    await page.setViewportSize({ width, height })
    if (zoom === 100 && width === 390) await ouvrir(page, { inventaire: CAISSE_50 })
    if (zoom !== 100) await page.addStyleTag({ content: `html { font-size: ${zoom}% !important }` })
    await expect(page.locator('.surprise')).toBeVisible()
    const premiere = await cadre(page, '.idee.vedette')
    for (const nom of ['Surprends-moi', 'Le circuit du jour']) {
      const b = (await bouton(page, nom).boundingBox())!
      expect(b.height, `${nom}, ${width} px, ${zoom} %`).toBeGreaterThanOrEqual(60)
      expect(b.y).toBeGreaterThanOrEqual(premiere.y + premiere.height)
      expect(b.x + b.width).toBeLessThanOrEqual(width)
      expect(await bouton(page, nom).evaluate((e) => e.scrollWidth - e.clientWidth), `${nom} coupé`).toBeLessThanOrEqual(0)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  }
})

test('« Combien de rails ? » : les deux boutons restent à l’écran à 320 px, texte à 200 %', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await ouvrir(page, { inventaire: CAISSE_50, taille: 30 })
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  await bouton(page, 'Je veux…').click()
  for (const nom of ['Un circuit plus petit', 'Un circuit plus grand']) {
    const b = (await bouton(page, nom).boundingBox())!
    expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(60)
    expect(b.x + b.width).toBeLessThanOrEqual(320)
  }
  expect(await page.locator('.taille-voulue').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
})

const rails = async (page: Page) => (await page.locator('.idee .mesures-idee').allInnerTexts()).map((t) => Number(/(\d+)\s+rails\s+sur/.exec(t)![1]))

test('« Combien de rails ? » : l’écart se dit, les idées suivent, la demande se retient et s’enlève', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await ouvrir(page, { inventaire: CAISSE_50, grand: true })
  await bouton(page, 'Je veux…').click()
  const plus = bouton(page, 'Un circuit plus grand')
  const taille = page.locator('.taille-voulue')
  await expect(taille).toContainText('Peu importe.')
  await expect(bouton(page, 'Un circuit plus petit')).toHaveAttribute('aria-disabled', 'true')
  const avant = (await plus.boundingBox())!
  expect(Math.min(avant.width, avant.height)).toBeGreaterThanOrEqual(60)
  await plus.click()
  await expect(taille).toContainText(/Environ\s30\srails, de 27\sà\s33\./)
  // « Le plus grand » et une taille ne vont pas ensemble ; et le bouton n'a pas bougé sous le doigt.
  await expect(page.getByLabel('Le plus grand circuit possible')).not.toBeChecked()
  expect((await plus.boundingBox())!.y).toBeCloseTo(avant.y, 0)
  await bouton(page, 'Un circuit plus petit').click()
  await expect(taille).toContainText(/Environ\s25\srails/)
  await plus.click()
  await bouton(page, 'Voir les idées').click()
  await expect(page.locator('.demande-posee')).toContainText(/Je veux un circuit d’environ\s30\srails, de 27\sà\s33\./)
  await expect(page.locator('#bilan')).toContainText('avec votre demande')
  await expect(page.locator('.idee').first()).toBeVisible()
  for (const n of await rails(page)) expect(n).toBeGreaterThanOrEqual(27)
  for (const n of await rails(page)) expect(n).toBeLessThanOrEqual(33)
  await page.reload()
  await expect(page.locator('.demande-posee')).toContainText(/environ\s30\srails/)
  await bouton(page, 'Tout autoriser').click()
  await expect(page.locator('.demande-posee')).toHaveCount(0)
  await expect.poll(async () => Math.min(...(await rails(page)))).toBeLessThan(27)
})

test('une taille impossible : l’écran dit le plus proche, et un appui le montre', async ({ page }) => {
  // Une taille demandée du temps d'une plus grande caisse : elle n'est ni oubliée ni changée en silence.
  await ouvrir(page, { inventaire: CAISSE_45, taille: 100 })
  const rien = page.locator('.rien')
  await expect(rien).toContainText(/je n’ai pas trouvé de circuit d’environ\s100\srails, de 90\sà\s110\. Le plus proche que j’aie trouvé\s: \d+\srails\./)
  const proche = Number(/que j’aie trouvé\s: (\d+)/.exec(await rien.innerText())![1])
  expect(proche).toBeGreaterThanOrEqual(20)
  expect(proche).toBeLessThanOrEqual(28)
  await expect(bouton(page, 'D’autres idées')).toHaveCount(0)
  // La caisse n'a pas cent rails : chercher encore n'y ferait rien.
  await expect(bouton(page, 'Chercher encore')).toHaveCount(0)
  await bouton(page, /^Chercher environ\s\d+\srails$/).click()
  await expect(page.locator('.idee').first()).toBeVisible()
  expect((await rails(page))[0]).toBe(proche)
  // Le clavier reprend au bilan, où la recherche a répondu.
  await expect(page.locator('#bilan')).toBeFocused()
})

test('rien trouvé d’une taille que la caisse permet : « Chercher encore » essaie d’autres circuits', async ({ page }) => {
  // Cette recherche-ci s'arrête à vingt-quatre rails ; la suivante en trouve vingt-six.
  await ouvrir(page, { inventaire: CAISSE_45, taille: 28, graine: 3 })
  await expect(page.locator('.rien')).toContainText(/Le plus proche que j’aie trouvé\s: 24\srails\./)
  await bouton(page, 'Chercher encore').click()
  await expect(page.locator('.idee').first()).toBeVisible()
  expect((await rails(page))[0]).toBe(26)
  await expect(page.locator('#bilan')).toBeFocused()
})

test('rien de cette taille, sur téléphone : tout le message et ses boutons arrivent au-dessus du menu', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrir(page, { inventaire: CAISSE_50, taille: 45, piece: { largeur: 1200, profondeur: 1500, meubles: [] } })
  await expect(page.locator('.rien')).toBeVisible()
  // Au chargement, personne n'a rien demandé : la page reste en haut.
  expect(await page.evaluate(() => scrollY)).toBe(0)
  const entier = async () => {
    const b = await cadre(page, '.rien')
    const menu = await cadre(page, 'nav')
    return b.y >= 0 && b.y + b.height <= menu.y
  }
  await bouton(page, 'Je veux…').click()
  await bouton(page, 'Voir les idées').click()
  await expect.poll(entier).toBe(true)
  // La réponse qui arrive après l'appui, aussi.
  await bouton(page, 'Je veux…').click()
  await bouton(page, 'Un circuit plus grand').click()
  await bouton(page, 'Voir les idées').click()
  await expect(page.locator('.rien')).toContainText(/environ\s48\srails/)
  await expect.poll(entier).toBe(true)
})

test('« Combien de rails ? » : l’écart annoncé ne dépasse pas la caisse', async ({ page }) => {
  await ouvrir(page, { inventaire: CAISSE_50, taille: 45 })
  await bouton(page, 'Je veux…').click()
  await bouton(page, 'Un circuit plus grand').click()
  await expect(page.locator('.taille-voulue')).toContainText(/Environ\s48\srails, de 43\sà\s48\./)
})
