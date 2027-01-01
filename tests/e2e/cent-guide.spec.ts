import { expect, test, type Page } from '@playwright/test'
import { caisses50 } from '../unit/caisses'
import { jeNeLaTrouvePas, passerLePlateau } from './entree'
import { semerAuPremierChargement } from './memoire'

// D'anciens constats bas : le guide de montage et l'échange de rail.

const bouton = (page: Page, nom: string | RegExp) => page.getByRole('button', { name: nom })
const rang = (page: Page) => page.locator('.etape .rang').first()
const consigne = (page: Page) => page.locator('.montage .consigne')
async function fiche(page: Page, lettres: string, etat: object = {}) {
  await semerAuPremierChargement(page, { inventaire: caisses50(1), ...etat })
  await page.goto(`/#circuit=${lettres}&nom=Essai`)
}
/** Un montage déjà avancé, comme si l'on revenait. */
const montage = (circuit: string, etape: number, reste: object = {}) => ({ montage: { circuit, etape, absentes: [], ...reste } })
const echanger = async (page: Page) => {
  await page.waitForTimeout(500)
  await bouton(page, 'J’échange').click()
}

test('la seconde petite courbe manque : le guide reprend la première et met une grande, et cela s’annule (issue 597)', async ({ page }) => {
  await fiche(page, 'ggGGGGGGG', montage('ggGGGGGGG', 1))
  await bouton(page, /^Reprendre le montage/).click()
  await expect(rang(page)).toHaveText('Pièce 2 sur 9')
  await bouton(page, 'Je ne la trouve pas').click()
  await expect(consigne(page)).toHaveText(/À la place\s: 1\sgrande courbe\./)
  await expect(page.locator('.etape')).toContainText('Reprends aussi le rail d’avant.')
  await echanger(page)
  await expect(rang(page)).toHaveText('Pièce 1 sur 8')
  await expect(consigne(page)).toContainText('Grande courbe')
  await bouton(page, 'Annuler l’échange').click()
  await expect(rang(page)).toHaveText('Pièce 2 sur 9')
})

for (const [nom, lettres, rare] of [
  ['la mini-droite à deux boutons (issue 598)', 'eEGGGGeEGGGG', { 'droite-54-trous': 2, 'droite-54-tenons': 2, 'droite-108': 4 }],
  ['le Y à un bouton (issue 791)', 'LHFGGGGLHFGGGG', { 'aiguillage-y': 2, 'aiguillage-y-boutons': 2 }],
] as const)
  test(`guide : ${nom} s’échange avec sa partenaire, déjà posée`, async ({ page }) => {
    const etape = lettres.search(/[EF]/)
    await fiche(page, lettres, { inventaire: { ...caisses50(1), ...rare }, ...montage(lettres, etape) })
    await bouton(page, /^Reprendre le montage/).click()
    await bouton(page, 'Je ne la trouve pas').click()
    await expect(page.locator('.etape')).toContainText('Reprends aussi le rail d’avant.')
    await echanger(page)
    await expect(rang(page)).toHaveText(new RegExp(`^Pièce ${etape} sur `))
  })

test('« Je ne la trouve pas » sur un passage à niveau propose un échange, et « Passer ce rail » avance (issue 356)', async ({ page }) => {
  await fiche(page, 'PLGGGGPLGGGG', { inventaire: { ...caisses50(1), 'passage-a-niveau': 2, 'droite-108': 2 } })
  await bouton(page, 'Monter ce circuit').click()
  await passerLePlateau(page)
  await bouton(page, 'Je ne la trouve pas').click()
  await expect(consigne(page)).toContainText('À la place')
  await page.waitForTimeout(1100)
  await bouton(page, 'Passer ce rail').click()
  await expect(rang(page)).toHaveText('Pièce 2 sur 12')
})

