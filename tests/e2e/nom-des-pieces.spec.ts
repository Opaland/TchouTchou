import { expect, test, type Page } from '@playwright/test'
import { arriver, arriverAvec } from './entree'

/** Chaque pièce dit son nom quand on la touche (issue 42). La voix du navigateur est simulée. */
type Fausse = Window & { dites: string[] }

async function simuler(page: Page, voix: { lang: string; localService: boolean } | null = { lang: 'fr-FR', localService: true }, preferences?: object) {
  await page.addInitScript(
    ([v, prefs]) => {
      const w = window as unknown as Fausse
      w.dites = []
      const s = window.speechSynthesis
      s.getVoices = () => (v ? [{ ...v, name: 'essai' }] : []) as unknown as SpeechSynthesisVoice[]
      s.cancel = () => {}
      s.speak = (p) => void w.dites.push(p.volume === 1 ? p.text : `${p.text} [${p.volume.toFixed(2)}]`)
      window.SpeechSynthesisUtterance = class {
        text: string
        volume = 1
        constructor(t: string) {
          this.text = t
        }
      } as unknown as typeof SpeechSynthesisUtterance
      if (prefs) localStorage.setItem('tchoutchou-train-v1', JSON.stringify(prefs))
    },
    [voix, preferences ?? null] as const,
  )
}
const dites = (page: Page) => page.evaluate(() => (window as unknown as Fausse).dites)
const nombre = (page: Page, nom: string) => page.getByLabel(`Nombre de pièces : ${nom}`)
const CAISSE = { inventaire: { 'courbe-grande': 12, 'droite-longue': 4, 'aiguillage-y': 1 }, materiel: { locomotive: 1, wagon: 2, voiture: 0 } }

test('dans « Mes rails », toucher une pièce la nomme sans changer son nombre', async ({ page }) => {
  await simuler(page)
  await arriverAvec(page, CAISSE)
  expect(await dites(page)).toEqual([])
  await page.locator('.piece .nommer .picto').nth(1).click()
  await page.getByRole('button', { name: /^Écouter le nom : Grande courbe/ }).click()
  await page.getByRole('button', { name: /^Écouter le nom : Gare ou maison/ }).click()
  await page.getByRole('button', { name: /^Écouter le nom : Wagon/ }).click()
  expect(await dites(page)).toEqual(['La droite longue.', 'La grande courbe.', 'La gare.', 'Le wagon.'])
  await expect(nombre(page, 'Droite longue')).toHaveValue('4')
  await expect(nombre(page, 'Grande courbe')).toHaveValue('12')
  await expect(nombre(page, 'Gare ou maison')).toHaveValue('0')
  await expect(page.getByLabel('Nombre de véhicules : Wagon de marchandises')).toHaveValue('2')
  await expect(page.locator('.annulation')).toHaveCount(0)
  // Et compter ne parle pas.
  await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await expect(nombre(page, 'Grande courbe')).toHaveValue('13')
  expect(await dites(page)).toHaveLength(4)
})

test('toucher le vide entre le nom et le « − » ne fait pas parler l’appareil, et le compteur reste à sa place', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 })
  await simuler(page, null)
  await arriverAvec(page, CAISSE)
  const places = () => page.locator(':is(.piece, .vehicule) .compteur').evaluateAll((l) => l.map((c) => { const r = c.getBoundingClientRect(); const li = c.closest('li')!.getBoundingClientRect(); return [Math.round(r.left - li.left), Math.round(r.top - li.top)] }))
  const sansVoix = await places()
  await simuler(page)
  await page.reload()
  await page.getByRole('navigation').getByRole('button', { name: 'Mes rails' }).click()
  const ligne = page.locator('.piece', { hasText: 'Droite longue' })
  await expect(ligne.locator('.nommer')).toBeVisible()
  // Une ligne plus haute (la cible fait 60 px) décale le compteur de quelques pixels, jamais d'un rang.
  const avecVoix = await places()
  for (const [i, [x, y]] of avecVoix.entries()) {
    expect(Math.abs(x! - sansVoix[i]![0]!), `compteur ${i}`).toBeLessThanOrEqual(1)
    expect(Math.abs(y! - sansVoix[i]![1]!), `compteur ${i}`).toBeLessThanOrEqual(12)
  }
  // Sous les yeux : un appui hors de l'écran ne toucherait rien, et le test passerait toujours.
  await ligne.evaluate((e) => e.scrollIntoView({ block: 'center' }))
  const moins = (await ligne.getByRole('button', { name: /^Retirer/ }).boundingBox())!
  await page.mouse.click(moins.x - 14, moins.y + moins.height / 2)
  await page.mouse.click(moins.x - 80, moins.y + moins.height / 2)
  expect(await dites(page)).toEqual([])
  await ligne.locator('.nom').click()
  expect(await dites(page)).toEqual(['La droite longue.'])
})

