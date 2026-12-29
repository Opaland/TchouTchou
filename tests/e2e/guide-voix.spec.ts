import { expect, test, type Page } from '@playwright/test'
import { arriver, remplirCaisse } from './entree'

/** Le guide lu à voix haute (issue 904). La voix du navigateur est simulée : on note ce qu'elle dit et quand elle se tait. */
const COLLINE = '/#circuit=LLGGGGMNGGGG&nom=Colline'

type Fausse = Window & { gestes: string[]; donnerVoix: (langue: string) => void }

async function simuler(page: Page, langue: string | null = 'fr-FR', preferences?: object) {
  await page.addInitScript(
    ([l, prefs]) => {
      const w = window as unknown as Fausse
      w.gestes = []
      let voix: unknown[] = []
      const s = window.speechSynthesis
      s.getVoices = () => voix as SpeechSynthesisVoice[]
      s.cancel = () => void w.gestes.push('(tait)')
      s.speak = (p) => void w.gestes.push(p.volume === 1 ? p.text : `${p.text} [${p.volume.toFixed(2)}]`)
      window.SpeechSynthesisUtterance = class {
        text: string
        volume = 1
        constructor(t: string) {
          this.text = t
        }
      } as unknown as typeof SpeechSynthesisUtterance
      w.donnerVoix = (lang) => {
        voix = [{ lang, name: 'essai', localService: true }]
        s.dispatchEvent(new Event('voiceschanged'))
      }
      if (l) w.donnerVoix(l)
      if (prefs) localStorage.setItem('tchoutchou-train-v1', JSON.stringify(prefs))
    },
    [langue, preferences ?? null] as const,
  )
}

const hautParleur = (page: Page) => page.getByRole('button', { name: 'Lire à voix haute' })
const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom })
const gestes = (page: Page) => page.evaluate(() => (window as unknown as Fausse).gestes)
const dites = async (page: Page) => (await gestes(page)).filter((g) => g !== '(tait)')
const oublier = (page: Page) => page.evaluate(() => void ((window as unknown as Fausse).gestes = []))

async function ouvrir(page: Page, adresse = COLLINE) {
  await page.goto(adresse)
  await bouton(page, 'Monter ce circuit').click()
  await expect(page.locator('.etape')).toBeVisible()
}
async function poser(page: Page, fois = 1) {
  for (let i = 0; i < fois; i++) {
    const b = bouton(page, 'Pièce posée')
    await expect(b).not.toHaveAttribute('aria-disabled', 'true')
    await b.click()
  }
}

test('rien ne se dit sans l’avoir demandé ; allumé, chaque étape se lit seule, une phrase après l’autre', async ({ page }) => {
  await simuler(page)
  await ouvrir(page)
  await poser(page)
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 2 sur 13')
  expect(await dites(page)).toEqual([])
  await expect(hautParleur(page)).toHaveAttribute('aria-pressed', 'false')
  await oublier(page)

  await hautParleur(page).click()
  await expect(hautParleur(page)).toHaveAttribute('aria-pressed', 'true')
  await poser(page, 2)
  // Deux courbes pareilles de suite se disent deux fois, et chaque phrase fait d'abord taire celle d'avant.
  await expect.poll(() => gestes(page)).toEqual(['(tait)', 'La droite longue. Tout droit.', '(tait)', 'La grande courbe. Le train tourne à gauche.', '(tait)', 'La grande courbe. Le train tourne à gauche.'])

  // Un doigt qui tape deux fois ne rallume pas ; éteint, plus rien ne se dit.
  await page.waitForTimeout(500)
  await oublier(page)
  await hautParleur(page).dblclick()
  await expect(hautParleur(page)).toHaveAttribute('aria-pressed', 'false')
  expect(await gestes(page)).toEqual(['(tait)'])
  await poser(page)
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 5 sur 13')
  expect(await dites(page)).toEqual([])
})

test('l’appui du pont et le bilan se disent aussi ; une pièce manquante est nommée', async ({ page }) => {
  await simuler(page)
  await ouvrir(page)
  await poser(page, 5)
  await hautParleur(page).click()
  await poser(page)
  await expect.poll(async () => (await dites(page)).at(-1)).toBe('Le tunnel. Le rail suivant ira dessus.')
  await expect(bouton(page, 'Je ne la trouve pas')).not.toHaveAttribute('aria-disabled', 'true')
  await bouton(page, 'Je ne la trouve pas').click()
  await expect.poll(async () => (await dites(page)).at(-1)).toBe('La rampe de pont. Elle monte.')
  await poser(page, 6)
  await expect.poll(async () => (await dites(page)).at(-1)).toBe('C’est fini ! Il manque un tunnel.')
  // Au bilan, on peut toujours faire taire la voix.
  await hautParleur(page).click()
  expect((await gestes(page)).at(-1)).toBe('(tait)')
})

