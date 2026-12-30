/**
 * Petits constats de « Mes rails », du comptage par photo, de « Demander à Claude » et de Réglages.
 * Aucun appel réel : la clé est fausse, et ce qui viendrait d'Anthropic est refusé.
 */
import { expect, test, type Locator, type Page } from '@playwright/test'
import { arriver, arriverAvec, recharger, remplirCaisse } from './entree'
import { ecrireMemoire } from './memoire'
import { ouvrirReglages } from './porte'

const CLE = 'sk-ant-essai-0123456789-abcdefghijklmnop'
const onglet = (page: Page, nom: string) => page.getByRole('navigation').getByRole('button', { name: nom })
const cleGardee = (page: Page) => page.evaluate(() => localStorage.getItem('tchoutchou-cle'))
const deCote = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

test.beforeEach(({ page }) => page.route('https://api.anthropic.com/**', (r) => r.abort()))

/** Tout ce qui se lit sur la page avec une espace ordinaire devant une ponctuation double, ou dans les guillemets. */
const fautives = (page: Page) =>
  page.evaluate(() => {
    const trouvees: string[] = []
    const marche = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT)
    while (marche.nextNode()) {
      const t = marche.currentNode.textContent!.replace(/\n\s*/g, ' ')
      const m = /.{0,20}(?: [!?:;»]|« ).{0,10}/.exec(t)
      if (m) trouvees.push(m[0])
    }
    return trouvees
  })

/** Le contraste mesuré entre deux couleurs « rgb(…) ». */
function contraste(a: string, b: string) {
  const lum = (c: string) => {
    const [r, v, bl] = c.match(/\d+/g)!.slice(0, 3).map((x) => {
      const n = Number(x) / 255
      return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r! + 0.7152 * v! + 0.0722 * bl!
  }
  const [clair, sombre] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (clair! + 0.05) / (sombre! + 0.05)
}
const couleurs = (l: Locator) => l.evaluate((e) => ({ texte: getComputedStyle(e).color, fond: getComputedStyle(e).backgroundColor }))

test('Réglages : liens au vert de la charte, espaces insécables, « Creative Commons 0 » d’un seul tenant', async ({ page }) => {
  await arriver(page)
  await ouvrirReglages(page)
  await page.locator('.sons summary').click()
  for (const lien of await page.locator('main a').all()) await expect(lien).toHaveCSS('color', 'rgb(31, 95, 74)')
  expect(await fautives(page)).toEqual([])
  const credits = await page.locator('.sons').evaluate((e) => e.textContent!)
  expect(credits).toContain('Creative Commons\u00a00')
  expect(credits).not.toContain('Creative Commons 0')
  // Un nom de fichier n'est pas un lien : le lien dit où il mène, et de quel son il parle.
  const lien = page.getByRole('link', { name: /Voir sur Freesound \(nouvel onglet\)\s:\sLe moteur de la locomotive diesel/ })
  await expect(lien).toHaveText('Voir sur Freesound (nouvel onglet)')
})

test('Réglages : un seul bouton rouge, et c’est la suite attendue', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: 'Compter avec des photos' }).click()
  await page.getByRole('button', { name: 'Saisir ma clé' }).click()
  await page.getByLabel(/Pour entrer/).waitFor()
  await ouvrirReglages(page)
  const rouges = page.locator('main .bouton.principal')
  await expect(rouges).toHaveCount(0)
  await page.getByLabel('Clé Anthropic', { exact: true }).pressSequentially(CLE)
  await expect(rouges).toHaveText(['Enregistrer la clé'])
  await page.getByRole('button', { name: 'Enregistrer la clé' }).click()
  await expect(rouges).toHaveText(['Reprendre le comptage'])
})

