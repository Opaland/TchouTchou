import { arriver, jeNeLaTrouvePas, passerLePlateau } from './entree'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { franchirLaPorte } from './porte'
import { semerAuPremierChargement } from './memoire'

/** Ce que les quatre relectures du lot « Idées variées » ont trouvé : chaque parcours a été vu rouge sans sa correction. */

const G = { piece: 'courbe-grande', sens: 1 }
const L = { piece: 'droite-longue' }
const COFFRET_50 = { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 2, pilier: 2 }
const CAISSE_480 = { 'courbe-grande': 160, 'courbe-petite': 100, 'droite-longue': 100, 'droite-courte': 100, rampe: 20, pilier: 20 }

async function semer(page: Page, state: Record<string, unknown>) {
  // Les données sont là avant le premier chargement : l'application s'ouvre sur les idées de cette caisse, une seule recherche est lancée.
  await semerAuPremierChargement(page, state)
  await page.goto('/')
}

async function idees(page: Page) {
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  // Une caisse vide donnerait aussi six idées, celles du coffret d'essai : on vérifie que ce sont bien celles de la caisse semée.
  await expect(page.locator('.chapo')).toContainText('rails de votre caisse')
}

const signatures = (page: Page) => page.locator('.idee').evaluateAll((cartes) => cartes.map((c) => c.getAttribute('data-signature') ?? ''))
const memoire = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.dejaVus as string[])

/**
 * Lot suivant. Pendant le calcul la liste quitte l'écran : on marque une carte du lot
 * affiché et on attend qu'elle ait disparu, même si le nouveau lot ouvre par le même circuit.
 */
async function suivant(page: Page) {
  await page.locator('.idee').first().evaluate((carte) => carte.setAttribute('data-ancien-lot', ''))
  await page.getByRole('button', { name: /idées$/ }).click()
  await expect(page.locator('.idee[data-ancien-lot]')).toHaveCount(0)
  await expect(page.locator('.idee')).toHaveCount(6)
}

async function finirLeGuide(page: Page, ...manquantes: number[]) {
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  for (let i = 0; i < 8; i++) {
    const bouton = page.getByRole('button', { name: 'Pièce posée' })
    await expect(page.locator('.rang')).toHaveText(`Pièce ${i + 1} sur 8`)
    if (manquantes.includes(i)) {
      // Le guide ignore un appui trop rapproché du précédent.
      await page.waitForTimeout(500)
      await jeNeLaTrouvePas(page)
      await expect(page.locator('.rang').filter({ hasText: `Pièce ${i + 1} sur 8` })).toHaveCount(0)
      continue
    }
    // Le guide ignore un second appui trop rapproché, et le montre : on attend que le bouton se rallume.
    await expect(bouton).not.toHaveAttribute('aria-disabled')
    await bouton.click()
    await expect(page.locator('.rang').filter({ hasText: `Pièce ${i + 1} sur 8` })).toHaveCount(0)
  }
  await expect(page.getByRole('heading', { name: /Circuit terminé/ })).toBeVisible()
}

/**
 * « On l'a monté ! » au bout du guide : lui aussi attend la fin du délai de double appui. On attend qu'il se rallume :
 * devant un bouton éteint, le robot fait défiler la page tout seul entre deux essais, et la place mesurée avant ne vaut plus.
 */
async function planter(page: Page) {
  const drapeau = page.locator('.bouton.monte')
  await expect(drapeau).not.toHaveAttribute('aria-disabled')
  await drapeau.click()
  await expect(drapeau).toHaveAttribute('aria-disabled', 'true')
}

/** « Retour au circuit » n'obéit pas dans la demi-seconde qui suit « On l'a monté ! » : on insiste. */
async function sortir(page: Page) {
  await expect(async () => {
    await page.getByRole('button', { name: 'Retour au circuit' }).click({ timeout: 1000 })
    await expect(page.getByRole('button', { name: 'Retour aux circuits' })).toBeVisible({ timeout: 300 })
  }).toPass()
}

/** Les espaces ordinaires là où le français en veut une insécable, dans tout ce qui est écrit à l'écran. */
function espacesFautives(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const fautes: string[] = []
    const lecteur = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = lecteur.nextNode(); n; n = lecteur.nextNode()) {
      // La phrase entière, même quand un nombre y est glissé à part.
      const texte = n.textContent?.trim() ? (n.parentElement?.textContent ?? '') : ''
      if (/ [!?:;»]|« |\d (cm|m|rails?|fois|pièces?|piliers?)(?![\p{L}\d])|n° \d/u.test(texte) && !fautes.includes(texte)) fautes.push(texte)
    }
    return fautes
  })
}