test('l’échange proposé se dit, puis le rail pris à la place', async ({ page }) => {
  await simuler(page)
  await arriver(page)
  await remplirCaisse(page)
  await ouvrir(page, '/#circuit=GGGGGGGG&nom=Rond')
  await hautParleur(page).click()
  await bouton(page, 'Je ne la trouve pas').click()
  await expect(bouton(page, 'J’échange')).toBeVisible()
  await expect.poll(async () => (await dites(page)).at(-1)).toBe('Tu ne l’as pas ? À la place, prends 2 petites courbes.')
  await page.waitForTimeout(500)
  await bouton(page, 'J’échange').click()
  await expect.poll(async () => (await dites(page)).at(-1)).toBe('La petite courbe. Le train tourne à gauche.')
})

test('la voix se tait en quittant le guide, et quand la page passe à l’arrière-plan', async ({ page }) => {
  await simuler(page)
  await ouvrir(page)
  await hautParleur(page).click()
  await oublier(page)
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  expect(await gestes(page)).toEqual(['(tait)'])
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: false, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await oublier(page)
  await bouton(page, 'Quitter le montage').click()
  await expect(bouton(page, 'Quitter le montage')).toHaveCount(0)
  expect(await gestes(page)).toEqual(['(tait)'])
})

test('sans voix française, pas de bouton ; il arrive avec elle', async ({ page }) => {
  await simuler(page, 'en-US')
  await ouvrir(page)
  await expect(hautParleur(page)).toHaveCount(0)
  await page.evaluate(() => (window as unknown as Fausse).donnerVoix('fr_FR'))
  await expect(hautParleur(page)).toBeVisible()
})

for (const [nom, preferences] of [['« Les voix » coupées', { volumes: { voix: 'coupe' } }], ['le bouton « Son » coupé', { son: false }]] as const)
  test(`${nom} : pas de haut-parleur dans le guide`, async ({ page }) => {
    await simuler(page, 'fr-FR', preferences)
    await ouvrir(page)
    await expect(hautParleur(page)).toHaveCount(0)
  })

test('« Les voix » doux : la consigne se dit doucement', async ({ page }) => {
  await simuler(page, 'fr-FR', { volumes: { voix: 'doux' } })
  await ouvrir(page)
  await hautParleur(page).click()
  expect(await dites(page)).toEqual(['La droite longue. Tout droit. [0.35]'])
})

test('un lecteur d’écran annonce l’étape, sauf quand le haut-parleur la dit déjà', async ({ page }) => {
  await simuler(page)
  await ouvrir(page)
  await expect(page.locator('.etape')).not.toHaveAttribute('aria-live')
  await hautParleur(page).click()
  await expect(page.locator('.etape')).toHaveAttribute('aria-live', 'off')
  await hautParleur(page).focus()
  await page.waitForTimeout(500)
  await page.keyboard.press('Enter')
  await expect(page.locator('.etape')).not.toHaveAttribute('aria-live')
})

for (const [largeur, hauteur, texte] of [[390, 844, 100], [320, 568, 100], [740, 360, 100], [820, 1180, 100], [390, 844, 200], [320, 568, 200]] as const)
  test(`${largeur} × ${hauteur}, texte à ${texte} % : le haut-parleur est gros et ne pousse pas « Pièce posée »`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await simuler(page, null)
    await ouvrir(page)
    if (texte > 100) await page.addStyleTag({ content: `html{font-size:${texte}% !important}` })
    const mesurer = () => page.evaluate(() => ({ haut: document.querySelector('.actions .principal')!.getBoundingClientRect().bottom, large: document.documentElement.scrollWidth }))
    const avant = await mesurer()
    await page.evaluate(() => (window as unknown as Fausse).donnerVoix('fr-FR'))
    await expect(hautParleur(page)).toBeVisible()
    const apres = await mesurer()
    // À texte doublé, « Quitter le montage » peut passer à la ligne : la page défile déjà, elle ne doit pas s'élargir.
    if (texte === 100) expect(Math.abs(apres.haut - avant.haut)).toBeLessThanOrEqual(1)
    if (texte === 100 && hauteur > 400) expect(apres.haut).toBeLessThanOrEqual(hauteur)
    expect(apres.large).toBeLessThanOrEqual(largeur)
    const boite = (await hautParleur(page).boundingBox())!
    expect(Math.min(boite.width, boite.height)).toBeGreaterThanOrEqual(60)
  })
