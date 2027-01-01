import { ajouterCoffret, arriver, recharger, remplirCaisse, deuxAppuis, jeNeLaTrouvePas, passerLePlateau } from './entree'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { franchirLaPorte } from './porte'

/** Vrai si l'élément est réellement peint à l'écran, et non masqué ou rogné. */
async function estPeint(cible: Locator): Promise<boolean> {
  await cible.scrollIntoViewIfNeeded()
  return cible.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * 0.35)
    return r.width > 0 && r.height > 0 && dessus !== null && (el === dessus || el.contains(dessus))
  })
}

/** Écart moyen de couleur entre la moitié gauche et la moitié droite de la vue 3D. */
async function ecartEntreMoities(page: Page): Promise<number> {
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
    const moitie = Math.floor(img.width / 2)
    const g = ctx.getImageData(0, 0, moitie, img.height).data
    const d = ctx.getImageData(moitie, 0, moitie, img.height).data
    let somme = 0
    for (let i = 0; i < g.length; i += 4) somme += Math.abs(g[i]! - d[i]!) + Math.abs(g[i + 1]! - d[i + 1]!) + Math.abs(g[i + 2]! - d[i + 2]!)
    return somme / (g.length / 4)
  }, image)
}

function signaturesAffichees(page: Page): Promise<string[]> {
  return page.locator('.idee').evaluateAll((cartes) => cartes.map((c) => c.getAttribute('data-signature') ?? ''))
}

async function remplir(page: Page) {
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
}

test('de la caisse aux circuits, puis en relief et dans la locomotive', async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  await remplir(page)

  const idees = page.locator('.idee')
  await expect(idees.nth(2)).toBeVisible()
  expect(await idees.count()).toBeGreaterThanOrEqual(3)
  const noms = await idees.locator('h2').allTextContents()
  expect(new Set(noms).size).toBe(noms.length)

  await page.getByRole('button', { name: 'Ouvrir le circuit Le huit' }).click()
  await page.getByRole('button', { name: 'Plan', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Le huit' })).toBeVisible()
  expect(await estPeint(page.getByRole('img', { name: 'Plan du circuit Le huit' }))).toBe(true)
  await expect(page.getByLabel('Code couleur des hauteurs')).toContainText('Tout en haut, sur le pont')
  await expect(page.getByRole('heading', { name: 'Les pièces à sortir' })).toBeVisible()

  await page.getByRole('button', { name: 'En relief' }).click()
  const toile = page.locator('canvas')
  await expect(toile).toHaveAttribute('data-vue', 'ensemble')
  expect(await estPeint(toile)).toBe(true)
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await expect(toile).toHaveAttribute('data-vue', 'locomotive')
  expect(erreurs).toEqual([])
})

test('une caisse vide invite à la remplir', async ({ page }) => {
  await arriver(page)
  await expect(page.getByRole('button', { name: 'Voir des circuits d’essai' })).toBeEnabled()
  // Les idées ne restent pas vides pour autant : elles montrent des circuits d'essai, et le chemin vers la caisse.
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.chapo')).toContainText('en attendant votre caisse')
  await page.getByRole('button', { name: 'Remplir ma caisse' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
})

test('trop peu de courbes : on explique pourquoi', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: 'Ajouter une pièce : Droite longue' }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await expect(page.getByRole('status').filter({ hasText: '8 grandes courbes, ou 16 petites' })).toBeVisible()
})

test('la caisse et les favoris survivent à un rechargement', async ({ page }) => {
  await remplir(page)
  await page.locator('.idee').first().getByRole('button', { name: /^Garder le circuit/ }).click()
  await recharger(page)
  await expect(page.getByLabel('Nombre de pièces : Grande courbe')).toHaveValue('16')
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(1)
})

test('des mesures absurdes sont refusées sans rien changer', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: 'Réglages' }).click()
  await franchirLaPorte(page)
  await page.getByLabel(/Droite longue/).fill('0')
  await page.getByRole('button', { name: 'Enregistrer mes mesures' }).click()
  await expect(page.locator('.mesures').getByRole('status').last()).toContainText('Rien n’a été changé')
  await recharger(page)
  await page.getByRole('button', { name: 'Réglages' }).click()
  await franchirLaPorte(page)
  await expect(page.getByLabel(/Droite longue/)).toHaveValue('20,5')
})

test('des données enregistrées abîmées ne bloquent pas le démarrage', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-v1', '{"state":{"inventaire":"oups","cotes":null},"version":0}'))
  await arriver(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
})