for (const [cas, voix, preferences] of [
  ['sans voix française', { lang: 'en-US', localService: true }, undefined],
  ['avec une voix en ligne seulement', { lang: 'fr-FR', localService: false }, undefined],
  ['les voix coupées dans « Au calme »', { lang: 'fr-FR', localService: true }, { volumes: { train: 'normal', voix: 'coupe', ambiance: 'normal' } }],
  ['le son coupé', { lang: 'fr-FR', localService: true }, { son: false }],
] as const) {
  test(`${cas} : rien ne promet une voix, et la page reste la même`, async ({ page }) => {
    await simuler(page, voix, preferences)
    await arriverAvec(page, CAISSE)
    await expect(page.locator('.piece .nom').first()).toBeVisible()
    await expect(page.locator('.nommer')).toHaveCount(0)
    await expect(page.getByText('elle dit son nom')).toHaveCount(0)
    await page.locator('.piece .picto').first().click()
    expect(await dites(page)).toEqual([])
  })
}

test('les voix en « Doux » : le nom se dit doucement', async ({ page }) => {
  await simuler(page, undefined, { volumes: { train: 'normal', voix: 'doux', ambiance: 'normal' } })
  await arriverAvec(page, CAISSE)
  await page.getByRole('button', { name: /^Écouter le nom : Grande courbe/ }).click()
  expect(await dites(page)).toEqual(['La grande courbe. [0.35]'])
})

test('sur la fiche et dans « Décorer », les pièces et les décors se nomment aussi', async ({ page }) => {
  await simuler(page)
  await arriverAvec(page, CAISSE)
  await page.goto('/#circuit=GGGGLLGGGGLL&nom=Ovale')
  await page.getByRole('button', { name: 'Écouter le nom : Droite longue' }).first().click()
  expect(await dites(page)).toEqual(['La droite longue.'])
  await page.getByRole('button', { name: 'Décorer' }).click()
  const palette = page.getByRole('group', { name: 'Décors à poser' })
  await palette.getByRole('button', { name: 'Vache', exact: true }).click()
  await palette.getByRole('button', { name: 'Gare', exact: true }).click()
  expect(await dites(page)).toEqual(['La droite longue.', 'La vache.', 'La gare.'])
  // Au clavier, le décor se pose et s'annonce déjà : pas deux voix à la fois.
  await palette.getByRole('button', { name: 'Arbre', exact: true }).press('Enter')
  await expect(page.locator('.consigne')).toContainText('Voilà un arbre')
  expect(await dites(page)).toHaveLength(3)
})

for (const [largeur, taille] of [[320, '100%'], [390, '100%'], [320, '200%']] as const) {
  test(`avec la voix, en ${largeur} px et texte à ${taille} : de grandes cibles, et rien ne déborde`, async ({ page }) => {
    await simuler(page)
    await page.setViewportSize({ width: largeur, height: 700 })
    await arriver(page)
    await page.evaluate((t) => void (document.documentElement.style.fontSize = t), taille)
    await expect(page.locator('.nommer').first()).toBeVisible()
    const mesures = await page.locator('.nommer').evaluateAll((l) => l.map((b) => {
      const r = b.getBoundingClientRect()
      const nom = b.querySelector('.nom')!
      const compteur = b.closest('li')!.querySelector('.compteur')!.getBoundingClientRect()
      return { h: r.height, l: r.width, droite: r.right, deborde: nom.scrollWidth > nom.clientWidth + 1, chevauche: compteur.top < r.bottom - 1 && compteur.left < r.right - 1, texte: nom.textContent }
    }))
    for (const m of mesures) {
      expect(m.h, m.texte!).toBeGreaterThanOrEqual(60)
      expect(m.l, m.texte!).toBeGreaterThanOrEqual(60)
      expect(m.droite, m.texte!).toBeLessThanOrEqual(largeur)
      expect(m.deborde, m.texte!).toBe(false)
      expect(m.chevauche, m.texte!).toBe(false)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
    if (process.env.CAPTURES) await page.locator('.rayon').first().screenshot({ path: `/tmp/caisse/nommer-${largeur}-${taille}.png` })
  })
}