test('Réglages : la case « Se souvenir » agit tout de suite sur la clé déjà là', async ({ page }) => {
  await page.addInitScript((cle) => sessionStorage.getItem('deja') || (sessionStorage.setItem('deja', '1'), localStorage.setItem('tchoutchou-cle', cle)), CLE)
  await arriver(page)
  await ouvrirReglages(page)
  const caseSouvenir = page.getByLabel('Se souvenir de la clé sur cet appareil')
  await expect(page.locator('#cle-en-clair')).toContainText('en clair')
  await caseSouvenir.uncheck()
  expect(await cleGardee(page)).toBeNull()
  await expect(page.locator('#cle-retour')).toContainText('La clé n’est plus sur cet appareil')
  await expect(page.locator('#cle-etat')).toContainText('Une clé est en mémoire')
  await expect(page.locator('#cle-en-clair')).toContainText('Cochée, la clé est écrite en clair dans ce navigateur.')
  await caseSouvenir.check()
  expect(await cleGardee(page)).toBe(CLE)
  await expect(page.locator('#cle-etat')).toContainText('Une clé est enregistrée sur cet appareil.')
  // Une nouvelle clé est tapée : la case parle d'elle, l'ancienne n'est pas réécrite sans « Enregistrer ».
  await caseSouvenir.uncheck()
  await page.getByLabel('Clé Anthropic', { exact: true }).pressSequentially('sk-ant-autre')
  await caseSouvenir.check()
  expect(await cleGardee(page)).toBeNull()
})

test('Réglages : deux mesures fautives se disent ensemble, et corriger l’une garde la raison de l’autre', async ({ page }) => {
  await arriver(page)
  await ouvrirReglages(page)
  const taper = async (nom: RegExp, texte: string) => {
    await page.getByLabel(nom).press('ControlOrMeta+a')
    await page.getByLabel(nom).pressSequentially(texte)
  }
  await taper(/Droite longue/, '900')
  await taper(/Cercle de 8/, '2')
  await page.getByRole('button', { name: 'Enregistrer mes mesures' }).click()
  const refus = page.locator('.mesures .avis.alerte')
  await expect(refus).toContainText('Droite longue : la mesure doit être entre 8 et 40 cm. Cercle : la largeur doit être entre 20 et 90 cm.')
  await taper(/Droite longue/, '20')
  await expect(refus).not.toContainText('Droite longue')
  await expect(refus).toContainText('Cercle : la largeur')
  await expect(page.getByLabel(/Droite longue/)).toHaveAttribute('aria-invalid', 'false')
  await expect(page.getByLabel(/Cercle de 8/)).toHaveAttribute('aria-invalid', 'true')
})

test('comptage : sans clé, « Il manque une clé » vient avant les conseils ; les espaces tiennent', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: 'Compter avec des photos' }).click()
  await expect(page.getByRole('heading', { name: 'Il manque une clé' })).toBeVisible()
  await expect(page.locator('.conseils')).toHaveCount(0)
  expect(await fautives(page)).toEqual([])
})

test('comptage : la photo illisible se lit, la question payante aussi, et son lien se vise', async ({ page }) => {
  await page.addInitScript((cle) => localStorage.setItem('tchoutchou-cle', cle), CLE)
  await arriver(page)
  await page.getByRole('button', { name: 'Compter avec des photos' }).click()
  expect(await fautives(page)).toEqual([])
  await page.getByLabel('Choisir des photos').setInputFiles([
    { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('ceci n’est pas une image') },
    { name: 'b.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') },
  ])
  const cassee = page.locator('.cassee')
  await expect(cassee).toContainText('Photo 1 illisible')
  const c = await couleurs(cassee)
  expect(contraste(c.texte, c.fond)).toBeGreaterThan(4.5)
  expect(await fautives(page)).toEqual([])
  await page.getByRole('button', { name: 'Retirer la photo 1' }).click()
  await page.getByRole('button', { name: 'Envoyer et compter' }).click()
  await expect(page.locator('.envoi')).toBeVisible()
  expect(await fautives(page)).toEqual([])
  expect((await page.locator('.envoi a').boundingBox())!.height).toBeGreaterThanOrEqual(44)
})