test('le guide de montage avance pièce par pièce et relève ce qui manque', async ({ page }) => {
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await expect(page.getByText('Pièce 1 sur 8')).toBeVisible()
  await expect(page.locator('[data-etat="a-venir"]')).toHaveCount(7)
  // Un petit doigt tape souvent deux fois : le second appui ne saute pas de pièce.
  await page.getByRole('button', { name: 'Pièce posée' }).dblclick()
  await expect(page.getByText('Pièce 2 sur 8')).toBeVisible()
  await page.waitForTimeout(500)
  await jeNeLaTrouvePas(page)
  await expect(page.getByText('Pièce 3 sur 8')).toBeVisible()
  await expect(page.locator('[data-etat="pose"]')).toHaveCount(2)
  await expect(page.locator('[data-fleche]')).toHaveCount(1)
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
  }
  await expect(page.locator('[data-etat="absente"]')).toHaveCount(1)
  // Le bilan a son cadre annoncé ; la fête de « On l'a monté ! » a le sien, encore vide.
  const bilan = page.locator('.bilan > .avis').filter({ hasText: 'il manque 1 pièce' })
  await expect(bilan).toHaveCount(1)
  await expect(bilan).toContainText('Grande courbe')
  // Un appui collé au dernier « Pièce posée » est un doigt qui tape deux fois : il ne fait rien.
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Revenir d’une pièce' }).click()
  await expect(page.getByText('Pièce 8 sur 8')).toBeVisible()
})

test('un lien partagé rouvre le même circuit sur un appareil vierge', async ({ page, browser }) => {
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le huit' }).click()
  await page.getByText('Envoyer ce circuit sur un autre appareil').click()
  await expect(page.getByRole('img', { name: 'QR code du circuit' })).toBeVisible()
  const fragment = await page.evaluate(() => document.querySelectorAll('.liste-pieces li').length)
  expect(fragment).toBeGreaterThan(0)

  const autre = await (await browser.newContext({ serviceWorkers: 'block' })).newPage()
  await autre.goto('/#circuit=MCCNDDCDDCDDLLCCGGCGGCGG&nom=Le%20huit%20de%20Tom')
  await expect(autre.getByRole('heading', { level: 1, name: 'Le huit de Tom' })).toBeVisible()
  // Rien n'a été saisi sur cet appareil : on ne prétend pas qu'il manque des pièces.
  await expect(autre.getByRole('heading', { name: 'Les pièces à sortir' })).toBeVisible()
  await expect(autre.getByText('Il manque des pièces')).toHaveCount(0)
  await expect(autre.getByText('ne se referme pas')).toHaveCount(0)
  await autre.getByRole('button', { name: 'Retour aux circuits' }).click()
  expect(new URL(autre.url()).hash).toBe('')
})

test('un lien abîmé ouvre simplement l’application', async ({ page }) => {
  await page.goto('/#circuit=<script>alert(1)</script>')
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('Ce lien de circuit est abîmé')
})

test('le mode casque affiche deux images et se quitte', async ({ page }) => {
  // Trois captures d'une scène 3D calculée sans carte graphique : sur une machine chargée, 30 s ne suffisent pas.
  test.setTimeout(120_000)
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await page.getByRole('button', { name: 'Mode casque' }).click()
  await expect(page.locator('.scene')).toHaveAttribute('data-casque', 'true')
  await page.waitForTimeout(300)
  // L'image occupe tout l'écran, pas seulement son ancien cadre.
  const cadre = await page.locator('canvas').boundingBox()
  expect(cadre?.width).toBe(page.viewportSize()?.width)
  expect(cadre?.height).toBe(page.viewportSize()?.height)
  const double = await ecartEntreMoities(page)
  await deuxAppuis(page.getByRole('button', { name: 'Quitter le mode casque' }))
  await expect(page.locator('.scene')).toHaveAttribute('data-casque', 'false')
  await page.waitForTimeout(300)
  const simple = await ecartEntreMoities(page)
  // En mode casque les deux moitiés de l'image se ressemblent ; en vue normale, non.
  expect(double).toBeLessThan(simple * 0.7)
  expect(erreurs).toEqual([])
})

