import { expect, type Locator, type Page } from '@playwright/test'
import { caisses50 } from '../unit/caisses'
import { ecrireMemoire } from './memoire'

/**
 * L'application s'ouvre sur les idées. Les parcours qui commencent par remplir la caisse
 * passent d'abord par le wagon « Mes rails », comme le ferait un parent.
 * Quand un circuit ou l'atelier est ouvert, le menu est rangé : on reste où l'on est.
 */
async function versMesRails(page: Page) {
  // L'écran est peint avant de regarder si le menu est là : sans cela, un menu pas encore affiché passerait pour rangé.
  await page.locator('h1').first().waitFor()
  const wagon = page.locator('nav.train button', { hasText: 'Mes rails' })
  if ((await wagon.count()) > 0) await wagon.click()
}

/** Ouvre l'application et va à « Mes rails ». */
export async function arriver(page: Page) {
  await page.goto('/')
  await versMesRails(page)
}

/** Recharge la page et revient à « Mes rails ». */
export async function recharger(page: Page) {
  await page.reload()
  await versMesRails(page)
}

/** Ouvre l'application à « Mes rails » avec ces données déjà gardées. */
export async function arriverAvec(page: Page, etat: object) {
  await arriver(page)
  await ecrireMemoire(page, etat)
  await recharger(page)
}

/** Le même coffret ajouté `n` fois exprès : des appuis posés, assez espacés pour ne pas passer pour un doigt qui tapote. */
export async function ajouterCoffret(page: Page, nom: RegExp, n: number) {
  for (let i = 0; i < n; i++) {
    if (i > 0) await page.waitForTimeout(500)
    await page.getByRole('button', { name: nom }).click()
  }
}

/**
 * Une caisse bien garnie, sans passer par un coffret : seize grandes courbes, dix petites, dix droites de
 * chaque, un pont, ses piliers et un tunnel (`n` fois). Le contenu des coffrets peut changer, pas elle. La recherche repart du
 * premier tirage, sans circuits déjà vus : le lot est le même à chaque passage, « Le huit » compris.
 */
export async function remplirCaisse(page: Page, n = 1, retouches: Record<string, number> = {}) {
  await page.evaluate((inventaire) => {
    const garde = JSON.parse(localStorage.getItem('tchoutchou-v1') ?? '{"state":{},"version":0}')
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ ...garde, state: { ...garde.state, inventaire, graine: 1, dejaVus: [], recentes: [], lot: undefined } }))
  }, { ...caisses50(n), ...retouches })
  await recharger(page)
}

/** Un geste qui défait quelque chose : un appui l'arme, un second, posé plus tard, le fait. */
export async function deuxAppuis(bouton: Locator, appuyer: (b: { click(): Promise<void>; tap(): Promise<void> }) => Promise<void> = (b) => b.click()) {
  // Armé, le bouton change de mot : c'est le même élément qu'on touche une seconde fois.
  const cible = (await bouton.elementHandle())!
  await appuyer(cible)
  await bouton.page().waitForTimeout(500)
  await appuyer(cible)
}

/**
 * « Je ne la trouve pas », jusqu'au rail suivant : si la caisse a de quoi le remplacer, le guide
 * propose d'abord un échange, qu'on passe.
 */
export async function jeNeLaTrouvePas(page: Page) {
  await page.getByRole('button', { name: 'Je ne la trouve pas' }).click()
  const passer = page.getByRole('button', { name: 'Passer ce rail' })
  if ((await passer.count()) === 0) return
  await page.waitForTimeout(500)
  await passer.click()
}

/** Le guide qui commence demande d'abord le plateau (issue 63) : on dit qu'il est prêt. Un guide repris n'en parle pas. */
export async function passerLePlateau(page: Page) {
  const pret = page.getByRole('button', { name: 'Mon plateau est prêt' })
  await pret.or(page.locator('.montage .rang')).first().waitFor()
  if (!(await pret.isVisible())) return
  await pret.click()
  // « Pièce posée » reste éteint un instant après ce bouton : le second appui d'un doigt ne pose rien.
  await expect(page.getByRole('button', { name: 'Pièce posée' })).not.toHaveAttribute('aria-disabled')
}