test('étape d’un appui : c’est lui qui est mis en avant ; introuvable, il n’en reste que la place (issue 846)', async ({ page }) => {
  const HUIT = 'CCDDCDDCDDMCCNGGCGGCGGLL'
  await fiche(page, HUIT, { inventaire: { ...caisses50(1), 'droite-courte': 20, 'courbe-grande': 20, tunnel: 0, pilier: 9 }, ...montage(HUIT, 10) })
  await bouton(page, /^Reprendre le montage/).click()
  await expect(consigne(page)).toContainText('Un pilier')
  const plan = page.locator('.montage .plan')
  await expect.soft(plan.locator('[data-halo-appui]')).toHaveCount(1)
  await expect.soft(plan.locator('[data-etat="en-cours"]')).toHaveCount(0)
  await bouton(page, 'Je ne la trouve pas').click()
  await expect(plan.locator('[data-etat="en-cours"]')).toHaveCount(1)
  await expect(plan.locator('[data-halo-appui]')).toHaveCount(0)
  await expect(plan.locator('[data-appui="pilier-absent"]')).toHaveCount(1)
})

test('au bout du guide, le tunnel et les décors posés sont là où la fiche les montre, et le guide dit de poser le tunnel (issues 622, 847)', async ({ page }) => {
  const OVALE = 'LLGGGGLLGGGG'
  await fiche(page, OVALE, { ...montage(OVALE, 11), decors: { [OVALE]: [{ genre: 'arbre', x: 300, y: 250 }] } })
  const lieux = (cadre: string) => page.locator(`${cadre} .plan`).first().evaluate((p) => [...p.querySelectorAll('[data-habit="tunnel"], [data-decor]')].map((g) => g.getAttribute('transform')!.replace(/ scale.*/, '')))
  const surLaFiche = await lieux('.fiche')
  expect(surLaFiche).toHaveLength(2)
  await bouton(page, /^Reprendre le montage/).click()
  expect(await lieux('.montage')).toHaveLength(0)
  await bouton(page, 'Pièce posée').click()
  await expect.soft(page.locator('.montage .bilan')).toContainText('Pose le tunnel, puis fais rouler ton train.')
  expect(await lieux('.montage')).toEqual(surLaFiche)
})

test('rails d’origine remis en cours de montage : on garde ce qui est posé (issue 592)', async ({ page }) => {
  await fiche(page, 'GGGGGGGG', montage('GGGGGGGG', 4, { adapte: 'ggGGGGGGG' }))
  await expect(bouton(page, 'Reprendre le montage : pièce 5 sur 9')).toBeVisible()
  await bouton(page, 'Remettre les rails d’origine').click()
  await expect(page.locator('.chapo')).toContainText('8 rails')
  await expect(bouton(page, 'Reprendre le montage : pièce 4 sur 8')).toBeVisible()
  await bouton(page, /^Reprendre le montage/).click()
  await bouton(page, 'Je ne la trouve pas').click()
  await echanger(page)
  await expect(rang(page)).toHaveText('Pièce 4 sur 9')
})

test('un rail échangé en route : le bilan du guide le dit, pour corriger la caisse (issue 595)', async ({ page }) => {
  await fiche(page, 'GGGGGGGG', montage('GGGGGGGG', 8, { adapte: 'ggGGGGGGG' }))
  await bouton(page, /^Reprendre le montage/).click()
  await bouton(page, 'Pièce posée').click()
  await expect(page.locator('.montage .bilan')).toContainText(/Remplacé par d’autres rails\s: 1\sgrande courbe\. Corrigez la caisse/)
})

test('longueurs changées en cours de montage : le circuit adapté ne ferme plus, on peut remettre ses rails (issue 593)', async ({ page }) => {
  // Trois courtes pour deux longues : juste avec les cotes Brio, trop long avec celles d'Ikea.
  await fiche(page, 'LLGGGGLLGGGG', montage('LLGGGGLLGGGG', 5, { adapte: 'CCCGGGGLLGGGG' }))
  await expect(page.getByText('Ce circuit ne se monte pas tel quel.')).toBeVisible()
  await expect(bouton(page, /^Reprendre le montage/)).toHaveCount(0)
  await bouton(page, 'Remettre les rails d’origine').click()
  await expect(bouton(page, 'Reprendre le montage : pièce 5 sur 12')).toBeVisible()
})

test('un échange fait sur la fiche se retrouve au rechargement, même avec un autre montage en route (issue 594)', async ({ page }) => {
  await fiche(page, 'GGGGGGGG', montage('LLGGGGLLGGGG', 3))
  await bouton(page, 'Je ne l’ai pas : Grande courbe').click()
  await bouton(page, 'J’échange').click()
  await expect(page.locator('.chapo')).toContainText('9 rails')
  await page.reload()
  await expect(page.locator('.chapo')).toContainText('9 rails')
  // L'autre montage n'a pas bougé.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.montage)).toMatchObject({ circuit: 'LLGGGGLLGGGG', etape: 3 })
})