test('sur iPhone, « Voir dans ma pièce » produit un modèle 3D du circuit', async ({ page }) => {
  // On imite Safari, seul navigateur à annoncer rel="ar".
  await page.addInitScript(() => {
    const origine = DOMTokenList.prototype.supports
    DOMTokenList.prototype.supports = function (jeton: string) {
      return jeton === 'ar' ? true : origine.call(this, jeton)
    }
  })
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le huit' }).click()
  await page.getByRole('button', { name: 'En relief' }).click()
  const telechargement = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Voir dans ma pièce' }).click()
  const fichier = await telechargement
  expect(fichier.suggestedFilename()).toBe('tchoutchou.usdz')
  const chemin = await fichier.path()
  const { statSync, readFileSync } = await import('node:fs')
  expect(statSync(chemin).size).toBeGreaterThan(20_000)
  // Un fichier USDZ est une archive zip : elle commence par « PK ».
  expect(readFileSync(chemin).subarray(0, 2).toString()).toBe('PK')
  // Le format ne lit que la couleur de la matière, pas la teinte des sommets : le bois des rails et le moyeu des roues doivent y être.
  const teintes = [...readFileSync(chemin).toString('latin1').matchAll(/diffuseColor = \(([^)]*)\)/g)].map((m) => m[1]!.split(', ').map((v) => Number(v).toFixed(2)).join(' '))
  expect(teintes, 'le bois clair des rails').toContain('0.79 0.58 0.27')
  expect(teintes, 'le moyeu de bois des roues').toContain('0.69 0.39 0.12')
})

test('sans caméra compatible, le bouton « Voir dans ma pièce » ne s’affiche pas', async ({ page }) => {
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('canvas')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Voir dans ma pièce' })).toHaveCount(0)
  await expect(page.getByText('Glissez pour tourner autour.')).toBeVisible()
})

test('la taille de la pièce se tape chiffre par chiffre et limite les circuits', async ({ page }) => {
  await remplir(page)
  await expect(page.locator('.idee').nth(2)).toBeVisible()
  await page.getByRole('button', { name: 'Dessiner ma pièce' }).click()
  const largeur = page.getByLabel('Largeur', { exact: true })
  // Rien n'est encore tapé : on ne réclame rien.
  await expect(page.getByRole('heading', { level: 1, name: 'Ma pièce' })).toBeVisible()
  await expect(page.locator('.taille-piece .note')).toHaveCount(0)
  await largeur.pressSequentially('70')
  await expect(largeur).toHaveValue('70')
  await expect(page.locator('.taille-piece .note')).toBeVisible()
  await page.getByLabel('Longueur', { exact: true }).pressSequentially('70')
  await expect(page.locator('.taille-piece .note')).toHaveCount(0)
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee').first()).toBeVisible()
  // Chaque circuit proposé est dessiné posé dans la pièce.
  for (const idee of await page.locator('.idee').all()) {
    await expect(idee.locator('.plan-piece')).toHaveAttribute('data-rotation', /^\d+$/)
    await expect(idee.locator('.plan-piece [data-voie]')).toBeVisible()
  }
  // Et aucun ne prend plus de place que la pièce.
  for (const texte of await page.locator('.idee .mesures-idee').allTextContents()) {
    const [, l, p] = texte.match(/(\d+)\s×\s(\d+)\scm une fois posé/)!.map(Number)
    expect(Math.max(l!, p!)).toBeLessThanOrEqual(70)
  }
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await page.getByLabel('Largeur', { exact: true }).fill('20')
  await expect(page.locator('.taille-piece .note')).toBeVisible()
  await expect(page.getByText('la pièce reste à 70 × 70 cm')).toBeVisible()
  // Plus de 20 m : ce n'est pas une pièce, et le début du nombre (200 cm) n'est pas retenu à sa place.
  await page.getByLabel('Largeur', { exact: true }).fill('')
  await page.getByLabel('Largeur', { exact: true }).pressSequentially('2001')
  await expect(page.locator('.taille-piece .note')).toBeVisible()
  await expect(page.getByText('la pièce reste à 70 × 70 cm')).toBeVisible()
})

test('un coffret ajouté par erreur, ou une caisse vidée, se rattrape', async ({ page }) => {
  await arriver(page)
  const courbes = page.getByLabel('Nombre de pièces : Grande courbe')
  await ajouterCoffret(page, /Ajouter Lillabo 50/, 2)
  await expect(courbes).toHaveValue('20')
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await expect(courbes).toHaveValue('10')
  // Le premier ajout s'annule aussi : on revient à la caisse de départ, et l'offre disparaît.
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await expect(courbes).toHaveValue('0')
  await expect(page.getByRole('button', { name: 'Annuler ce changement' })).toHaveCount(0)
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await deuxAppuis(page.getByRole('button', { name: 'Vider la caisse' }))
  await expect(courbes).toHaveValue('0')
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await expect(courbes).toHaveValue('10')
})

