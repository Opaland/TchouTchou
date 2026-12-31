import { expect, test, type Page } from '@playwright/test'

// Lot 168 : « Jusqu'où va ton circuit ? » : deviner, la réponse, et la feuille de mesures.

const ouvrir = async (page: Page) => {
  await page.goto('/#circuit=LLGGGGLLGGGG&nom=Ovale')
  const entree = page.getByRole('button', { name: /Jusqu’où va ton circuit/ })
  await entree.click()
  await expect(entree).toHaveAttribute('aria-expanded', 'true')
}
/** La part de l'image qui n'est ni blanche, ni grise, ni noire. */
const partDeCouleur = (page: Page, png: Buffer) =>
  page.evaluate(async (source) => {
    const i = new Image()
    i.src = source
    await i.decode()
    const t = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d')!
    t.drawImage(i, 0, 0)
    const { data } = t.getImageData(0, 0, i.width, i.height)
    let n = 0
    for (let k = 0; k < data.length; k += 4) if (Math.max(data[k]!, data[k + 1]!, data[k + 2]!) - Math.min(data[k]!, data[k + 1]!, data[k + 2]!) > 40) n++
    return n / (data.length / 4)
  }, `data:image/png;base64,${png.toString('base64')}`)
const carte = (page: Page) => page.locator('.carte-jusquou')

test('on devine d’abord ; la réponse vient en locomotives, puis en centimètres, sans note ni « faux »', async ({ page }) => {
  await ouvrir(page)
  // Une question courte : le mur, le circuit et la flèche se voient.
  await expect(carte(page).locator('.question')).toHaveText(/^Plus ou moins de 10 locomotives\s\?$/)
  await expect(carte(page).getByRole('img', { name: /poussé contre un mur. Une flèche va du mur jusqu’au rail le plus loin/ })).toBeVisible()
  const cadre = async (quoi: string) => (await carte(page).locator(quoi).boundingBox())!
  const [mur, fleche] = [await cadre('[data-mur]'), await cadre('[data-fleche]')]
  expect(Math.abs(fleche.x - (mur.x + mur.width))).toBeLessThan(8)
  expect(fleche.width).toBeGreaterThan(150)
  // La réponse n'est pas donnée avant.
  await expect(carte(page)).not.toContainText('13')
  await expect(carte(page)).not.toContainText('86')
  for (const b of await carte(page).getByRole('group', { name: 'Devine' }).getByRole('button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  await carte(page).getByRole('button', { name: 'Moins de 10' }).focus()
  await page.keyboard.press('Enter')
  await expect(carte(page).getByRole('status')).toContainText(/Il en faut 13\s: c’est plus que 10\./)
  await expect(carte(page).locator('.file-locos svg')).toHaveCount(13)
  await expect(carte(page)).not.toContainText(/faux|perdu|raté|bravo|score/i)
  await expect(carte(page)).not.toContainText('86')
  await carte(page).getByRole('button', { name: /Et en centimètres/ }).press('Enter')
  await expect(carte(page).getByText(/Du mur au rail le plus loin\s: 86\scm/)).toBeFocused()
  await expect(carte(page)).toContainText(/33\slocomotives, ou 211\scm/)
  await expect(carte(page)).toContainText(/une locomotive fait 6,4\scm/)
})

test('la feuille de mesures s’imprime seule, sur une page, puis la fiche s’imprime de nouveau comme avant', async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => void (document.body.dataset.demandes = String(Number(document.body.dataset.demandes ?? 0) + 1))
  })
  await ouvrir(page)
  await carte(page).getByRole('button', { name: 'Imprimer la feuille de mesures' }).click()
  await expect(page.locator('body')).toHaveAttribute('data-demandes', '1')
  const feuille = page.locator('.feuille-releve')
  await expect(feuille).toBeHidden()
  await page.emulateMedia({ media: 'print' })
  await expect(feuille).toBeVisible()
  await expect(page.locator('.fiche')).toBeHidden()
  await expect(feuille.getByRole('img', { name: 'Plan du circuit Ovale' })).toBeVisible()
  await expect(feuille.getByRole('columnheader', { name: 'En locomotives' })).toBeVisible()
  await expect(feuille.getByRole('rowheader', { name: 'Du mur au rail le plus loin' })).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('feuille.png'), fullPage: true })
  // Le dessin est sur fond blanc : pas d'aplat de vert à imprimer. Et rien n'y souffle les mesures.
  const plan = feuille.getByRole('img', { name: 'Plan du circuit Ovale' })
  // Les rails en couleur font environ 6 % du dessin ; un aplat le couvrirait presque en entier.
  expect(await partDeCouleur(page, await plan.screenshot())).toBeLessThan(0.3)
  await expect(plan.locator('[data-etape], [data-echelle]')).toHaveCount(0)
  // `page.pdf` déclenche aussi la fin d'impression : la feuille s'en va, la fiche revient.
  const pdf = (await page.pdf({ format: 'A4' })).toString('latin1')
  expect((pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(1)
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
  await expect(feuille).toHaveCount(0)
  await expect(page.locator('.fiche h1')).toBeVisible()
})

test('le haut-parleur du guide lit la question, puis la réponse ; sans voix sur l’appareil, il n’est pas là', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { dits: string[]; donner: () => void }
    w.dits = []
    let voix: unknown[] = []
    const s = window.speechSynthesis
    s.getVoices = () => voix as SpeechSynthesisVoice[]
    s.speak = (p) => void w.dits.push(p.text)
    window.SpeechSynthesisUtterance = class { constructor(public text: string) {} } as unknown as typeof SpeechSynthesisUtterance
    w.donner = () => {
      voix = [{ lang: 'fr-FR', name: 'essai', localService: true }]
      s.dispatchEvent(new Event('voiceschanged'))
    }
  })
  await ouvrir(page)
  const bouton = carte(page).getByRole('button', { name: 'Lire à voix haute' })
  await expect(carte(page).locator('.question')).toBeVisible()
  await expect(bouton).toHaveCount(0)
  await page.evaluate(() => (window as unknown as { donner: () => void }).donner())
  const b = (await bouton.boundingBox())!
  expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(60)
  await bouton.press('Enter')
  const dits = () => page.evaluate(() => (window as unknown as { dits: string[] }).dits)
  await expect.poll(dits).toEqual(['Du mur au rail le plus loin. Plus ou moins de 10 locomotives ?'])
  await carte(page).getByRole('button', { name: 'Plus de 10' }).click()
  await expect.poll(dits).toEqual(['Du mur au rail le plus loin. Plus ou moins de 10 locomotives ?', 'Il en faut 13, c’est plus que 10.'])
  // La voix dit la réponse : un lecteur d'écran ne la lit pas par-dessus.
  await expect(carte(page).getByRole('status')).toHaveAttribute('aria-live', 'off')
})

test.describe('petit écran, texte doublé', () => {
  test.use({ viewport: { width: 320, height: 568 } })
  test('la carte tient en largeur', async ({ page }) => {
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = '200%')))
    await ouvrir(page)
    await carte(page).getByRole('button', { name: /^Plus de/ }).click()
    await carte(page).getByRole('button', { name: /Et en centimètres/ }).click()
    expect(await carte(page).evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1)
    expect(await carte(page).evaluate((e) => e.getBoundingClientRect().right - window.innerWidth)).toBeLessThanOrEqual(0)
  })
})
