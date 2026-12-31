import { expect, test, type Page } from '@playwright/test'
import { arriver } from './entree'
import { ecrireMemoire } from './memoire'

// Lot 135 : « Miroir », et le miroir essayé d'office quand un meuble gêne.

/** Un L aux deux bras inégaux, 127 × 107 cm, et le même en miroir. */
const EN_L = 'LLLLGGLLLGGLGGDDLGGLGG'
const RETOURNE = 'LLLLDDLLLDDLDDGGLDDLDD'
const CAISSE = { 'courbe-grande': 16, 'droite-longue': 14 }

const code = (page: Page) => page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('tchoutchou-v1')!).state
  const l = { 'courbe-grande': { 1: 'G', '-1': 'D' } as Record<string, string> }
  return s.favoris.map((f: { circuit: { elements: { piece: string; sens?: number }[] } }) => f.circuit.elements.map((e) => (e.piece === 'courbe-grande' ? l['courbe-grande'][String(e.sens ?? 1)] : 'L')).join(''))
})

async function ouvrir(page: Page, lettres: string, etat: object) {
  await arriver(page)
  await ecrireMemoire(page, { inventaire: CAISSE, ...etat })
  // Une vraie arrivée par le lien, pas un changement d'adresse dans la page déjà ouverte.
  await page.goto('about:blank')
  await page.goto(`/#circuit=${lettres}&nom=Le%20coude`)
  await expect(page.getByRole('heading', { level: 1, name: 'Le coude' })).toBeVisible()
}

test('« Miroir » retourne le plan et le circuit gardé ; un second appui le remet', async ({ page }) => {
  await ouvrir(page, EN_L, {})
  await expect.poll(() => code(page)).toEqual([EN_L])
  const bouton = page.getByRole('button', { name: 'Miroir' })
  expect((await bouton.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  await bouton.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.bloc-miroir [role=status]')).toContainText('Retourné')
  await expect.poll(() => code(page)).toEqual([RETOURNE])
  // Rien à ajouter à la caisse : les mêmes pièces.
  await expect(page.getByRole('heading', { name: /manque/ })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Le coude' })).toBeVisible()
  await expect.poll(() => code(page)).toEqual([RETOURNE])
  await bouton.click()
  await expect.poll(() => code(page)).toEqual([EN_L])
})

test('un rond n’a pas de bouton « Miroir »', async ({ page }) => {
  await ouvrir(page, 'GGGGGGGG', {})
  await expect(page.locator('.mesures-tour')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Miroir' })).toHaveCount(0)
})

test('un aiguillage ne se retourne pas : ce qui manquerait est dit avant, et compté après', async ({ page }) => {
  await ouvrir(page, 'YCGGGGYCGGGG', { inventaire: { 'courbe-grande': 8, 'droite-courte': 2, 'aiguillage-gauche': 2 } })
  await expect(page.locator('.bloc-miroir')).toContainText(/il faut 2\saiguillages à droite de plus/)
  await page.getByRole('button', { name: 'Miroir' }).click()
  await expect(page.getByRole('heading', { name: 'Il manque des pièces dans la caisse' })).toBeVisible()
  await expect(page.locator('.avis.alerte .liste-pieces')).toContainText('Aiguillage à droite')
})

test('dans la pièce, un meuble gêne : le miroir est essayé d’office et se prend d’un appui', async ({ page }) => {
  const piece = { largeur: 1290, profondeur: 1090, meubles: [{ id: 'm1', genre: 'meuble', x: 0, y: 940, largeur: 150, profondeur: 150 }] }
  await ouvrir(page, EN_L, { piece })
  const pose = page.locator('.fiche .pose')
  await expect(pose).toContainText('Retourné comme dans un miroir, il tient')
  await expect(pose.getByRole('img', { name: 'Le circuit Le coude, retourné, posé dans la pièce' })).toBeVisible()
  await pose.getByRole('button', { name: 'Le retourner' }).focus()
  await page.keyboard.press('Enter')
  await expect(pose).toContainText('Il tient tel quel.')
  await expect(pose.getByRole('heading', { name: 'Dans ma pièce' })).toBeFocused()
  await expect.poll(() => code(page)).toEqual([RETOURNE])
})

for (const [largeur, hauteur] of [[390, 844], [320, 568]] as const)
  test(`« Miroir » ne remonte pas la page à ${largeur} × ${hauteur} : le bouton, sa phrase, le plan et le focus restent là`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await ouvrir(page, EN_L, {})
    const bouton = page.getByRole('button', { name: 'Miroir' })
    // Le bouton tout en bas de l'écran : le plan se voit encore au-dessus, et la phrase n'a pas encore de place dessous.
    await bouton.evaluate((e) => e.scrollIntoView({ block: 'end' }))
    await bouton.focus()
    const avant = await page.evaluate(() => window.scrollY)
    expect(avant).toBeGreaterThan(50)
    await page.keyboard.press('Enter')
    const phrase = page.locator('.bloc-miroir [role=status]')
    await expect(phrase).toContainText('Retourné')
    await page.waitForTimeout(200)
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(avant)
    await expect(phrase).toBeInViewport({ ratio: 1 })
    await expect(bouton).toBeInViewport({ ratio: 1 })
    await expect(bouton).toBeFocused()
    await expect(page.getByRole('img', { name: 'Plan du circuit Le coude' })).toBeInViewport({ ratio: 0.2 })
  })

test('« Miroir » au milieu du montage : on reprend à la même pièce', async ({ page }) => {
  await ouvrir(page, EN_L, { montage: { circuit: EN_L, etape: 13, absentes: [2] } })
  await expect(page.getByRole('button', { name: /Reprendre le montage.*pièce 14 sur 22/ })).toBeVisible()
  await page.getByRole('button', { name: 'Miroir' }).click()
  await expect(page.locator('.bloc-miroir [role=status]')).toContainText('Retourné')
  await expect(page.getByRole('button', { name: /Reprendre le montage.*pièce 14 sur 22/ })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: /Reprendre le montage.*pièce 14 sur 22/ })).toBeVisible()
})