test('un coffret ajouté cinq fois : la caisse le dit, et cinq appuis la remettent comme avant', async ({ page }) => {
  await arriver(page)
  const courbes = page.getByLabel('Nombre de pièces : Grande courbe')
  await ajouterCoffret(page, /Ajouter Lillabo 50/, 5)
  await expect(courbes).toHaveValue('50')
  await expect(page.getByRole('button', { name: 'Annuler ce changement (5)' })).toBeVisible()
  await recharger(page)
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await expect(courbes).toHaveValue('0')
  await expect(page.getByRole('button', { name: 'Annuler ce changement' })).toHaveCount(0)
})

test('« Annuler » martelé au même endroit, un appui de trop compris, n’ajoute pas de coffret', async ({ page }) => {
  await arriver(page)
  await ajouterCoffret(page, /Ajouter Lillabo 50/, 3)
  const { x, y, width, height } = (await page.getByRole('button', { name: 'Annuler ce changement' }).boundingBox())!
  for (let i = 0; i < 6; i++) {
    await page.mouse.click(x + width / 2, y + height / 2)
    await page.waitForTimeout(120)
  }
  await expect(page.getByLabel('Nombre de pièces : Grande courbe')).toHaveValue('0')
  await expect(page.getByRole('button', { name: 'C’est annulé' })).toBeVisible()
  // Le bandeau s'en va dès que la caisse change autrement.
  await page.getByRole('button', { name: 'Ajouter une pièce : Arbre' }).click()
  await expect(page.getByRole('button', { name: 'C’est annulé' })).toHaveCount(0)
})

test('un circuit ouvert range le menu, et s’ouvre par le haut', async ({ page }) => {
  await remplir(page)
  await page.locator('.idee').last().scrollIntoViewIfNeeded()
  await page.locator('.idee').last().locator('.apercu').click()
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toHaveCount(0)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  // Les commandes du train sont réellement atteignables, pas recouvertes.
  expect(await estPeint(page.getByRole('button', { name: 'Arrêter le train' }))).toBe(true)
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByRole('navigation', { name: 'Menu principal' })).toBeVisible()
})

test('à l’impression, le plan sort même depuis la vue en relief', async ({ page }) => {
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le huit' }).click()
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('canvas')).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.plan-imprime svg')).toBeVisible()
  // Le cadre vide de la vue 3D ne s'imprime pas non plus.
  await expect(page.locator('.tapis:has(.scene)')).toBeHidden()
  await expect(page.locator('canvas')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeHidden()
})

test('une mesure fausse est désignée par son nom', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: 'Réglages' }).click()
  await franchirLaPorte(page)
  await page.getByLabel(/Cercle de 8/).fill('5')
  await page.getByRole('button', { name: 'Enregistrer mes mesures' }).click()
  await expect(page.locator('.mesures').getByRole('status').last()).toContainText('Cercle : la largeur doit être entre 20 et 90 cm')
  await expect(page.getByLabel(/Cercle de 8/)).toHaveAttribute('aria-invalid', 'true')
})

test('un lien au nom piégé ou au circuit bancal ne casse rien et dit ce qui cloche', async ({ page }) => {
  // Un émoji coupé en deux par la limite de 60 caractères rendait la page blanche.
  await page.goto('/#circuit=GGGGGGGG&nom=' + encodeURIComponent('a' + '😀'.repeat(30)))
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  await expect(page.getByText('Ce circuit ne se monte pas tel quel')).toHaveCount(0)
  // Un second lien ouvert dans l'application déjà chargée est pris en compte.
  await page.evaluate(() => { window.location.hash = '#circuit=GGGGGGGGGGGGGGGG&nom=Double' })
  await expect(page.getByRole('heading', { name: 'Double' })).toBeVisible()
  await expect(page.getByText('Deux voies se chevauchent')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toHaveCount(0)
  await page.evaluate(() => { window.location.hash = '#circuit=MGGGGLGGGG&nom=Pente' })
  await expect(page.getByRole('heading', { name: 'Pente' })).toBeVisible()
  await expect(page.getByText('hauteur impossible')).toBeVisible()
})

test('une mesure de pièce à moitié effacée : l’écran dit la limite qui reste, et elle reste', async ({ page }) => {
  await remplir(page)
  await page.getByRole('button', { name: 'Dessiner ma pièce' }).click()
  await page.getByLabel('Largeur').pressSequentially('60')
  await page.getByLabel('Longueur').pressSequentially('60')
  await page.getByLabel('Largeur').fill('')
  // Ce que dit l'écran et ce qui limite les circuits ne se contredisent jamais.
  await expect(page.getByText('En attendant, la pièce reste à 60 × 60 cm.')).toBeVisible()
  const gardee = await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.piece)
  expect([gardee.largeur, gardee.profondeur]).toEqual([600, 600])
  await page.getByRole('button', { name: 'Effacer la pièce' }).click()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.piece)).toBeNull()
})

