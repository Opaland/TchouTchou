import { expect, test, type Page } from '@playwright/test'
import { semerAuPremierChargement } from './memoire'
import { passerLePlateau } from './entree'

/** La mission sans savoir lire, sans appui de trop, et en « Jeu tranquille » (retouches après l'audit de la 1.16). */

const LETTRES: Record<string, object> = { G: { piece: 'courbe-grande', sens: 1 }, L: { piece: 'droite-longue' }, C: { piece: 'droite-courte' } }
const CIRCUIT = { id: 'essai', nom: 'Mon ovale', elements: [...'GGGGLCGGGGLC'].map((l) => LETTRES[l]) }
const CAISSE = { 'courbe-grande': 8, 'droite-longue': 2, 'droite-courte': 2, gare: 1 }
const ETAT = { inventaire: CAISSE, materiel: { locomotive: 1, wagon: 2, voiture: 1 }, decors: { GGGGLCGGGGLC: [{ genre: 'gare', x: 0, y: -300 }] } }
const MONTE = { ...ETAT, favoris: [{ circuit: CIRCUIT, ajoute: 1, monte: { dernier: 1, fois: 1 } }] }

const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true })
const etapes = (page: Page) => page.locator('.mission-etapes button')
const fin = (page: Page) => page.locator('.mission-fin [role=status]')
const lire = async (page: Page) => (await page.locator('.mission-texte').allInnerTexts()).map((t) => t.replace(/\u00a0/g, ' '))
const garde = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state)
const tranquille = (page: Page) => page.addInitScript(() => localStorage.setItem('tchoutchou-jeu-tranquille-v1', 'oui'))

async function ouvrir(page: Page, etat: object) {
  await semerAuPremierChargement(page, etat)
  await page.addInitScript(() => void (window.print = () => void (document.title = 'imprimé')))
  await page.goto('/')
  await bouton(page, 'Mes circuits').click()
  await bouton(page, 'Ouvrir le circuit Mon ovale').click()
}

type Voix = Window & { dites: string[] }
const simulerVoix = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as Voix
    w.dites = []
    const s = window.speechSynthesis
    s.getVoices = () => [{ lang: 'fr-FR', name: 'essai', localService: true }] as SpeechSynthesisVoice[]
    s.cancel = () => {}
    s.speak = (p) => void w.dites.push(p.text)
    window.SpeechSynthesisUtterance = class {
      constructor(public text: string) {}
    } as unknown as typeof SpeechSynthesisUtterance
  })
const dites = (page: Page) => page.evaluate(() => (window as unknown as Voix).dites)

for (const [width, height] of [[390, 844], [412, 839], [390, 780]] as const)
  test(`${width} × ${height} : le second appui de la dernière coche n’efface pas la fête et n’imprime rien`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await ouvrir(page, MONTE)
    await bouton(page, 'Donne-moi une mission').click()
    const avant = await lire(page)
    for (const i of [0, 1, 2]) await etapes(page).nth(i).click()
    // Tout se joue dans la page : le même point, puis tout de suite ce qui y est venu, et les deux boutons eux-mêmes.
    const eteints = await page.evaluate(async () => {
      const derniere = document.querySelectorAll<HTMLElement>('.mission-etapes button')[3]!
      derniere.scrollIntoView({ block: 'end' })
      const r = derniere.getBoundingClientRect()
      const [x, y] = [r.x + r.width / 3, r.y + r.height / 2]
      derniere.click()
      await new Promise((f) => setTimeout(f, 250))
      const boutons = [...document.querySelectorAll<HTMLElement>('.mission-fin button')]
      const vus = boutons.map((b) => b.getAttribute('aria-disabled'))
      document.elementFromPoint(x, y)?.closest<HTMLElement>('.mission-fin button')?.click()
      for (const b of boutons) b.click()
      return vus
    })
    expect(eteints).toEqual(['true', 'true'])
    await expect(fin(page)).toContainText('Mission accomplie')
    expect(await lire(page)).toEqual(avant)
    await expect(page).not.toHaveTitle('imprimé')
    // Un instant après, ils obéissent.
    await bouton(page, 'Imprimer la fiche').click()
    await expect(page).toHaveTitle('imprimé')
    await bouton(page, 'Une autre mission').click()
    await expect(fin(page)).toBeEmpty()
    expect(await lire(page)).not.toEqual(avant)
  })