test('un chiffre tapé puis effacé dans « Largeur », ou la même mesure retapée, ne fait pas oublier les circuits déjà montrés', async ({ page }) => {
  await semer(page, { inventaire: COFFRET_50 })
  await idees(page)
  const vus = await signatures(page)
  await suivant(page)
  vus.push(...(await signatures(page)))
  expect(await memoire(page)).toHaveLength(12)

  // Le « 2 » de « 200 », puis on se ravise : rien n'a changé, ni le lot ni la mémoire.
  const largeur = page.getByLabel('Largeur', { exact: true })
  const longueur = page.getByLabel('Longueur', { exact: true })
  await page.getByRole('button', { name: 'Dessiner ma pièce' }).click()
  await largeur.pressSequentially('2')
  await expect(largeur).toHaveValue('2')
  await largeur.press('Backspace')
  await expect(largeur).toHaveValue('')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  expect(await signatures(page)).toEqual(vus.slice(6))
  expect(await memoire(page)).toHaveLength(12)

  await suivant(page)
  expect((await signatures(page)).filter((cle) => vus.includes(cle))).toEqual([])
  // Une vraie pièce, elle, change la question : la mémoire repart.
  await page.getByRole('button', { name: 'Dessiner ma pièce' }).click()
  await largeur.pressSequentially('150')
  await longueur.pressSequentially('150')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  expect(await memoire(page)).toHaveLength(6)

  // Retaper la même mesure, touche par touche, n'est pas un changement : ni le lot ni la mémoire ne bougent.
  await suivant(page)
  const lot = await signatures(page)
  const retenus = await memoire(page)
  expect(retenus).toHaveLength(12)
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await largeur.fill('')
  await largeur.pressSequentially('150')
  await expect(largeur).toHaveValue('150')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  expect(await signatures(page)).toEqual(lot)
  expect(await memoire(page)).toEqual(retenus)
  // Un mur déplacé pour de bon, lui, fait repartir de zéro.
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await largeur.fill('')
  await largeur.pressSequentially('160')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  expect(await memoire(page)).toHaveLength(6)
})

test('dans « Ma pièce », effacer un chiffre puis le retaper ne fait rien oublier, même quand ce qui reste est une mesure ; un meuble ajouté puis retiré non plus', async ({ page }) => {
  await semer(page, { inventaire: COFFRET_50, piece: { largeur: 3000, profondeur: 2500, meubles: [] } })
  await idees(page)
  await suivant(page)
  const lot = await signatures(page)
  const retenus = await memoire(page)
  expect(retenus).toHaveLength(12)

  // « 300 » dont on efface le zéro : « 30 » est une mesure, la pièce fait un instant 30 cm de large.
  const largeur = page.getByLabel('Largeur', { exact: true })
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await expect(largeur).toHaveValue('300')
  await largeur.press('End')
  await largeur.press('Backspace')
  await expect(largeur).toHaveValue('30')
  await largeur.pressSequentially('0')
  await expect(largeur).toHaveValue('300')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  expect(await signatures(page)).toEqual(lot)
  expect(await memoire(page)).toEqual(retenus)

  // Un meuble posé par erreur puis retiré : la pièce est la même qu'en entrant.
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await page.getByRole('button', { name: 'Ajouter : Autre' }).click()
  await page.getByRole('button', { name: 'Retirer ce meuble' }).click()
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  expect(await signatures(page)).toEqual(lot)
  expect(await memoire(page)).toEqual(retenus)

  // Sortir avec la pièce de 30 cm, c'est un vrai changement : y revenir plus tard repart de zéro.
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await largeur.press('End')
  await largeur.press('Backspace')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.getByText('Aucun circuit ne tient dans cette pièce')).toBeVisible()
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await largeur.press('End')
  await largeur.pressSequentially('0')
  await expect(largeur).toHaveValue('300')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  expect(await memoire(page)).toHaveLength(6)
})