test('revenir sur une pièce déclarée introuvable l’efface du bilan', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await page.getByRole('button', { name: 'Je ne la trouve pas' }).click()
  await expect(page.getByText('Pièce 2 sur 8')).toBeVisible()
  await page.getByRole('button', { name: 'Revenir d’une pièce' }).click()
  await expect(page.getByText('Pièce 1 sur 8')).toBeVisible()
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
  }
  await expect(page.getByRole('heading', { name: 'Circuit terminé, toutes les pièces y sont' })).toBeVisible()
})

test('avec 500 rails, « D’autres idées » ne ressort jamais le même circuit', async ({ page }) => {
  await arriver(page)
  // La caisse se remplit aux compteurs, touche par touche.
  const caisse: Array<[string, string]> = [
    ['Grande courbe', '160'], ['Petite courbe', '100'], ['Droite longue', '100'], ['Droite courte', '100'], ['Rampe de pont', '20'], ['Pilier de pont', '20'],
  ]
  for (const [nom, quantite] of caisse) {
    const champ = page.getByLabel(`Nombre de pièces : ${nom}`)
    // On remplace le zéro affiché, comme on le fait en double-cliquant dessus.
    await champ.press('ControlOrMeta+a')
    await champ.pressSequentially(quantite)
    await expect(champ).toHaveValue(quantite)
  }
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await expect(page.getByText('faits avec une partie des 480 rails de votre caisse')).toBeVisible()

  const signatures: string[] = []
  const dessins: string[] = []
  const tousLesNoms = new Set<string>()
  for (let lot = 0; lot < 4; lot++) {
    const idees = page.locator('.idee')
    await expect(idees).toHaveCount(6)
    const noms = await idees.locator('h2').allTextContents()
    expect(new Set(noms).size, noms.join()).toBe(6)
    for (const nom of noms) tousLesNoms.add(nom)
    const resumes = await idees.locator('.resume p:not(.niveau)').allTextContents()
    for (const resume of resumes) expect(resume).toMatch(/^\d+\srails sur 480/)
    // Un grand circuit emploie plus de la moitié de la caisse et ouvre le lot, un petit reste facile.
    const rails = resumes.map((r) => Number(/^(\d+)\srails/.exec(r)![1]))
    expect(Math.max(...rails)).toBeGreaterThan(240)
    expect(rails[0]).toBe(Math.max(...rails))
    await expect(idees.locator('.niveau.n1')).not.toHaveCount(0)
    signatures.push(...(await idees.evaluateAll((cartes) => cartes.map((c) => c.getAttribute('data-signature') ?? ''))))
    // Le dessin lui-même : tous les tracés du plan, bout à bout.
    dessins.push(...(await idees.evaluateAll((cartes) => cartes.map((c) => [...c.querySelectorAll('svg path')].map((p) => p.getAttribute('d')).join('')))))
    if (lot < 3) {
      const premier = signatures[signatures.length - 6]!
      await page.getByRole('button', { name: 'D’autres idées' }).click()
      await expect(page.locator(`.idee[data-signature="${premier}"]`)).toHaveCount(0)
    }
  }
  expect(signatures.every((s) => s.length >= 8)).toBe(true)
  expect(new Set(signatures).size).toBe(24)
  expect(new Set(dessins).size).toBe(24)
  // Pas vingt-quatre variantes de trois formes : au moins quinze noms différents.
  expect(tousLesNoms.size).toBeGreaterThanOrEqual(15)
  await expect(page.locator('.page > .note')).toHaveCount(0)
  await expect(page.locator('.idee .marque')).toHaveCount(0)
})