test('le haut-parleur dit l’étape à faire, puis la suivante quand on coche, et la fin', async ({ page }) => {
  await simulerVoix(page)
  await ouvrir(page, MONTE)
  await bouton(page, 'Donne-moi une mission').click()
  const textes = (await lire(page)).map((t, i) => `Étape ${i + 1}. ${t.replace('1 voiture', 'une voiture')}`)
  expect(await dites(page)).toEqual([])
  const voix = bouton(page, 'Lire à voix haute')
  expect((await voix.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  await voix.click()
  await expect(etapes(page).nth(0)).toHaveAttribute('data-lue')
  for (let i = 0; i < 4; i++) {
    await expect.poll(() => dites(page)).toEqual(textes.slice(0, i + 1))
    await etapes(page).nth(i).click()
  }
  await expect.poll(() => dites(page)).toEqual([...textes, 'Mission accomplie, bravo !'])
  await expect(fin(page)).toHaveAttribute('aria-live', 'off')
})

test('le haut-parleur tient à 320 px et 200 % de texte, et téléphone couché il ne couvre rien', async ({ page }) => {
  await simulerVoix(page)
  await page.setViewportSize({ width: 320, height: 640 })
  await ouvrir(page, MONTE)
  await bouton(page, 'Donne-moi une mission').click()
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.addStyleTag({ content: 'html { font-size: 100% !important }' })
  await page.setViewportSize({ width: 740, height: 360 })
  const v = (await bouton(page, 'Lire à voix haute').boundingBox())!
  for (const e of await etapes(page).all()) {
    const b = (await e.boundingBox())!
    expect(b.x + b.width).toBeLessThanOrEqual(v.x)
  }
})

test('toutes les missions : deux étapes différentes n’ont jamais le même dessin', async ({ page }) => {
  await ouvrir(page, MONTE)
  await bouton(page, 'Donne-moi une mission').click()
  const vues = new Map<string, string>()
  for (let i = 0; i < 12; i++) {
    for (const [texte, dessin] of await etapes(page).evaluateAll((b) => b.map((x) => [x.querySelector('.mission-texte')!.textContent!, x.querySelector('.mission-images')!.innerHTML]))) {
      expect(vues.get(dessin!) ?? texte).toBe(texte)
      vues.set(dessin!, texte!)
    }
    await page.waitForTimeout(500)
    await bouton(page, 'Une autre mission').click()
  }
  expect(vues.size).toBeGreaterThan(5)
})

test('jeu tranquille : au bout du guide, mission et rangement s’offrent, sans marquer le circuit monté', async ({ page }) => {
  await tranquille(page)
  await ouvrir(page, { ...ETAT, favoris: [{ circuit: CIRCUIT, ajoute: 1 }] })
  await expect(page.locator('.apres-montage')).toHaveCount(0)
  await bouton(page, 'Monter ce circuit').click()
  await passerLePlateau(page)
  for (let i = 0; i < 12; i++) {
    await expect(page.locator('.rang')).toHaveText(`Pièce ${i + 1} sur 12`)
    await expect(page.locator('.apres-montage')).toHaveCount(0)
    await bouton(page, i === 11 ? 'Je ne la trouve pas' : 'Pièce posée').click()
  }
  await expect(page.getByRole('heading', { name: /^Circuit terminé/ })).toBeVisible()
  // Arrivés sous le doigt qui disait la dernière pièce, les choix attendent un instant ; ils viennent sous la sortie.
  await expect(page.locator('.apres-montage button')).toHaveText(['Donne-moi une mission', /^Transforme-le$/, 'Ranger les pièces', 'On arrête'])
  const etat = await garde(page)
  expect(etat.rangement.manque).toEqual({ 'droite-courte': 1 })
  expect(etat.favoris.map((f: { monte?: object }) => f.monte)).toEqual([undefined])

  await bouton(page, 'Ranger les pièces').click()
  await expect(page.locator('.rangement-nom')).toHaveText(['2\u00a0droites longues', '1\u00a0droite courte', '8\u00a0grandes courbes', '1\u00a0gare'])
  await page.locator('.rangement-liste button').first().click()
  await page.goBack()
  await expect(bouton(page, 'Reprendre le rangement')).toBeVisible()

  // La fiche les propose encore, plus tard ; la mission finit sans étoile.
  await page.reload()
  await bouton(page, 'Donne-moi une mission').click()
  for (let i = 0; i < 4; i++) await etapes(page).nth(i).click()
  await expect(fin(page)).toHaveText('La mission est finie.')
  const etoile = await page.evaluate(() => document.querySelector('.mission-fin .icone path')!.getAttribute('d')!.startsWith('M12 3l2.7'))
  expect(etoile).toBe(false)
  await bouton(page, 'Retour au circuit').click()

  // Tout est rangé : la suite s'en va, et la fiche se rouvre par le haut, sur son titre.
  // Petit écran : la fin du rangement a fait défiler la page.
  await page.setViewportSize({ width: 320, height: 480 })
  await bouton(page, 'Reprendre le rangement').click()
  for (const i of [1, 2, 3]) await page.locator('.rangement-liste button').nth(i).click()
  await bouton(page, 'C’est fini').click()
  await expect(page.locator('.apres-montage')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1, name: 'Mon ovale' })).toBeFocused()
  await expect(page.getByRole('heading', { level: 1, name: 'Mon ovale' })).toBeInViewport()
})

