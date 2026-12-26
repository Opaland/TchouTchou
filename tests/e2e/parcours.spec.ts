import { expect, test, type Locator, type Page } from '@playwright/test'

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

async function remplir(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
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
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Chercher des circuits' })).toBeDisabled()
  await page.getByRole('button', { name: 'Idées' }).click()
  await expect(page.getByText('La caisse est vide')).toBeVisible()
})

test('trop peu de courbes : on explique pourquoi', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Ajouter une pièce : Droite longue' }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await expect(page.getByRole('status')).toContainText('8 grandes courbes, ou 16 petites')
})

test('la caisse et les favoris survivent à un rechargement', async ({ page }) => {
  await remplir(page)
  await page.locator('.idee').first().getByRole('button', { name: /^Garder le circuit/ }).click()
  await page.reload()
  await expect(page.getByLabel('Nombre de pièces : Grande courbe')).toHaveValue('16')
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(1)
})

test('des mesures absurdes sont refusées sans rien changer', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Réglages' }).click()
  await page.getByLabel(/Droite longue/).fill('0')
  await page.getByRole('button', { name: 'Enregistrer mes mesures' }).click()
  await expect(page.getByRole('status')).toContainText('Rien n’a été changé')
  await page.reload()
  await page.getByRole('button', { name: 'Réglages' }).click()
  await expect(page.getByLabel(/Droite longue/)).toHaveValue('21,6')
})

test('des données enregistrées abîmées ne bloquent pas le démarrage', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-v1', '{"state":{"inventaire":"oups","cotes":null},"version":0}'))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
})

test('le guide de montage avance pièce par pièce et relève ce qui manque', async ({ page }) => {
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await expect(page.getByText('Pièce 1 sur 8')).toBeVisible()
  await expect(page.locator('[data-etat="a-venir"]')).toHaveCount(7)
  // Un petit doigt tape souvent deux fois : le second appui ne saute pas de pièce.
  await page.getByRole('button', { name: 'Pièce posée' }).dblclick()
  await expect(page.getByText('Pièce 2 sur 8')).toBeVisible()
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Je ne la trouve pas' }).click()
  await expect(page.getByText('Pièce 3 sur 8')).toBeVisible()
  await expect(page.locator('[data-etat="pose"]')).toHaveCount(2)
  await expect(page.locator('[data-fleche]')).toHaveCount(1)
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
  }
  await expect(page.locator('[data-etat="absente"]')).toHaveCount(1)
  await expect(page.getByRole('status')).toContainText('il manque 1 pièce')
  await expect(page.getByRole('status')).toContainText('Grande courbe')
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
  await autre.goto('/#circuit=MLNDDCDDCDDLLLGGCGGCGG&nom=Le%20huit%20de%20Tom')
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
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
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
  await page.getByRole('button', { name: 'Quitter le mode casque' }).click()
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
  await expect(page.getByText('Indiquez les deux mesures')).toHaveCount(0)
  await largeur.pressSequentially('70')
  await expect(largeur).toHaveValue('70')
  await expect(page.getByText('Indiquez les deux mesures')).toBeVisible()
  await page.getByLabel('Longueur', { exact: true }).pressSequentially('70')
  await expect(page.getByText('Indiquez les deux mesures')).toHaveCount(0)
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await expect(page.locator('.idee').first()).toBeVisible()
  // Chaque circuit proposé est dessiné posé dans la pièce.
  for (const idee of await page.locator('.idee').all()) {
    await expect(idee.locator('.plan-piece')).toHaveAttribute('data-rotation', /^\d+$/)
    await expect(idee.locator('.plan-piece [data-voie]')).toBeVisible()
  }
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await page.getByLabel('Largeur', { exact: true }).fill('20')
  await expect(page.getByText('Indiquez les deux mesures')).toBeVisible()
  await expect(page.getByText('la pièce reste à 70 × 70 cm')).toBeVisible()
  // Plus de 20 m : ce n'est pas une pièce, et le début du nombre (200 cm) n'est pas retenu à sa place.
  await page.getByLabel('Largeur', { exact: true }).fill('')
  await page.getByLabel('Largeur', { exact: true }).pressSequentially('2001')
  await expect(page.getByText('Indiquez les deux mesures')).toBeVisible()
  await expect(page.getByText('la pièce reste à 70 × 70 cm')).toBeVisible()
})

test('un coffret ajouté par erreur, ou une caisse vidée, se rattrape', async ({ page }) => {
  await page.goto('/')
  const courbes = page.getByLabel('Nombre de pièces : Grande courbe')
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await expect(courbes).toHaveValue('32')
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await expect(courbes).toHaveValue('16')
  // L'offre d'annulation ne sert qu'une fois.
  await expect(page.getByRole('button', { name: 'Annuler ce changement' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Vider la caisse' }).click()
  await expect(courbes).toHaveValue('0')
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await expect(courbes).toHaveValue('16')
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
  await expect(page.locator('.pour-impression .plan')).toBeVisible()
  // Le cadre vide de la vue 3D ne s'imprime pas non plus.
  await expect(page.locator('.tapis:has(.scene)')).toBeHidden()
  await expect(page.locator('canvas')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeHidden()
})

test('une mesure fausse est désignée par son nom', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Réglages' }).click()
  await page.getByLabel(/Cercle de 8/).fill('5')
  await page.getByRole('button', { name: 'Enregistrer mes mesures' }).click()
  await expect(page.getByRole('status')).toContainText('Cercle : la largeur doit être entre 20 et 90 cm')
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

test('le menu : aucun nom d’onglet ne passe sous les roues de son wagon', async ({ page }) => {
  // Le 26/12, sur un téléphone, « Mes circuits » tenait sur deux lignes et la seconde passait sous les roues ;
  // à 320 px, « rails » disparaissait tout entier derrière celles du wagon allumé.
  for (const largeur of [390, 320]) {
    await page.setViewportSize({ width: largeur, height: 700 })
    await page.goto('/')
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
    await page.goto('/')
    await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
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
