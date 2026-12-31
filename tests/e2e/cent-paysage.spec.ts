import { expect, test, type Page } from '@playwright/test'
import { semerAuPremierChargement } from './memoire'

// Lot « cent tickets », groupe paysage : la partition, les boutons et les légendes des deux vues en relief.
// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 120_000 })
test.use({ viewport: { width: 390, height: 844 } })

const OVALE = '/#circuit=LGGGGLGGGG&nom=Ovale'
const HUIT = '/#circuit=MLNDDCDDCDDCCCLGGCGGCGG&nom=Le%20huit'
interface Sonde { vitesse: number; reperes: [string, number, number][] }
type Moteur = 'Vue actuelle' | 'Nouvelle vue'
const LES_DEUX: Moteur[] = ['Vue actuelle', 'Nouvelle vue']
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const sonde = (page: Page) => page.locator('.scene canvas').evaluate((c) => (c as unknown as { sonde: () => Sonde }).sonde())
const choisir = (page: Page, moteur: Moteur) => page.getByRole('group', { name: /Comparer/ }).getByRole('button', { name: moteur }).click()

async function ouvrir(page: Page, moteur: Moteur, { ou = OVALE, taille, texte = 100, train = {} }: { ou?: string; taille?: { width: number; height: number }; texte?: number; train?: object } = {}) {
  if (taille) await page.setViewportSize(taille)
  await page.addInitScript(([t, p]) => {
    localStorage.setItem('tchoutchou-nouvelle-vue', 'oui')
    localStorage.setItem('tchoutchou-train-v1', JSON.stringify(p))
    if (t !== 100) document.addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML('beforeend', `<style>html { font-size: ${t as number}% !important }</style>`))
  }, [texte, train] as const)
  await page.goto(ou)
  await bouton(page, 'En relief').click()
  await choisir(page, moteur)
  await prete(page)
}
const prete = (page: Page) => expect.poll(async () => (await sonde(page).catch(() => null))?.reperes?.length ?? 0, { timeout: 60_000 }).toBeGreaterThan(3)
/** Ce qui se croise parmi ces éléments visibles, et ce qui sort de la scène. */
const croisements = (page: Page, quoi: string) =>
  page.locator('.scene').evaluate((scene, quoi) => {
    const cadre = scene.getBoundingClientRect()
    const l = [...scene.querySelectorAll(quoi)].filter((e) => getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length > 0).map((e) => ({ nom: e.getAttribute('aria-label') ?? e.textContent!, r: e.getBoundingClientRect() }))
    const sortis = l.filter(({ r }) => r.left < cadre.left - 1 || r.right > cadre.right + 1 || r.top < cadre.top - 1 || r.bottom > cadre.bottom + 1).map(({ nom }) => `${nom} sort de l’image`)
    const croises = l.flatMap((a, i) => l.slice(i + 1).filter((b) => a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1).map((b) => `${a.nom} × ${b.nom}`))
    return [...sortis, ...croises]
  }, quoi)

for (const moteur of LES_DEUX) {
  for (const [nom, taille, texte] of [['568 × 320', { width: 568, height: 320 }, 100], ['320 × 568', { width: 320, height: 568 }, 100], ['390 × 844, texte à 200 %', { width: 390, height: 844 }, 200]] as const) {
    test(`${moteur}, ${nom} : la partition ouverte laisse voir le circuit et ses boutons`, async ({ page }, info) => {
      test.skip(info.project.name !== 'telephone')
      await ouvrir(page, moteur, { taille, texte })
      await bouton(page, 'Clochettes').click()
      const panneau = page.locator('.partition')
      await expect(panneau).toBeVisible()
      // Les boutons du panneau tiennent dedans, et il ne couvre ni les ronds ni les vitesses.
      await expect.poll(() => panneau.evaluate((p) => [...p.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().right > p.getBoundingClientRect().right).length)).toBe(0)
      expect(await croisements(page, '.partition, .rond, .levier')).toEqual([])
      // Aucun point de la voie sous le panneau.
      await expect.poll(async () => {
        const [s, p, c] = [await sonde(page), (await panneau.boundingBox())!, (await page.locator('.scene canvas').boundingBox())!]
        return s.reperes.filter(([nom, x, y]) => ['sol', 'pente', 'haut'].includes(nom) && x + c.x > p.x && x + c.x < p.x + p.width && y + c.y > p.y && y + c.y < p.y + p.height).length
      }, { timeout: 20_000 }).toBe(0)
    })
  }

  test(`${moteur}, plein écran couché : la partition laisse le bouton du son`, async ({ page }, info) => {
    test.skip(info.project.name !== 'telephone' || moteur === 'Nouvelle vue', 'La nouvelle vue n’a pas de plein écran.')
    await ouvrir(page, moteur, { taille: { width: 568, height: 320 } })
    await bouton(page, 'Plein écran').click()
    await expect(page.locator('.scene.plein')).toBeVisible()
    await bouton(page, 'Clochettes').click()
    await expect(page.locator('.partition')).toBeVisible()
    expect(await croisements(page, '.partition, .rond, .levier')).toEqual([])
  })

  test(`${moteur} : la nuit, la légende s’assombrit, et ne parle ni de flèches ni de trait blanc`, async ({ page }) => {
    await page.goto(HUIT)
    await expect(page.locator('.legende')).toContainText('trait blanc')
    await page.goto('about:blank')
    await ouvrir(page, moteur, { ou: HUIT, train: { nuit: true } })
    const legende = page.locator('.legende')
    await expect(legende.getByText('Ça monte', { exact: true })).toBeVisible()
    expect(await legende.evaluate((l) => (l as HTMLElement).innerText)).not.toMatch(/flèche|trait/)
    const filtre = () => legende.locator('.pastille').first().evaluate((p) => getComputedStyle(p).filter)
    expect(await filtre()).toContain('brightness(0.')
    await bouton(page, 'Nuit').click()
    await expect.poll(filtre).toBe('none')
    // Sur la feuille imprimée, c'est le plan : les mots du plan reviennent.
    await page.emulateMedia({ media: 'print' })
    expect(await legende.evaluate((l) => (l as HTMLElement).innerText)).toMatch(/flèches[^]*trait blanc/)
  })

  test(`${moteur}, mouvements réduits : la ferme touchée répond par une note, puis elle s’en va`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await ouvrir(page, moteur)
    const ferme = await page.locator('.scene canvas').evaluate((c) => {
      const s = (c as unknown as { sonde: () => Sonde & { paysage: { reperes?: Sonde['reperes'] } } }).sonde()
      return [...s.reperes, ...(s.paysage.reperes ?? [])].find(([n]) => n === 'betes')!
    })
    await page.locator('.scene canvas').click({ position: { x: ferme[1], y: ferme[2] } })
    await expect(page.locator('.note-touchee')).toBeVisible()
    await expect(page.locator('.note-touchee')).toHaveCount(0)
  })
}