test('la pièce effacée puis remise aussitôt retrouve son lot, et la recherche lancée entre-temps ne vient pas le remplacer', async ({ page }) => {
  const salon = { largeur: 3000, profondeur: 2500, meubles: [{ id: 'm1', genre: 'canape', x: 0, y: 0, largeur: 2000, profondeur: 900 }] }
  await semer(page, { inventaire: CAISSE_480, piece: salon })
  await idees(page)
  const lot = await signatures(page)
  const retenus = await memoire(page)
  expect(retenus).toHaveLength(6)
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await page.getByRole('button', { name: 'Effacer la pièce' }).click()
  // « Voir les circuits » lance la recherche pour la pièce effacée ; on se ravise avant qu'elle ait répondu.
  await page.evaluate(async () => {
    const bouton = (nom: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === nom)
    bouton('Voir les circuits')!.click()
    while (!bouton('Remettre la pièce effacée')) await new Promise((suite) => requestAnimationFrame(suite))
    bouton('Remettre la pièce effacée')!.click()
  })
  await expect(page.getByRole('button', { name: 'Modifier ma pièce' })).toBeVisible()
  await expect(page.locator('.idee')).toHaveCount(6)
  expect(await signatures(page)).toEqual(lot)
  // Le temps qu'aurait mis la recherche abandonnée : rien ne vient remplacer le lot, rien n'est compté en plus.
  await page.waitForTimeout(2500)
  expect(await signatures(page)).toEqual(lot)
  expect(await memoire(page)).toEqual(retenus)
  await expect(page.locator('.idee .plan-piece [data-meuble]').first()).toBeVisible()
})

test('boîte pleine : « Garder » sur une idée le dit sur la carte touchée, à l’écran', async ({ page }) => {
  const favoris = Array.from({ length: 200 }, (_, i) => ({ circuit: { id: `c${i}`, nom: `Circuit ${i}`, elements: [...Array(8).fill(G), ...Array(i + 1).fill(L)] }, ajoute: i }))
  await semer(page, { favoris, inventaire: COFFRET_50 })
  await idees(page)
  const avis = page.locator('.idee .plein')
  await expect(avis).toHaveCount(6)
  for (const a of await avis.all()) await expect(a).toBeHidden()
  const carte = page.locator('.idee').nth(1)
  await carte.getByRole('button', { name: /^Garder le circuit/ }).click()
  await expect(carte.getByRole('status')).toHaveText('La boîte est pleine : 200 circuits gardés. Enlevez-en un dans « Mes circuits » pour garder celui-ci.')
  await expect(carte.getByRole('status')).toBeInViewport({ ratio: 1 })
  await expect(carte.getByRole('button', { name: /^Garder le circuit/ })).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.idee .plein:visible')).toHaveCount(1)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.favoris.length)).toBe(200)
  // Un nouveau lot : l'avis s'en va avec la carte.
  await suivant(page)
  await expect(page.locator('.idee .plein:visible')).toHaveCount(0)
})