/** Une relecture en attente, comme après une analyse réussie. */
async function relire(page: Page, vues: string[], remarques: string[]) {
  await arriver(page)
  await page.evaluate(
    ({ vues, remarques }) => {
      const quantites = Object.fromEntries(vues.map((id) => [id, 2]))
      const confiances = Object.fromEntries(vues.map((id) => [id, 'sure']))
      sessionStorage.setItem('tchoutchou-relecture', JSON.stringify({ resultat: { quantites, confiances, remarques }, quantites }))
    },
    { vues, remarques },
  )
  await recharger(page)
  await page.getByRole('button', { name: 'Relire le comptage' }).click()
}

test('relecture : les remarques repliées ont un chevron, les actions discrètes suivent la marge', async ({ page }) => {
  await relire(page, ['droite-longue'], ['a : b', 'c', 'd', 'e'])
  const chevron = () => page.locator('details.avis > summary').evaluate((e) => getComputedStyle(e, '::before').content)
  expect(await chevron()).toBe('"▸"')
  await page.getByText('4 remarques').click()
  await expect.poll(chevron).toBe('"▾"')
  const texte = await page.getByRole('button', { name: 'Remplacer la caisse…' }).evaluate((e) => {
    const r = document.createRange()
    r.selectNodeContents(e)
    return r.getBoundingClientRect().left
  })
  expect(texte - (await page.getByRole('heading', { level: 1 }).boundingBox())!.x).toBeLessThan(4)
  expect(await fautives(page)).toEqual([])
})

test('relecture : tout a été vu, aucun repli « (0) »', async ({ page }) => {
  const toutes = ['droite-longue', 'droite-courte', 'courbe-grande', 'courbe-petite', 'rampe', 'pilier', 'tunnel', 'gare', 'arbre', 'droite-240', 'droite-108', 'droite-72', 'droite-54-trous', 'droite-54-tenons', 'aiguillage-gauche', 'aiguillage-droit', 'aiguillage-y', 'aiguillage-y-boutons', 'passage-a-niveau', 'clochette-brio', 'pont-arcs', 'grand-pont', 'plaque-tournante']
  await relire(page, toutes, [])
  await expect(page.locator('.piece')).toHaveCount(toutes.length)
  await expect(page.locator('details.autres')).toHaveCount(0)
})

test('Mes rails : l’analyse perdue reste dite d’un rechargement à l’autre, jusqu’à « Compris »', async ({ page }) => {
  await arriver(page)
  await page.evaluate(() => sessionStorage.setItem('tchoutchou-envoi', '1'))
  const avis = page.getByText('Une analyse de photos était en cours')
  await recharger(page)
  await recharger(page)
  await expect(avis).toBeVisible()
  await page.getByRole('button', { name: 'Compris' }).click()
  await expect(avis).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await recharger(page)
  await expect(avis).toHaveCount(0)
})

test('Mes rails : un changement retrouvé à l’ouverture n’est plus « vient de changer »', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).click()
  await expect(page.locator('.annulation')).toContainText('La caisse vient de changer')
  await recharger(page)
  await expect(page.locator('.annulation')).toContainText('Dernier changement de la caisse')
  await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).click()
  await expect(page.locator('.annulation')).toContainText('La caisse vient de changer')
})

test('Mes rails : un texte collé ne compte que s’il contient un seul nombre', async ({ page }) => {
  await arriverAvec(page, { inventaire: { 'droite-longue': 4 } })
  const champ = page.getByLabel('Nombre de pièces : Droite longue')
  const coller = async (texte: string) => {
    await champ.click()
    await champ.evaluate((e, t) => {
      const donnees = new DataTransfer()
      donnees.setData('text', t)
      e.dispatchEvent(new ClipboardEvent('paste', { clipboardData: donnees, bubbles: true, cancelable: true }))
    }, texte)
  }
  await coller('Rails longs : 12')
  await expect(champ).toHaveValue('12')
  await expect(page.getByText('12 pièces dans la caisse')).toBeVisible()
  for (const texte of ['2 boîtes de 12', 'beaucoup', 'moins -3']) {
    await coller(texte)
    await expect(champ).toHaveValue('12')
  }
})

