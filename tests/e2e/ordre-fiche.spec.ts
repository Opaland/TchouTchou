import { expect, test, type Page } from '@playwright/test'
import { arriver } from './entree'
import { ecrireMemoire } from './memoire'

// L'ordre de la fiche : lancer, voir, sortir les pièces, puis jouer et comprendre. Sur la feuille imprimée, rien n'a changé.

const EN_L = 'LLLLGGLLLGGLGGDDLGGLGG'

async function ouvrir(page: Page, etat: object) {
  await arriver(page)
  await ecrireMemoire(page, etat)
  await page.goto('about:blank')
  await page.goto(`/#circuit=${EN_L}&nom=Le%20coude`)
  await expect(page.getByRole('heading', { level: 1, name: 'Le coude' })).toBeVisible()
}
const PIECE = { largeur: 3000, profondeur: 2500, meubles: [] }
/** Du haut en bas de la page, tel que c'est peint. */
const hauts = (page: Page, quoi: string[]) => page.evaluate((quoi) => quoi.map((q) => {
  const e = [...document.querySelectorAll<HTMLElement>('.fiche :is(h1, h2, button, summary, .tapis, .sous-vue)')].find((x) => x.offsetHeight > 0 && (q.startsWith('.') ? x.matches(q) : x.textContent!.replace(/\s/g, ' ').includes(q)))
  return e ? Math.round(e.getBoundingClientRect().top + window.scrollY) : -1
}), quoi)

test('les pièces à sortir viennent juste après l’action ; ce qui se joue et s’explique, après elles', async ({ page }) => {
  await ouvrir(page, { inventaire: { 'courbe-grande': 8, 'droite-longue': 14, 'courbe-petite': 16 }, piece: PIECE })
  await page.getByRole('button', { name: 'On l’a monté !' }).click()
  const ordre = [
    'Retour aux circuits', 'Le coude', 'Monter ce circuit', '.tapis', '.sous-vue', 'Miroir', 'Annuler', 'Et maintenant ?', 'Il manque des pièces', 'Les pièces à sortir', 'Dans ma pièce',
    'Pour jouer et comprendre', 'Jusqu’où va ton circuit ?', 'Pourquoi ça ferme ?', 'Image et coloriage', 'Ce qui reste dans la caisse',
    'Ne plus garder ce circuit', 'Renommer', 'Modifier ce circuit', 'Imprimer le plan', 'Envoyer ce circuit',
  ]
  const y = await hauts(page, ordre)
  expect(y.every((v) => v >= 0), JSON.stringify(y)).toBe(true)
  expect(y).toEqual([...y].sort((a, b) => a - b))
  // Une seule rangée d'actions, dans cet ordre.
  await expect(page.locator('.bloc-miroir .actions button')).toHaveText(['Miroir', /On l’a monté/])
  // « Décorer » est tout près de l'image, à côté du petit train.
  await expect(page.locator('.sous-vue').getByRole('button', { name: 'Décorer' })).toBeVisible()
  // Le clavier suit l'écran.
  const vus: string[] = []
  await page.getByRole('button', { name: 'Décorer' }).focus()
  for (let i = 0; i < 40; i++) {
    vus.push(await page.evaluate(() => document.activeElement!.textContent!.replace(/\s/g, ' ').trim()))
    await page.keyboard.press('Tab')
  }
  const rangs = ['Décorer', 'Miroir', 'Donne-moi une mission', 'Je les ai : les ajouter', 'Modifier ma pièce', 'Jusqu’où va ton circuit ?', 'Image et coloriage', 'Ne plus garder ce circuit', 'Modifier ce circuit'].map((t) => vus.findIndex((v) => v.includes(t)))
  expect(rangs.every((r) => r >= 0), vus.join(' | ')).toBe(true)
  expect(rangs).toEqual([...rangs].sort((a, b) => a - b))
})

test('au téléphone, « Les pièces à sortir » se trouve à moins d’un écran sous le plan', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await ouvrir(page, { inventaire: { 'courbe-grande': 16, 'droite-longue': 14 } })
  const [plan, sortir] = await hauts(page, ['.tapis', 'Les pièces à sortir'])
  expect(sortir! - plan!).toBeLessThan(844)
})

test('la feuille imprimée garde son ordre : le plan, la pièce, ce qui manque, la liste, puis le code', async ({ page }) => {
  await ouvrir(page, { inventaire: { 'courbe-grande': 8, 'droite-longue': 14 }, piece: PIECE })
  await page.emulateMedia({ media: 'print' })
  // Le plan numéroté ne se calcule qu'à l'impression : on l'attend avant de mesurer.
  await expect(page.locator('.plan-imprime')).toBeVisible()
  const y = await page.evaluate(() => ['h1', '.plan-imprime', '.pose', '.avis.alerte:has(.liste-pieces)', '.fiche > .liste-pieces', '.pied-impression'].map((q) => Math.round(document.querySelector(q)!.getBoundingClientRect().top)))
  expect(y).toEqual([...y].sort((a, b) => a - b))
  expect(new Set(y).size).toBe(y.length)
  for (const cache of ['.bloc-notes', '.jusquou', '.pourquoi', '.bloc-miroir']) await expect(page.locator(cache)).toBeHidden()
  await expect(page.getByText('Pour jouer et comprendre')).toBeHidden()
})
