import { expect, test, type Page } from '@playwright/test'
import { arriver, remplirCaisse, passerLePlateau } from './entree'

/** Le guide lu à voix haute (issue 904). La voix du navigateur est simulée : on note ce qu'elle dit et quand elle se tait. */
const COLLINE = '/#circuit=LLGGGGMNGGGG&nom=Colline'

type Fausse = Window & { gestes: string[]; reglees: string[]; donnerVoix: (langue: string, enLigne?: boolean) => void }

async function simuler(page: Page, langue: string | null = 'fr-FR', preferences?: object) {
  await page.addInitScript(
    ([l, prefs]) => {
      const w = window as unknown as Fausse
      w.gestes = []
      w.reglees = []
      let voix: unknown[] = []
      const s = window.speechSynthesis
      s.getVoices = () => voix as SpeechSynthesisVoice[]
      s.cancel = () => void w.gestes.push('(tait)')
      s.speak = (p) => {
        w.gestes.push(p.volume === 1 ? p.text : `${p.text} [${p.volume.toFixed(2)}]`)
        w.reglees.push(`${p.voice?.name} ${p.rate}`)
      }
      window.SpeechSynthesisUtterance = class {
        text: string
        volume = 1
        constructor(t: string) {
          this.text = t
        }
      } as unknown as typeof SpeechSynthesisUtterance
      w.donnerVoix = (lang, enLigne = false) => {
        voix = [{ lang, name: 'essai', localService: !enLigne }]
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
  await passerLePlateau(page)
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
  await expect.poll(() => gestes(page)).toEqual(['(tait)', 'La droite longue. Tout droit.', '(tait)', 'La grande courbe. Le train tourne à gauche.', '(tait)', 'Encore une grande courbe, à gauche.'])
  // Avec la voix de l'appareil, un peu plus lentement que la parole ordinaire.
  expect(await page.evaluate(() => (window as unknown as Fausse).reglees)).toEqual(['essai 0.9', 'essai 0.9', 'essai 0.9'])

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
  await expect.poll(async () => (await dites(page)).at(-1)).toBe('C’est noté, on continue. La rampe de pont. Elle monte.')
  // La note s'efface de l'écran : rien ne se redit.
  const combien = (await dites(page)).length
  await expect(page.locator('.note-absente')).toHaveCount(0, { timeout: 6000 })
  expect(await dites(page)).toHaveLength(combien)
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
  await expect.poll(async () => (await dites(page)).at(-1)).toBe('Tu ne l’as pas ? À la place, prends 2 petites courbes. Puis touche le bouton rouge.')
  await expect(bouton(page, 'J’échange')).toHaveCSS('background-color', 'rgb(214, 58, 47)')
  await page.waitForTimeout(500)
  await bouton(page, 'J’échange').click()
  await expect.poll(async () => (await dites(page)).at(-1)).toBe('La petite courbe. Le train tourne à gauche. Regarde le rail entouré de blanc.')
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
  // Au retour, l'étape se redit : on ne sait plus où l'on en était.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: false, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  expect(await gestes(page)).toEqual(['(tait)', '(tait)', 'La droite longue. Tout droit. Regarde le rail entouré de blanc.'])
  await oublier(page)
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  expect(await gestes(page)).toEqual(['(tait)'])
  await oublier(page)
  await bouton(page, 'Quitter le montage').click()
  await expect(bouton(page, 'Quitter le montage')).toHaveCount(0)
  expect(await gestes(page)).toEqual(['(tait)'])
})

test('voix allumée, toucher la consigne la redit ; éteinte, elle ne dit rien (issue 943)', async ({ page }) => {
  await simuler(page)
  await ouvrir(page)
  await page.locator('.etape').click()
  expect(await dites(page)).toEqual([])
  await hautParleur(page).click()
  await oublier(page)
  await page.locator('.etape .consigne').click()
  await expect.poll(() => dites(page)).toEqual(['La droite longue. Tout droit. Regarde le rail entouré de blanc.'])
})

test('éteint, revenir sur la page ne fait rien dire', async ({ page }) => {
  await simuler(page)
  await ouvrir(page)
  await page.evaluate(() => void document.dispatchEvent(new Event('visibilitychange')))
  expect(await dites(page)).toEqual([])
})

test('huit fois la même courbe : la première dit où regarder, la dernière qu’elle est la dernière, puis le bilan et le bravo', async ({ page }) => {
  await simuler(page)
  await ouvrir(page, '/#circuit=GGGGGGGG&nom=Rond')
  await hautParleur(page).click()
  await poser(page, 8)
  const encore = 'Encore une grande courbe, à gauche.'
  const bilan = 'Bravo ! Toutes les pièces y sont. Regarde ton plateau : il doit être vide. À toi ! Fais rouler ton vrai train.'
  const jusquAuBilan = ['La grande courbe. Le train tourne à gauche. Regarde le rail entouré de blanc.', ...Array<string>(6).fill(encore), `La dernière ! ${encore}`, bilan]
  await expect.poll(() => dites(page)).toEqual(jusquAuBilan)
  await expect(bouton(page, 'On l’a monté !')).not.toHaveAttribute('aria-disabled', 'true')
  await bouton(page, 'On l’a monté !').click()
  await expect(page.locator('.fete strong')).toHaveText('Bravo, tu l’as monté !')
  await expect.poll(() => dites(page)).toEqual([...jusquAuBilan, 'Bravo, tu l’as monté ! Il est rangé dans « Mes circuits ».'])
  await expect(page.locator('.fete [role="status"]')).toHaveAttribute('aria-live', 'off')
})

for (const parle of [true, false])
  test(`au bilan, voix ${parle ? 'allumée : le focus va au bouton qui suit, pas au titre qu’elle dit déjà' : 'éteinte : le focus va au titre'}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await simuler(page)
    await ouvrir(page, '/#circuit=GGGGGGGG&nom=Rond')
    if (parle) await hautParleur(page).click()
    await poser(page, 7)
    await expect(bouton(page, 'Pièce posée')).not.toHaveAttribute('aria-disabled', 'true')
    await bouton(page, 'Pièce posée').press('Enter')
    const cible = parle ? bouton(page, 'On l’a monté !') : page.getByRole('heading', { name: /^Circuit terminé/ })
    await expect(cible).toBeFocused()
    await expect(cible).toBeInViewport({ ratio: 1 })
    // Un second Entrée du même geste ne marque pas le circuit.
    await page.keyboard.press('Enter')
    await expect(page.locator('.fete strong')).toHaveCount(0)
  })

test('« Son » coupé dans un autre onglet : la voix s’arrête et son bouton s’en va', async ({ page, context }) => {
  await simuler(page)
  await ouvrir(page)
  await hautParleur(page).click()
  await oublier(page)
  const autre = await context.newPage()
  await autre.goto('/')
  await autre.evaluate(() => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ son: false })))
  await expect(hautParleur(page)).toHaveCount(0)
  expect(await gestes(page)).toEqual(['(tait)'])
})

test('une voix en ligne ne sert pas au guide : le texte partirait chez un tiers', async ({ page }) => {
  await simuler(page, null)
  await ouvrir(page)
  await page.evaluate(() => (window as unknown as Fausse).donnerVoix('fr-FR', true))
  await page.waitForTimeout(300)
  await expect(hautParleur(page)).toHaveCount(0)
  await page.evaluate(() => (window as unknown as Fausse).donnerVoix('fr-FR'))
  await expect(hautParleur(page)).toBeVisible()
})

test('au clavier, le contour du haut-parleur allumé entoure son anneau, sans le recouvrir', async ({ page }) => {
  await simuler(page)
  await ouvrir(page)
  await hautParleur(page).press('Enter')
  await expect(hautParleur(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(hautParleur(page)).toHaveCSS('outline-offset', '7px')
  await expect(hautParleur(page)).toHaveCSS('outline-style', 'solid')
})

for (const taille of [100, 200])
  test(`téléphone couché, texte à ${taille} % : le haut-parleur reste à l’écran, sans couvrir le plan ni un bouton`, async ({ page }) => {
    await page.setViewportSize({ width: 740, height: 360 })
    await simuler(page)
    await ouvrir(page)
    if (taille > 100) await page.addStyleTag({ content: `html{font-size:${taille}% !important}` })
    await hautParleur(page).click()
    for (const bas of [false, true]) {
      await page.evaluate((b) => window.scrollTo(0, b ? document.body.scrollHeight : 0), bas)
      await expect(hautParleur(page)).toBeInViewport({ ratio: 1 })
      const couverts = await page.evaluate(() => {
        const h = document.querySelector('.haut-parleur')!.getBoundingClientRect()
        return [...document.querySelectorAll('.montage .tapis, .montage .etape, .montage button:not(.haut-parleur)')]
          .filter((e) => {
            const r = e.getBoundingClientRect()
            return r.left < h.right && r.right > h.left && r.top < h.bottom && r.bottom > h.top
          })
          .map((e) => e.className)
      })
      expect(couverts).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(740)
    }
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
  expect(await dites(page)).toEqual(['La droite longue. Tout droit. Regarde le rail entouré de blanc. [0.35]'])
})

test('un lecteur d’écran annonce l’étape, sauf quand le haut-parleur la dit déjà', async ({ page }) => {
  await simuler(page)
  await ouvrir(page)
  await expect(page.locator('.etape')).not.toHaveAttribute('aria-live')
  await hautParleur(page).click()
  await expect(page.locator('.etape')).toHaveAttribute('aria-live', 'off')
  await expect(page.locator('.note-lieu')).toHaveAttribute('aria-live', 'off')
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

test('à deux, la voix dit les prénoms : quand on l’allume, et à chaque changement de rôle', async ({ page }) => {
  await simuler(page)
  await page.addInitScript(() => localStorage.setItem('tchoutchou-equipe-v1', JSON.stringify({ prenoms: ['Lou', 'Max'], actif: true })))
  await ouvrir(page)
  await hautParleur(page).click()
  await expect.poll(async () => (await dites(page)).at(-1)).toMatch(/^Lou, tu lis le plan\. Max, tu poses la pièce\. /)
  await oublier(page)
  await poser(page, 2)
  await expect(page.locator('.montage .etape .rang')).toHaveText(/^Pièce 3 /)
  expect((await dites(page)).join(' ')).not.toMatch(/Lou|Max/)
  await oublier(page)
  await poser(page)
  await expect.poll(async () => (await dites(page)).at(-1)).toMatch(/^Max, tu lis le plan\. Lou, tu poses la pièce\. /)
})