test('une toute petite caisse dit quand on a fait le tour de ses circuits', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  const note = page.locator('.page > .note')
  await expect(note).toHaveCount(0)
  // Le coffret de base a son circuit à pont dès le premier lot.
  await expect(page.locator('.idee[data-famille="pont"]')).toHaveCount(1)
  const premier = await signaturesAffichees(page)
  await page.getByRole('button', { name: 'D’autres idées' }).click()
  // Deuxième lot : il reste du neuf, la note ne dit pas le contraire.
  await expect(note).toContainText('Il reste peu d’idées nouvelles avec cette caisse')
  await expect(page.locator('.idee')).toHaveCount(6)
  const marques = await page.locator('.idee .marque', { hasText: 'Déjà vu' }).count()
  expect(marques).toBeGreaterThan(0)
  expect(marques).toBeLessThan(6)
  expect((await signaturesAffichees(page)).filter((cle) => !premier.includes(cle)).length).toBe(6 - marques)
  // Ensuite, presque tout a été vu. Quand tout le lot l'a été, la note le dit et le bouton ne
  // promet plus « d'autres » idées ; s'il reste un circuit neuf, ni l'une ni l'autre ne mentent.
  let toursFaits = 0
  for (let lot = 0; lot < 5; lot++) {
    // Pendant le calcul la liste quitte l'écran : la carte marquée disparaît avec l'ancien lot.
    await page.locator('.idee').first().evaluate((carte) => carte.setAttribute('data-ancien-lot', ''))
    await page.getByRole('button', { name: /idées$/ }).click()
    await expect(page.locator('.idee[data-ancien-lot]')).toHaveCount(0)
    await expect(page.locator('.idee')).toHaveCount(6)
    expect(new Set(await signaturesAffichees(page)).size).toBe(6)
    const vus = await page.locator('.idee .marque', { hasText: 'Déjà vu' }).count()
    expect(vus).toBeGreaterThanOrEqual(5)
    if (vus === 6) {
      toursFaits++
      await expect(note).toContainText('Pas d’idée nouvelle pour l’instant avec cette caisse')
      await expect(page.getByRole('button', { name: 'D’autres idées' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Revoir les idées' })).toBeVisible()
    } else {
      await expect(note).toContainText('Il reste peu d’idées nouvelles avec cette caisse')
      await expect(page.getByRole('button', { name: 'Revoir les idées' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'D’autres idées' })).toBeVisible()
    }
  }
  expect(toursFaits).toBeGreaterThanOrEqual(3)
})

test('après un rechargement, les circuits déjà montrés ne reviennent pas', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page, 3)
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  const vues: string[] = []
  for (let lot = 0; lot < 3; lot++) {
    await expect(page.locator('.idee')).toHaveCount(6)
    const cles = await signaturesAffichees(page)
    vues.push(...cles)
    if (lot < 2) {
      await page.getByRole('button', { name: 'D’autres idées' }).click()
      await expect(page.locator(`.idee[data-signature="${cles[0]}"]`)).toHaveCount(0)
    }
  }
  expect(new Set(vues).size).toBe(18)

  await recharger(page)
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  // Le lot affiché avant de partir est toujours là ; c'est le suivant qui ne reprend rien de ce qui a été montré.
  expect(await signaturesAffichees(page)).toEqual(vues.slice(-6))
  await page.getByRole('button', { name: 'D’autres idées' }).click()
  await expect(page.locator(`.idee[data-signature="${vues.at(-1)}"]`)).toHaveCount(0)
  await expect(page.locator('.idee')).toHaveCount(6)
  const apres = await signaturesAffichees(page)
  expect(apres.filter((cle) => vues.includes(cle))).toEqual([])
  await expect(page.locator('.page > .note')).toHaveCount(0)
})

test('le calcul garde le même ouvrier d’un appui au suivant', async ({ page }) => {
  await page.addInitScript(() => {
    const Vrai = window.Worker
    const compteur = window as unknown as { ouvriers: number }
    compteur.ouvriers = 0
    window.Worker = class extends Vrai {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options)
        compteur.ouvriers++
      }
    }
  })
  await remplir(page)
  await expect(page.locator('.idee')).toHaveCount(6)
  // L'ouverture sur les idées a pu lancer, puis arrêter, un premier ouvrier : on compte à partir du premier lot de la caisse.
  const auDepart = await page.evaluate(() => (window as unknown as { ouvriers: number }).ouvriers)
  for (let lot = 0; lot < 3; lot++) {
    await expect(page.locator('.idee')).toHaveCount(6)
    const premier = (await signaturesAffichees(page))[0]
    await page.getByRole('button', { name: 'D’autres idées' }).click()
    await expect(page.locator(`.idee[data-signature="${premier}"]`)).toHaveCount(0)
  }
  await expect(page.locator('.idee')).toHaveCount(6)
  expect(await page.evaluate(() => (window as unknown as { ouvriers: number }).ouvriers)).toBe(auDepart)
})