test('guide fini avec une pièce en moins : la fiche garde le bilan, même après un rechargement (issue 357)', async ({ page }) => {
  await fiche(page, 'GGGGGGGG', montage('GGGGGGGG', 7))
  await bouton(page, /^Reprendre le montage/).click()
  await jeNeLaTrouvePas(page)
  await expect(page.locator('.montage .bilan')).toContainText(/il manque 1\spièce/)
  await page.reload()
  await expect(page.getByText(/Au dernier montage, il manquait\s: 1\sgrande courbe\./)).toBeVisible()
  await expect(bouton(page, 'Monter ce circuit')).toBeVisible()
  // La caisse compte plus de courbes que le guide n'en a trouvé : la fiche dit de la corriger, une seule fois.
  await expect(page.locator('.bilan-dernier')).toContainText('corrigez la caisse')
  await page.evaluate(() => {
    const garde = JSON.parse(localStorage.getItem('tchoutchou-v1')!)
    garde.state.inventaire['courbe-grande'] = 7
    localStorage.setItem('tchoutchou-v1', JSON.stringify(garde))
  })
  await page.reload()
  await expect(page.locator('.bilan-dernier')).toContainText('il manquait')
  await expect(page.locator('.bilan-dernier')).not.toContainText('corrigez la caisse')
  // La feuille ne porte ni ce bilan, ni un bouton.
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.bilan-dernier')).toBeHidden()
  await expect(page.locator('.fiche button:visible')).toHaveCount(0)
})

test('une sorte passée faute de la trouver ne ressert pas au deuxième circuit (issue 590)', async ({ page }) => {
  // Trente-deux grandes courbes, et rien d'autre : sans elles, il ne reste pas de quoi faire un second rond.
  const inventaire = { 'courbe-grande': 32 }
  await fiche(page, 'GGGGGGGG', { inventaire, ...montage('GGGGGGGG', 3) })
  await expect(page.locator('.deuxieme').first()).toBeVisible()
  await bouton(page, /^Reprendre le montage/).click()
  await jeNeLaTrouvePas(page)
  await bouton(page, 'Quitter le montage').click()
  await expect(page.locator('.chapo')).toBeVisible()
  await expect(page.locator('.deuxieme')).toHaveCount(0)
})

test('« Annuler » après « On l’a monté ! » laisse la liste des manquantes et où corriger la caisse (issue 240)', async ({ page }) => {
  await fiche(page, 'GGGGGGGG', montage('GGGGGGGG', 7))
  await bouton(page, /^Reprendre le montage/).click()
  await jeNeLaTrouvePas(page)
  await page.waitForTimeout(1100)
  await bouton(page, 'On l’a monté !').click()
  await page.locator('.fete').getByRole('button', { name: 'Annuler' }).click()
  await expect(page.locator('.fete')).toContainText(/C’est annulé\..*grande courbe\s×\s1.*Corrigez la caisse dans «\sMes rails\s»/)
})

test('320 px, page défilée : le haut-parleur du guide reste à l’écran (issue 944)', async ({ page }) => {
  await page.addInitScript(() => {
    const voix = [{ lang: 'fr-FR', name: 'Voix', default: true, localService: true, voiceURI: 'v' }]
    Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => voix, speak() {}, cancel() {}, addEventListener() {}, removeEventListener() {} } })
  })
  await page.setViewportSize({ width: 320, height: 568 })
  await fiche(page, 'GGGGGGGG')
  await bouton(page, 'Monter ce circuit').click()
  await passerLePlateau(page)
  const voix = bouton(page, 'Lire à voix haute')
  await expect(voix).toBeVisible()
  // En haut, il ne couvre ni le lien ni le titre.
  const [v, q] = [(await voix.boundingBox())!, (await bouton(page, 'Quitter le montage').boundingBox())!]
  expect(q.x + q.width).toBeLessThanOrEqual(v.x)
  await page.addStyleTag({ content: '.montage { padding-bottom: 300px !important }' })
  await page.evaluate(() => scrollTo(0, 250))
  expect((await voix.boundingBox())!.y).toBeGreaterThanOrEqual(0)
})