test('nouvelle vue : l’aide se tient à côté de « Pupitre », juste au-dessus des vitesses', async ({ page }) => {
  await ouvrir(page, 'Nouvelle vue')
  const [aide, pupitre] = [(await page.locator('.commandes .aide').boundingBox())!, (await page.locator('.vers-pupitre').boundingBox())!]
  expect(aide.y).toBeGreaterThanOrEqual(pupitre.y - 1)
  expect(await croisements(page, '.aide, .vers-pupitre, .levier, .avertisseur')).toEqual([])
})

test('nouvelle vue à 320 × 256 (page agrandie quatre fois) : rien ne se recouvre, avec ou sans pupitre', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone')
  await ouvrir(page, 'Nouvelle vue', { taille: { width: 320, height: 256 } })
  const tout = '.rond, .voyage, .va-gare, .mini-carte, .levier, .vers-pupitre, .avertisseur, .manette, .scene > .commandes .compteur'
  expect(await croisements(page, tout)).toEqual([])
  await page.locator('.vers-pupitre').click()
  await expect(page.locator('.manette')).toBeVisible()
  expect(await croisements(page, tout)).toEqual([])
})

test('un train arrêté dans une vue reste arrêté dans l’autre, et le pupitre garde son cran', async ({ page }) => {
  await ouvrir(page, 'Vue actuelle')
  await bouton(page, 'Arrêter le train').click()
  await choisir(page, 'Nouvelle vue')
  await prete(page)
  await expect(bouton(page, 'Arrêter le train')).toHaveAttribute('aria-pressed', 'true')
  await bouton(page, 'Rouler vite').click()
  await choisir(page, 'Vue actuelle')
  await expect(bouton(page, 'Rouler vite')).toHaveAttribute('aria-pressed', 'true')
})

test('le mode d’emploi s’en va au premier appui sur un bouton, et le choix du train se referme en touchant l’image', async ({ page }) => {
  await ouvrir(page, 'Vue actuelle')
  await expect(page.locator('.commandes .aide')).toBeVisible()
  await bouton(page, 'Changer de train').click()
  await expect(page.locator('.choix-loco')).toBeVisible()
  await page.locator('.scene canvas').click({ position: { x: 12, y: 200 } })
  await expect(page.locator('.choix-loco')).toHaveCount(0)
  await expect(page.locator('.commandes .aide')).toHaveCount(0)
})

test('d’« En relief » à « Dans la locomotive », les boutons communs ne bougent pas', async ({ page }) => {
  await ouvrir(page, 'Vue actuelle')
  const places = () => page.locator('.scene .rond').evaluateAll((l) => l.flatMap((e) => (['Son', 'Nuit', 'Changer de train', 'Plein écran'].includes(e.getAttribute('aria-label')!) ? [[e.getAttribute('aria-label'), Math.round(e.getBoundingClientRect().left)]] : [])))
  const avant = await places()
  expect(avant).toHaveLength(4)
  await bouton(page, 'Dans la locomotive').click()
  await expect(bouton(page, 'Mode casque')).toBeVisible()
  expect(await places()).toEqual(avant)
})

test('au téléphone, « Décorer » se voit sans défiler, et le toit de tunnel de la fiche s’y voit aussi', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: { 'courbe-grande': 8, 'droite-longue': 4, tunnel: 1 } })
  await page.goto(OVALE)
  await expect(page.locator('.fiche .tapis [data-habit="tunnel"]')).toHaveCount(1)
  const decorer = bouton(page, 'Décorer')
  await expect(decorer).toBeInViewport({ ratio: 1 })
  expect((await decorer.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  await decorer.click()
  await expect(page.locator('.decorer .plan [data-habit="tunnel"]')).toHaveCount(1)
})

test('texte à 200 % : la taille du circuit se lit en entier à côté de « Décorer »', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(OVALE)
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  const ligne = page.locator('.sous-vue')
  await expect(ligne.locator('.entree-decor')).toBeVisible()
  const largeur = await ligne.locator('.chapo').evaluate((e) => [e.clientWidth, e.scrollWidth, parseFloat(getComputedStyle(e).fontSize)] as const)
  expect(largeur[1]).toBeLessThanOrEqual(largeur[0])
  expect(largeur[0]).toBeGreaterThan(largeur[2] * 6)
})