// Le bouton, la fête, l'annulation et « Mes circuits » sont vérifiés dans monte.spec.ts
// et monte-retouches.spec.ts. Ici : ce que « monté » change aux idées suivantes.
test('un circuit monté, depuis le guide ou depuis la fiche, n’est plus proposé dans les idées suivantes', async ({ page }) => {
  await remplir(page)
  await expect(page.locator('.idee')).toHaveCount(6)
  // Le lot ouvre par son grand circuit, le petit tour le suit.
  const [autre, tour] = await signaturesAffichees(page)
  await expect(page.locator(`.idee[data-signature="${tour}"] h2`)).toHaveText('Le petit tour')

  // Depuis la fin du guide de montage.
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  for (let i = 0; i < 8; i++) {
    await page.getByRole('button', { name: 'Pièce posée' }).click()
    await page.waitForTimeout(500)
  }
  await expect(page.getByRole('heading', { name: /Circuit terminé/ })).toBeVisible()
  // « On l'a monté ! » n'obéit pas dans la seconde qui suit la dernière pièce.
  await page.waitForTimeout(600)
  await page.getByRole('button', { name: 'On l’a monté !' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Bravo, tu l’as monté !' })).toBeVisible()
  // La sortie n'obéit pas dans la demi-seconde qui suit « On l'a monté ! ».
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Retour au circuit' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Le petit tour' })).toBeVisible()

  // Dans le lot encore affiché, il porte le drapeau ; un second se marque depuis sa fiche.
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.locator(`.idee[data-signature="${tour}"] .marque-monte`)).toHaveText('Déjà monté')
  await page.locator(`.idee[data-signature="${autre}"] .apercu`).click()
  await page.getByRole('button', { name: 'On l’a monté !' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Bravo, tu l’as monté !' })).toBeVisible()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.locator('.idee .marque-monte')).toHaveCount(2)

  // Gardés sur l'appareil avec les circuits gardés, sans liste à part.
  await recharger(page)
  const garde = await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state)
  expect(garde.favoris.map((f: { monte?: { fois: number } }) => f.monte?.fois)).toEqual([1, 1])
  expect(garde).not.toHaveProperty('faits')
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.getByRole('list', { name: 'Déjà montés (2)' }).locator('.idee')).toHaveCount(2)

  // Un coffret ajouté par erreur puis annulé : la mémoire des circuits montrés reste.
  await page.getByRole('button', { name: 'Mes rails' }).click()
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.dejaVus)).toHaveLength(6)
  // On l'efface à la main : le premier lot serait le même qu'au début. Seul « monté » écarte encore ces deux circuits.
  await page.evaluate(() => {
    const garde = JSON.parse(localStorage.getItem('tchoutchou-v1')!)
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ ...garde, state: { ...garde.state, dejaVus: [], recentes: [] } }))
  })
  await recharger(page)

  // Absents des lots suivants, tant qu'il reste autre chose à montrer.
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  for (let lot = 0; lot < 3; lot++) {
    await expect(page.locator('.idee')).toHaveCount(6)
    const cles = await signaturesAffichees(page)
    expect(cles).not.toContain(tour)
    expect(cles).not.toContain(autre)
    await expect(page.locator('.idee .marque-monte')).toHaveCount(0)
    await page.getByRole('button', { name: 'D’autres idées' }).click()
    await expect(page.locator(`.idee[data-signature="${cles[0]}"]`)).toHaveCount(0)
  }
})

test('dans une pièce dessinée, les mesures des cartes se lisent dans le sens de la pièce', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page, 4)
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  await page.getByRole('button', { name: 'Dessiner ma pièce' }).click()
  await page.getByLabel('Largeur', { exact: true }).pressSequentially('120')
  await page.getByLabel('Longueur', { exact: true }).pressSequentially('300')
  await expect(page.getByLabel('Longueur', { exact: true })).toHaveValue('300')
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  const mesures = (await page.locator('.idee .mesures-idee').allTextContents()).map((texte) => {
    const [, l, p] = texte.match(/(\d+)\s×\s(\d+)\scm une fois posé/)!.map(Number)
    return { texte, l: l!, p: p! }
  })
  expect(mesures).toHaveLength(6)
  // Un circuit au moins est plus long que la pièce n'est large : il a fallu le lire dans le sens de la pièce.
  expect(mesures.filter((m) => m.p >= 130)).not.toHaveLength(0)
  for (const m of mesures) {
    expect(m.l, m.texte).toBeLessThanOrEqual(120)
    expect(m.p, m.texte).toBeLessThanOrEqual(300)
  }
})