test('Mes rails : à 1280 px et à 820 px, les trois véhicules tiennent sur une ligne ; à 600 px, un par ligne', async ({ page }) => {
  await arriver(page)
  const lignes = async (width: number) => {
    await page.setViewportSize({ width, height: 900 })
    const hauts = await page.locator('.vehicule').evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().top)))
    expect(await deCote(page)).toBeLessThanOrEqual(0)
    return new Set(hauts).size
  }
  expect(await lignes(1280)).toBe(1)
  expect(await lignes(820)).toBe(1)
  expect(await lignes(600)).toBe(3)
})

test('Mes rails : écran tourné, la phrase du haut ne garde pas de blanc', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await arriver(page)
  await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).click()
  await page.setViewportSize({ width: 568, height: 320 })
  await expect.poll(() => page.locator('.page > .chapo').first().evaluate((e: HTMLElement) => e.style.minHeight)).toBe('')
})

test('Demander à Claude à 320 × 568 : le champ du nombre et ses boutons sont au-dessus du menu', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.addInitScript((cle) => localStorage.setItem('tchoutchou-cle', cle), CLE)
  await arriver(page)
  await remplirCaisse(page)
  await onglet(page, 'Idées').click()
  await page.getByText('Demander à Claude', { exact: true }).click()
  await page.getByLabel('Votre envie').pressSequentially('un pont')
  await page.getByRole('button', { name: 'Demander', exact: true }).click()
  const champ = page.getByLabel(/Pour envoyer/)
  await expect(champ).toBeFocused()
  const menu = (await page.locator('nav.train').boundingBox())!.y
  for (const e of [champ, page.getByRole('button', { name: 'Oui, envoyer et payer' })]) {
    await expect.poll(async () => { const b = (await e.boundingBox())!; return b.y >= 0 && b.y + b.height <= menu }).toBe(true)
  }
})

test('Demander à Claude : la clé enregistrée, un bouton ramène à l’encart', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await onglet(page, 'Idées').click()
  await page.getByText('Demander à Claude', { exact: true }).click()
  await page.locator('.assistant').getByRole('button', { name: 'Saisir ma clé' }).click()
  await page.getByLabel(/Pour entrer/).waitFor()
  await ouvrirReglages(page)
  const revenir = page.getByRole('button', { name: /Revenir à/ })
  await expect(revenir).toHaveCount(0)
  await page.getByLabel('Clé Anthropic', { exact: true }).pressSequentially(CLE)
  await page.getByRole('button', { name: 'Enregistrer la clé' }).click()
  await revenir.click()
  await expect(page.locator('.assistant summary')).toBeFocused()
  await expect(page.getByLabel('Votre envie')).toBeInViewport()
})

test('copie de secours : avant de remplacer, cet appareil se met à l’abri sans fermer la question', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await arriverAvec(page, { inventaire: { 'droite-longue': 4 } })
  await ouvrirReglages(page)
  const copie = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Enregistrer une copie' }).click()
  const fichier = await (await copie).path()
  await page.getByLabel('Fichier de copie').setInputFiles(fichier)
  const question = page.getByRole('group', { name: 'Reprendre cette copie ?' })
  await expect(question).toBeVisible()
  const abri = page.waitForEvent('download')
  await question.getByRole('button', { name: 'Enregistrer d’abord cet appareil' }).click()
  await abri
  await expect(question).toBeVisible()
  // Texte à 200 % : la question ne fait pas défiler la page de côté.
  await page.addStyleTag({ content: 'html{font-size:200% !important}' })
  expect(await deCote(page)).toBeLessThanOrEqual(0)
})

test('sauvegarde abîmée à 360 px : l’avis laisse voir les deux tiers du premier écran', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/')
  await ecrireMemoire(page, { inventaire: 'oups' })
  await page.reload()
  const avis = (await page.locator('.sauvegarde-signalee').boundingBox())!
  expect(avis.height).toBeLessThan(740 / 3)
})