test.describe('le calcul à part', () => {
  test.beforeEach(async ({ page }) => {
    // On compte les ouvriers lancés et arrêtés, on garde ce qui leur est demandé, et on peut retenir leur réponse.
    await page.addInitScript(() => {
      const Vrai = window.Worker
      const journal = { lances: 0, arretes: 0, demandes: [] as unknown[], retard: 0 }
      ;(window as unknown as { journal: typeof journal }).journal = journal
      window.Worker = class extends Vrai {
        constructor(url: string | URL, options?: WorkerOptions) {
          super(url, options)
          journal.lances++
          ;(window as unknown as { dernierOuvrier: Worker }).dernierOuvrier = this
        }
        postMessage(message: unknown) {
          journal.demandes.push(message)
          if (journal.retard > 0) setTimeout(() => super.postMessage(message), journal.retard)
          else super.postMessage(message)
        }
        terminate() {
          journal.arretes++
          super.terminate()
        }
      }
    })
  })
  type Journal = { lances: number; arretes: number; demandes: Array<{ options: { recentes?: string[]; dejaVus?: string[] } }>; retard: number }
  const journal = (page: Page) => page.evaluate(() => (window as unknown as { journal: Journal }).journal)
  const retarder = (page: Page, ms: number) => page.evaluate((r) => void ((window as unknown as { journal: Journal }).journal.retard = r), ms)

  test('l’écran lui passe les formes des derniers lots et les circuits déjà montrés', async ({ page }) => {
    await semer(page, { inventaire: COFFRET_50 })
    await idees(page)
    const familles = await page.locator('.idee').evaluateAll((cartes) => cartes.map((c) => c.getAttribute('data-famille')))
    const premier = await signatures(page)
    await suivant(page)
    const { demandes } = await journal(page)
    expect(demandes).toHaveLength(2)
    expect(demandes[0]!.options.recentes).toEqual([])
    expect([...demandes[1]!.options.recentes!].sort()).toEqual([...familles].sort())
    expect([...demandes[1]!.options.dejaVus!].sort()).toEqual([...premier].sort())
  })

  test('quitter les idées pendant un calcul l’arrête : il ne répond pas plus tard à une caisse qui a changé', async ({ page }) => {
    await semer(page, { inventaire: COFFRET_50 })
    await idees(page)
    const avant = await memoire(page)
    await retarder(page, 1500)
    await page.getByRole('button', { name: 'D’autres idées' }).click()
    await expect(page.getByText('On essaie des centaines de circuits…')).toBeVisible()
    await page.getByRole('button', { name: 'Mes rails' }).click()
    expect(await journal(page)).toMatchObject({ lances: 1, arretes: 1 })
    // La réponse retenue n'arrive jamais : rien n'est noté comme montré.
    await page.waitForTimeout(1800)
    expect(await memoire(page)).toEqual(avant)
    // De retour, un ouvrier neuf répond.
    await retarder(page, 0)
    await idees(page)
    expect(await journal(page)).toMatchObject({ lances: 2, arretes: 1 })
  })

  test('une demande dépassée est arrêtée, sa réponse ne s’affiche pas', async ({ page }) => {
    await semer(page, { inventaire: COFFRET_50, piece: { largeur: 1000, profondeur: 1000, meubles: [] } })
    await idees(page)
    await retarder(page, 1500)
    await page.getByRole('button', { name: 'D’autres idées' }).click()
    await expect(page.getByText('On essaie des centaines de circuits…')).toBeVisible()
    // La pièce change pendant le calcul : la première demande ne sert plus.
    await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
    expect(await journal(page)).toMatchObject({ lances: 1, arretes: 1 })
    await page.getByLabel('Longueur', { exact: true }).press('End')
    await page.getByLabel('Longueur', { exact: true }).pressSequentially('0')
    await page.getByRole('button', { name: 'Voir les circuits' }).click()
    // Une réponse à l'ancienne demande arrive quand même, vide : l'écran attend toujours la bonne.
    await expect.poll(async () => (await journal(page)).demandes.length).toBe(3)
    await page.evaluate(() => {
      const w = window as unknown as { dernierOuvrier: Worker; journal: { demandes: Array<{ numero: number }> } }
      const numero = w.journal.demandes[w.journal.demandes.length - 1]!.numero - 1
      w.dernierOuvrier.dispatchEvent(new MessageEvent('message', { data: { numero, resultat: [] } }))
    })
    await page.waitForTimeout(200)
    await expect(page.getByText('On essaie des centaines de circuits…')).toBeVisible()
    await expect(page.getByText('Aucun circuit ne tient dans cette pièce')).toHaveCount(0)
    await expect(page.locator('.idee')).toHaveCount(6)
    const j = await journal(page)
    expect(j.arretes).toBe(1)
    expect(j.lances).toBe(2)
    // Le lot affiché répond à la nouvelle pièce, longue de 10 m : un circuit au moins dépasse l'ancienne, d'un mètre.
    const cotes = (await page.locator('.idee .mesures-idee').allTextContents()).map((texte) => texte.match(/(\d+)\s×\s(\d+)\scm une fois posé/)!.slice(1).map(Number))
    expect(cotes.filter(([l, p]) => Math.max(l!, p!) >= 110)).not.toHaveLength(0)
  })
})