test('le menu : aucun nom d’onglet ne passe sous les roues de son wagon', async ({ page }) => {
  // Le 26/12, sur un téléphone, « Mes circuits » tenait sur deux lignes et la seconde passait sous les roues ;
  // à 320 px, « rails » disparaissait tout entier derrière celles du wagon allumé.
  for (const largeur of [390, 320]) {
    await page.setViewportSize({ width: largeur, height: 700 })
    await arriver(page)
    const menu = page.getByRole('navigation', { name: 'Menu principal' })
    for (const onglet of ['Mes rails', 'Idées', 'Mes circuits', 'Réglages']) {
      await menu.getByRole('button', { name: onglet }).click()
      await expect(menu.getByRole('button', { name: onglet })).toHaveAttribute('aria-current', 'page')
      await page.waitForTimeout(250) // le wagon allumé finit de se soulever
      const mordus = await menu.locator('.wagon').evaluateAll((wagons) =>
        wagons.flatMap((w) => {
          const roue = getComputedStyle(w, '::before')
          const bords = roue.boxSizing === 'border-box' ? 0 : parseFloat(roue.borderTopWidth) + parseFloat(roue.borderBottomWidth)
          const hautDesRoues = w.getBoundingClientRect().bottom - parseFloat(roue.bottom) - parseFloat(roue.height) - bords
          const nom = w.querySelector('.nom-wagon')!
          const depasse = nom.getBoundingClientRect().bottom - hautDesRoues
          return depasse > 0.5 ? [`${nom.textContent} : ${depasse.toFixed(1)} px sous les roues`] : []
        }),
      )
      expect(mordus, `largeur ${largeur}, onglet « ${onglet} »`).toEqual([])
    }
  }
})

test('à 320 px, l’écran « Idées » ne déborde pas sur le côté', async ({ page }) => {
  // Les cartes demandaient 17 rem de large, plus que l'écran : la page glissait de 4 px vers la droite.
  await page.setViewportSize({ width: 320, height: 568 })
  await remplir(page)
  await expect(page.locator('.idee').nth(2)).toBeVisible()
  const { page: largeurPage, fenetre } = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    fenetre: document.documentElement.clientWidth,
  }))
  expect(largeurPage).toBeLessThanOrEqual(fenetre)
  const bords = await page.locator('.idee').evaluateAll((cartes) => cartes.map((c) => c.getBoundingClientRect().right))
  for (const bord of bords) expect(bord).toBeLessThanOrEqual(fenetre)
})

test('sur téléphone, les boutons + et − de la caisse font au moins 48 px', async ({ page }) => {
  // Sous 459 px de large, ils étaient resserrés à 44 px pour laisser sa place au nom de la pièce.
  for (const largeur of [390, 320]) {
    await page.setViewportSize({ width: largeur, height: 844 })
    await arriver(page)
    await remplirCaisse(page)
    const boutons = page.locator('.compteur button')
    await expect(boutons.first()).toBeVisible()
    const petits = await boutons.evaluateAll((liste) =>
      liste.flatMap((b) => {
        const r = b.getBoundingClientRect()
        return r.width < 48 || r.height < 48 ? [`${b.getAttribute('aria-label')} : ${r.width.toFixed(1)} × ${r.height.toFixed(1)} px`] : []
      }),
    )
    expect(petits, `largeur ${largeur}`).toEqual([])
    // Les boutons agrandis ne poussent rien hors de l'écran, ni hors de la ligne de leur pièce.
    const fenetre = await page.evaluate(() => document.documentElement.clientWidth)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `largeur ${largeur}`).toBeLessThanOrEqual(fenetre)
    const sortis = await page.locator('.piece').evaluateAll((lignes) =>
      lignes.filter((l) => l.querySelector('.compteur')!.getBoundingClientRect().right > l.getBoundingClientRect().right).length,
    )
    expect(sortis, `largeur ${largeur}`).toBe(0)
  }
})