test('jeu tranquille : revenu en arrière au bout du guide, le circuit n’est plus à ranger', async ({ page }) => {
  await tranquille(page)
  await ouvrir(page, { ...ETAT, favoris: [{ circuit: CIRCUIT, ajoute: 1 }] })
  await bouton(page, 'Monter ce circuit').click()
  await passerLePlateau(page)
  for (let i = 0; i < 12; i++) {
    await expect(page.locator('.rang')).toHaveText(`Pièce ${i + 1} sur 12`)
    await bouton(page, 'Pièce posée').click()
  }
  await expect(page.locator('.apres-montage')).toBeVisible()
  expect((await garde(page)).rangement).not.toBeNull()
  await page.waitForTimeout(1200)
  await bouton(page, 'Revenir d’une pièce').click()
  await expect(page.locator('.rang')).toHaveText('Pièce 12 sur 12')
  await expect.poll(async () => (await garde(page)).rangement).toBeNull()
})

test('jeu tranquille : des rails échangés au guide sont ceux qu’on range', async ({ page }) => {
  await tranquille(page)
  await ouvrir(page, { inventaire: { ...CAISSE, 'courbe-petite': 2 }, favoris: [{ circuit: CIRCUIT, ajoute: 1 }] })
  await bouton(page, 'Monter ce circuit').click()
  await passerLePlateau(page)
  await bouton(page, 'Je ne la trouve pas').click()
  await page.waitForTimeout(500)
  await bouton(page, 'J’échange').click()
  for (let i = 0; i < 13; i++) {
    await expect(page.locator('.rang')).toHaveText(`Pièce ${i + 1} sur 13`)
    await bouton(page, 'Pièce posée').click()
  }
  await bouton(page, 'Ranger les pièces').click()
  await expect(page.locator('.rangement-nom')).toHaveText(['2\u00a0droites longues', '2\u00a0droites courtes', '7\u00a0grandes courbes', '2\u00a0petites courbes'])
})