test('les idées ouvrent par le grand circuit, et le même dessin a le même trait dans « Mes circuits »', async ({ page }) => {
  // Le deuxième tirage donne deux grands circuits : le premier du lot, et un témoin de plus de cent rails.
  await semer(page, { inventaire: CAISSE_480, graine: 2 })
  await idees(page)
  const rails = (await page.locator('.idee .resume p:not(.niveau)').allTextContents()).map((t) => Number(/^(\d+)\srails/.exec(t)![1]))
  expect(rails[0]).toBe(Math.max(...rails))
  expect(rails[0]).toBeGreaterThan(240)
  /** Épaisseur de la voie à l'écran, en pixels. */
  const trait = (carte: Locator) =>
    carte.locator('svg.plan').evaluate((svg: SVGSVGElement) => {
      const voie = [...svg.querySelectorAll<SVGGeometryElement>('path, line, polyline')].reduce((a, b) => (parseFloat(getComputedStyle(a).strokeWidth) >= parseFloat(getComputedStyle(b).strokeWidth) ? a : b))
      return parseFloat(getComputedStyle(voie).strokeWidth) * (svg.getBoundingClientRect().width / svg.viewBox.baseVal.width)
    })
  /** La même épaisseur, en millimètres du dessin : 45 pour une voie à l'échelle, davantage quand le plancher joue. */
  const enMillimetres = (carte: Locator) =>
    carte.locator('svg.plan').evaluate((svg: SVGSVGElement) => Math.max(...[...svg.querySelectorAll<SVGGeometryElement>('path, line, polyline')].map((e) => parseFloat(getComputedStyle(e).strokeWidth))))
  const grande = page.locator('.idee').first()
  // Un circuit de 4 m sur une vignette : la voie est épaissie pour rester un trait qu'on voit.
  expect(await trait(grande)).toBeGreaterThan(2.5)
  expect(await enMillimetres(grande)).toBeGreaterThan(55)
  // La première carte est en vedette, plus grande que les autres : le témoin est le plus grand des circuits suivants,
  // assez grand pour que le plancher y joue aussi, et de la même taille dans les deux écrans.
  const rang = rails.indexOf(Math.max(...rails.slice(1)), 1)
  expect(rails[rang]).toBeGreaterThan(100)
  const temoin = page.locator('.idee').nth(rang)
  const traitTemoin = await trait(temoin)
  expect(await enMillimetres(temoin)).toBeGreaterThan(48)
  await temoin.getByRole('button', { name: /^Garder le circuit/ }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(1)
  expect(await trait(page.locator('.idee').first())).toBeCloseTo(traitTemoin, 1)
})

test('les espaces du français tiennent : pas de « ! », de « cm » ni de guillemet seul en bout de ligne', async ({ page }) => {
  const rond = { circuit: { id: 'rond', nom: 'Rond', elements: Array(8).fill(G) }, ajoute: 1, monte: { dernier: new Date(new Date().setDate(new Date().getDate() - 1)).setHours(12, 0, 0, 0), fois: 7 } }
  await semer(page, { inventaire: { 'courbe-grande': 8, 'droite-longue': 2, 'droite-courte': 2, rampe: 2, pilier: 2 }, favoris: [rond] })
  expect(await espacesFautives(page), 'Mes rails').toEqual([])
  await idees(page)
  await suivant(page)
  await expect(page.locator('.page > .note')).toBeVisible()
  expect(await espacesFautives(page), 'Idées').toEqual([])
  await page.getByRole('button', { name: 'Dessiner ma pièce' }).click()
  await page.getByLabel('Largeur', { exact: true }).pressSequentially('2')
  await expect(page.locator('.taille-piece .note')).toBeVisible()
  expect(await espacesFautives(page), 'Ma pièce, saisie en cours').toEqual([])
  await page.getByLabel('Largeur', { exact: true }).press('Backspace')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(1)
  expect(await espacesFautives(page), 'Mes circuits').toEqual([])
  await page.getByRole('button', { name: 'Ouvrir le circuit Rond' }).click()
  await page.locator('.bouton.monte').click()
  await expect(page.locator('.fete strong')).toBeVisible()
  expect(await espacesFautives(page), 'Fiche et fête').toEqual([])
  await finirLeGuide(page, 3)
  expect(await espacesFautives(page), 'Fin du guide, une pièce en moins').toEqual([])
  await planter(page)
  await expect(page.locator('.fete .rappel')).toBeVisible()
  expect(await espacesFautives(page), 'Fête au bout du guide').toEqual([])
  await sortir(page)
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Réglages' }).click()
  await franchirLaPorte(page)
  expect(await espacesFautives(page), 'Réglages').toEqual([])
})

test('au bout du guide avec des pièces en moins, sur un téléphone : la fête remplace le bilan, et rien ne bouge quand tout était déjà à l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await semer(page, { inventaire: COFFRET_50 })
  await idees(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await finirLeGuide(page, 3, 5)
  // À l'enfant, on dit « tu » ; au parent qui corrige la caisse, « vous ».
  await expect(page.locator('.bilan > .avis').filter({ hasText: 'il manque 2 pièces' })).toContainText('Corrigez la caisse dans « Mes rails »')
  const drapeau = page.locator('.bouton.monte')
  const cadre = page.locator('.bilan > .avis')
  // Le bouton au milieu de l'écran, comme après un coup de pouce : la sortie est déjà à l'écran.
  await drapeau.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await expect(page.getByRole('button', { name: 'Retour au circuit' })).toBeInViewport({ ratio: 1 })
  // Safari ne retient pas la page quand un cadre grandit au-dessus du doigt : on fait comme lui.
  // La page reste calée sur la sortie, le bouton ne bouge donc pas.
  await page.addStyleTag({ content: '* { overflow-anchor: none !important; }' })
  const avant = (await drapeau.boundingBox())!
  const hauteurDuBilan = (await cadre.boundingBox())!.height
  await planter(page)
  const fete = page.locator('.fete')
  await expect(fete.locator('strong')).toHaveText('Bravo, tu l’as monté !')
  // La fête n'a pas la hauteur du bilan : si la page ne se calait pas sur la sortie, le bouton aurait bougé d'autant.
  expect(Math.abs((await fete.boundingBox())!.height - hauteurDuBilan)).toBeGreaterThan(10)
  // Le bouton est resté sous le doigt, au pixel près.
  const apres = (await drapeau.boundingBox())!
  expect(Math.abs(apres.y - avant.y)).toBeLessThanOrEqual(1)
  expect(Math.abs(apres.x - avant.x)).toBeLessThanOrEqual(1)
  // Tout tient à l'écran : la fête, de quoi se rattraper, le bouton et la sortie.
  await expect(fete).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Annuler' })).toBeInViewport({ ratio: 1 })
  await expect(drapeau).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Retour au circuit' })).toBeInViewport({ ratio: 1 })
  // Une seule voix : l'alerte rouge n'est plus sous le bravo, les pièces manquantes sont rappelées dans la fête.
  await expect(page.getByRole('heading', { name: /Circuit terminé/ })).toHaveCount(0)
  await expect(page.locator('.bilan .alerte')).toHaveCount(0)
  await expect(fete.locator('.rappel')).toHaveText('Il manquait 2 pièces : grande courbe × 2. Les trous restent entourés sur le plan. Corrigez la caisse dans « Mes rails ».')
  // On se ravise : le cadre garde sa taille, rien n'a bougé non plus.
  // « Annuler » n'obéit pas tout de suite (un doigt qui tape deux fois) ; appuyer trop tôt ferait défiler la page au robot.
  await page.waitForTimeout(900)
  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect(fete.locator('strong')).toHaveText('C’est annulé.')
  await expect(drapeau).not.toHaveAttribute('aria-disabled')
  await expect(fete.locator('.rappel')).toBeVisible()
  expect(Math.abs((await drapeau.boundingBox())!.y - avant.y)).toBeLessThanOrEqual(1)
})

test('au bout du guide, le bouton tout en bas de l’écran : la page défile pour montrer la sortie, un doigt qui tape deux fois ne quitte pas le guide', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await semer(page, { inventaire: COFFRET_50 })
  await idees(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await finirLeGuide(page, 3, 5)
  const drapeau = page.locator('.bouton.monte')
  const sortie = page.getByRole('button', { name: 'Retour au circuit' })
  // Le bouton au ras du bas de l'écran : la sortie est encore dessous, hors de vue.
  await drapeau.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().bottom - window.innerHeight + 4))
  await expect(sortie).not.toBeInViewport()
  // Le délai du dernier « Pièce posée » est passé.
  await page.waitForTimeout(1100)
  // Un doigt qui tape deux fois : le second appui, un dixième de seconde plus tard, tombe sur ce qui
  // est venu dessous. Tout se joue dans la page, pour que l'écart ne dépende pas de la machine.
  const sousLeDoigt = await page.evaluate(async () => {
    const bouton = (nom: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.replace(/\s+/g, ' ').trim() === nom)!
    const gros = bouton('On l’a monté !')
    const { left, top, width, height } = gros.getBoundingClientRect()
    gros.click()
    // Le temps que la fête s'affiche et que la page défile : deux images, bien avant la demi-seconde.
    for (let image = 0; image < 2; image++) await new Promise((r) => requestAnimationFrame(r))
    await new Promise((r) => setTimeout(r, 60))
    const dessous = document.elementFromPoint(left + width / 2, top + height / 2)?.closest('button')?.textContent?.replace(/\s+/g, ' ').trim()
    bouton('Retour au circuit').click()
    bouton('Revenir d’une pièce').click()
    return dessous
  })
  // La page a défilé : ce n'est plus le gros bouton qui est sous le doigt, et la sortie est à l'écran.
  expect(sousLeDoigt).not.toBe('On l’a monté !')
  await expect(drapeau).toHaveAttribute('aria-disabled', 'true')
  await expect(sortie).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('heading', { level: 1, name: /^On monte/ })).toBeVisible()
  await expect(page.locator('.fete strong')).toHaveText('Bravo, tu l’as monté !')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.favoris.map((f: { monte?: { fois: number } }) => f.monte?.fois))).toEqual([1])
  // Passé ce délai, la sortie obéit.
  await page.waitForTimeout(500)
  await sortie.click()
  await expect(page.getByRole('button', { name: 'Retour aux circuits' })).toBeVisible()
})

test('la fête : un drapeau planté, un train de trois voitures, six confettis qui ne tombent pas sur le train', async ({ page }) => {
  // Sur un téléphone, le train va presque au bout du cadre : c'est là que les confettis pourraient le toucher.
  await page.setViewportSize({ width: 390, height: 844 })
  await semer(page, { inventaire: COFFRET_50 })
  await idees(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'Plan', exact: true }).click()
  // Le petit train du plan arrêté : sinon la fête n’en fait pas passer un second (issue 708).
  await page.locator('.bouton-train').click()
  await page.locator('.bouton.monte').click()
  const fete = page.locator('.fete')
  await expect(fete.locator('.fanion svg')).toHaveCount(1)
  await expect(fete.locator('.convoi svg')).toHaveCount(3)
  await expect(fete.locator('.confetti')).toHaveCount(6)
  // Tout bouge, puis tout se pose dans le cadre.
  expect(await fete.locator('.convoi').evaluate((el) => getComputedStyle(el).animationName)).toBe('arrivee')
  expect(await fete.locator('.confetti').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('tombe')
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
  const cadre = (await fete.boundingBox())!
  const train = (await fete.locator('.convoi').boundingBox())!
  expect(train.x).toBeGreaterThanOrEqual(cadre.x)
  expect(train.x + train.width).toBeLessThanOrEqual(cadre.x + cadre.width)
  for (const confetti of await fete.locator('.confetti').all()) {
    const c = (await confetti.boundingBox())!
    expect(c.x).toBeGreaterThanOrEqual(cadre.x)
    expect(c.x + c.width).toBeLessThanOrEqual(cadre.x + cadre.width)
    const surLeTrain = c.x < train.x + train.width && c.x + c.width > train.x && c.y + c.height > train.y + train.height * 0.35
    expect(surLeTrain, `confetti en ${Math.round(c.x)}, ${Math.round(c.y)}`).toBe(false)
  }
  // « Annuler » range le décor.
  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect(fete.locator('.convoi')).toHaveCount(0)
  await expect(fete.locator('.confetti')).toHaveCount(0)
})

test('sans animation, la fête est là, posée', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await semer(page, { inventaire: COFFRET_50 })
  await idees(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.locator('.bouton.monte').click()
  const fete = page.locator('.fete')
  await expect(fete.locator('.convoi')).toBeVisible()
  await expect(fete.locator('.confetti')).toHaveCount(6)
  for (const morceau of ['.fanion', '.convoi', '.confetti']) {
    expect(await fete.locator(morceau).first().evaluate((el) => getComputedStyle(el).animationName), morceau).toBe('none')
  }
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})

test('dans le menu, le nom d’un wagon ne touche pas ses roues, même sur deux lignes', async ({ page }) => {
  for (const largeur of [390, 820, 1280]) {
    await page.setViewportSize({ width: largeur, height: 844 })
    await arriver(page)
    for (const onglet of ['Mes rails', 'Mes circuits']) {
      await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: onglet, exact: true }).click()
      const ecarts = await page.locator('.wagon').evaluateAll((wagons) =>
        wagons.map((w) => {
          const texte = document.createRange()
          texte.selectNodeContents(w)
          // Le bas de la dernière ligne : son milieu, plus une demi-hauteur de ligne.
          const bas = Math.max(...[...texte.getClientRects()].map((r) => (r.top + r.bottom) / 2 + parseFloat(getComputedStyle(w).lineHeight) / 2))
          const roue = getComputedStyle(w, '::before')
          const cadre = w.getBoundingClientRect()
          // Le haut de la roue, liseré compris, tel que le navigateur l'a placé dans le wagon.
          const hautDesRoues = cadre.top + parseFloat(roue.top)
          return Math.round((hautDesRoues - bas) * 10) / 10
        }),
      )
      expect(ecarts).toHaveLength(5)
      for (const ecart of ecarts) expect(ecart, `${largeur} px, onglet ${onglet} : ${ecarts.join()}`).toBeGreaterThanOrEqual(2)
    }
  }
})

test('en relief, un grand circuit remplit l’image au lieu de flotter au milieu', async ({ page }) => {
  // La 3D est calculée sans carte graphique dans le navigateur de test : sur une machine chargée,
  // la première image d'un circuit de cent rails et chaque capture se font attendre.
  test.setTimeout(120_000)
  await semer(page, { inventaire: CAISSE_480 })
  await idees(page)
  await page.locator('.idee').first().locator('.apercu').click()
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  // Les commandes posées sur la scène ont du jaune que la mesure prendrait pour du bois : on ne garde que la 3D.
  await page.addStyleTag({ content: '.scene .commandes, .scene .reglages-train { opacity: 0 }' })
  // Une vraie capture : c'est ce qui est peint qu'on mesure, pas le tampon du canevas.
  const mesurer = async () => {
    const image = (await page.locator('canvas').screenshot()).toString('base64')
    return page.evaluate(async (donnees) => {
      const img = new Image()
      img.src = `data:image/png;base64,${donnees}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const ctx = c.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      const { data } = ctx.getImageData(0, 0, img.width, img.height)
      // Le pays a ses couleurs chaudes, lui aussi (une montgolfière passe dans le ciel) : on ne regarde que
      // le long de la voie, autour du repère que la scène donne pour chaque rail.
      const toile = document.querySelector('canvas') as unknown as HTMLCanvasElement & { sonde: () => { reperes: [string, number, number][] } }
      const echelle = img.width / toile.clientWidth
      const rails = toile.sonde().reperes.filter(([niveau]) => ['sol', 'pente', 'haut'].includes(niveau)).map(([, x, y]) => [x * echelle, y * echelle] as const)
      // Deux repères qui se suivent sont à un rail l'un de l'autre : ce rayon couvre toute la voie entre eux.
      const rayon = Math.ceil(0.6 * Math.max(...rails.map(([x, y], k) => Math.hypot(x - rails[(k + 1) % rails.length]![0], y - rails[(k + 1) % rails.length]![1]))))
      const voie = new Uint8Array(img.width * img.height)
      for (const [cx, cy] of rails) {
        for (let y = Math.max(0, Math.floor(cy - rayon)); y <= Math.min(img.height - 1, Math.ceil(cy + rayon)); y++) {
          for (let x = Math.max(0, Math.floor(cx - rayon)); x <= Math.min(img.width - 1, Math.ceil(cx + rayon)); x++) {
            if (Math.hypot(x - cx, y - cy) <= rayon) voie[y * img.width + x] = 1
          }
        }
      }
      let [gauche, droite, haut, bas, bois] = [img.width, 0, img.height, 0, 0]
      for (let y = 0; y < img.height; y++) {
        for (let x = 0; x < img.width; x++) {
          const i = (y * img.width + x) * 4
          // La couleur du bois : chaude, bien plus rouge que bleue. Ni l'herbe, ni le ciel, ni les bulles blanches.
          if (voie[y * img.width + x] === 1 && data[i]! > 170 && data[i]! - data[i + 2]! > 55 && data[i + 1]! > 120) {
            bois++
            gauche = Math.min(gauche, x)
            droite = Math.max(droite, x)
            haut = Math.min(haut, y)
            bas = Math.max(bas, y)
          }
        }
      }
      return { large: (droite - gauche) / img.width, gauche: gauche / img.width, droite: droite / img.width, haut: haut / img.height, bas: bas / img.height, bois }
    }, image)
  }
  await expect.poll(async () => (await mesurer()).bois, { timeout: 10_000 }).toBeGreaterThan(500)
  const vue = await mesurer()
  expect(vue.large, JSON.stringify(vue)).toBeGreaterThan(0.6)
  // Et il est entier : aucun bord ne le coupe, le conseil du haut et le bouton du bas ne le couvrent pas.
  expect(vue.gauche).toBeGreaterThan(0.02)
  expect(vue.droite).toBeLessThan(0.98)
  // En haut et en bas, le cadrage laisse 5 % de l'image quand c'est la profondeur du circuit qui commande.
  expect(vue.haut).toBeGreaterThan(0.04)
  expect(vue.bas).toBeLessThan(0.96)
})
