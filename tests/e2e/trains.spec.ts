import { arriver, recharger, remplirCaisse, deuxAppuis } from './entree'
import { expect, test, type Page } from '@playwright/test'
import { semerAChaqueChargement } from './memoire'

const GENRES = ['Locomotive', 'Wagon de marchandises', 'Voiture de voyageurs'] as const
const nombre = (page: Page, nom: string) => page.getByLabel(`Nombre de véhicules : ${nom}`)
const plus = (page: Page, nom: string) => page.getByRole('button', { name: `Ajouter un véhicule : ${nom}` })
const moins = (page: Page, nom: string) => page.getByRole('button', { name: `Retirer un véhicule : ${nom}` })
const garde = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.materiel)

interface Sonde {
  tour: number
  voie: number
  vehicules: { genre: string }[]
  dessin: { appels: number; triangles: number }
}
const sonde = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => Sonde }).sonde())
const genres = async (page: Page) => (await sonde(page)).vehicules.map((v) => v.genre)

/** Ouvre un circuit en relief, la caisse étant déjà remplie. */
async function enRelief(page: Page, circuit: string) {
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.getByRole('button', { name: `Ouvrir le circuit ${circuit}` }).click()
  await page.getByRole('button', { name: 'En relief' }).click()
  // Sans carte graphique et machine chargée, la première image peut mettre longtemps à venir.
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', /\d+/, { timeout: 30_000 })
}

test('« Mes trains » : on compte ses locomotives, wagons et voitures, et c’est gardé', async ({ page }) => {
  await arriver(page)
  await expect(page.getByRole('heading', { name: 'Mes trains' })).toBeVisible()
  for (const nom of GENRES) {
    await expect(nombre(page, nom)).toHaveValue('0')
    await expect(moins(page, nom)).toBeDisabled()
  }
  await plus(page, 'Locomotive').click()
  await plus(page, 'Wagon de marchandises').click()
  await plus(page, 'Wagon de marchandises').click()
  await plus(page, 'Wagon de marchandises').click()
  await moins(page, 'Wagon de marchandises').click()
  await nombre(page, 'Voiture de voyageurs').fill('4')
  await expect(nombre(page, 'Locomotive')).toHaveValue('1')
  await expect(nombre(page, 'Wagon de marchandises')).toHaveValue('2')
  expect(await garde(page)).toEqual({ locomotive: 1, wagon: 2, voiture: 4 })
  // Les véhicules ne sont pas des rails : sans rail, on ne propose que des circuits d’essai.
  await expect(page.getByRole('button', { name: 'Voir des circuits d’essai' })).toBeVisible()
  await expect(page.getByText('7 véhicules dans la caisse')).toBeVisible()

  await recharger(page)
  await expect(nombre(page, 'Locomotive')).toHaveValue('1')
  await expect(nombre(page, 'Wagon de marchandises')).toHaveValue('2')
  await expect(nombre(page, 'Voiture de voyageurs')).toHaveValue('4')
})

test('un nombre démesuré est ramené à 99, et le champ le montre en le quittant', async ({ page }) => {
  await arriver(page)
  await nombre(page, 'Locomotive').fill('5000')
  await nombre(page, 'Locomotive').blur()
  await expect(nombre(page, 'Locomotive')).toHaveValue('99')
  expect(await garde(page)).toEqual({ locomotive: 99, wagon: 0, voiture: 0 })
})

test('les coffrets avec un train ajoutent leurs véhicules, à vérifier sur la boîte ; l’annulation les retire', async ({ page }) => {
  await arriver(page)
  await expect(page.getByText(/à vérifier sur votre boîte/)).toBeVisible()
  await expect(page.getByText(/trois véhicules \(une locomotive et deux wagons\)/)).toBeVisible()
  await page.getByRole('button', { name: /Ajouter Lillabo 45/ }).click()
  await expect(nombre(page, 'Locomotive')).toHaveValue('1')
  await expect(nombre(page, 'Wagon de marchandises')).toHaveValue('2')
  await expect(nombre(page, 'Voiture de voyageurs')).toHaveValue('0')
  await expect(page.getByText('26 pièces dans la caisse, dont 18 rails, et 3 véhicules.')).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'La caisse vient de changer' })).toContainText('26 pièces et 3 véhicules maintenant.')
  await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).click()
  await expect(nombre(page, 'Locomotive')).toHaveValue('2')
  await expect(nombre(page, 'Wagon de marchandises')).toHaveValue('4')
  // Le coffret de rails seuls n'apporte aucun véhicule.
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await expect(nombre(page, 'Locomotive')).toHaveValue('2')
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).click()
  await expect(nombre(page, 'Wagon de marchandises')).toHaveValue('6')
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await expect(nombre(page, 'Locomotive')).toHaveValue('2')
  await expect(nombre(page, 'Wagon de marchandises')).toHaveValue('4')
})

test('vider la caisse range aussi les trains, et se rattrape', async ({ page }) => {
  await arriver(page)
  await plus(page, 'Locomotive').click()
  // Des trains sans un seul rail : la caisse n'est pas vide, elle se vide.
  await deuxAppuis(page.getByRole('button', { name: 'Vider la caisse' }))
  await expect(nombre(page, 'Locomotive')).toHaveValue('0')
  await expect(page.getByText('Pour recevoir des idées de circuits, dites ce qu’il y a dans la caisse.')).toBeVisible()
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await expect(nombre(page, 'Locomotive')).toHaveValue('1')
})

test('une sauvegarde d’avant « Mes trains » s’ouvre avec ses rails, et aucun véhicule compté', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('tchoutchou-v1')) {
      localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: { 'courbe-grande': 8, 'droite-longue': 2 }, favoris: [] }, version: 0 }))
    }
  })
  await arriver(page)
  await expect(page.getByLabel('Nombre de pièces : Grande courbe')).toHaveValue('8')
  for (const nom of GENRES) await expect(nombre(page, nom)).toHaveValue('0')
  await expect(page.getByText('10 pièces dans la caisse, dont 10 rails.')).toBeVisible()
  await plus(page, 'Voiture de voyageurs').click()
  expect(await garde(page)).toEqual({ locomotive: 0, wagon: 0, voiture: 1 })
})

test('des trains abîmés dans la sauvegarde ne bloquent rien', async ({ page }) => {
  await semerAChaqueChargement(page, { inventaire: { 'courbe-grande': 8 }, materiel: { locomotive: 'beaucoup', wagon: -3, voiture: 2.7 } })
  await arriver(page)
  await expect(nombre(page, 'Locomotive')).toHaveValue('0')
  await expect(nombre(page, 'Wagon de marchandises')).toHaveValue('0')
  await expect(nombre(page, 'Voiture de voyageurs')).toHaveValue('2')
})

test('au clavier : chaque compteur se règle sans souris, et dit son nom', async ({ page }) => {
  await arriver(page)
  await plus(page, 'Locomotive').focus()
  await page.keyboard.press('Enter')
  await expect(nombre(page, 'Locomotive')).toHaveValue('1')
  await expect(plus(page, 'Locomotive')).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(nombre(page, 'Locomotive')).toBeFocused()
  // Le nombre est sélectionné à l'entrée : taper le remplace.
  await page.keyboard.type('3')
  await expect(nombre(page, 'Locomotive')).toHaveValue('3')
  await page.keyboard.press('Shift+Tab')
  await expect(moins(page, 'Locomotive')).toBeFocused()
  await page.keyboard.press('Space')
  await expect(nombre(page, 'Locomotive')).toHaveValue('2')
  // La partie se trouve par son titre, et la liste dit ce qu'elle compte.
  await expect(page.getByRole('list', { name: 'Mes trains' }).getByRole('listitem')).toHaveCount(3)
})

for (const fenetre of [
  { nom: 'téléphone 390 × 844', width: 390, height: 844 },
  { nom: 'ordinateur 1280 × 800', width: 1280, height: 800 },
  { nom: 'petit téléphone 320 × 568', width: 320, height: 568 },
  // Les largeurs où les noms étaient coupés en plein mot : « Locomotiv-e », « marchandise-s ».
  { nom: 'téléphone étroit 360 × 740', width: 360, height: 740 },
  { nom: 'grand téléphone 412 × 915', width: 412, height: 915 },
  { nom: 'grand téléphone 414 × 896', width: 414, height: 896 },
]) {
  test(`${fenetre.nom} : les compteurs de trains tiennent dans la page, assez gros pour un doigt, jamais sous le menu`, async ({ page }) => {
    await page.setViewportSize({ width: fenetre.width, height: fenetre.height })
    await arriver(page)
    await page.getByRole('button', { name: /Ajouter Lillabo 45/ }).click()
    const menu = page.getByRole('navigation', { name: 'Menu principal' })
    for (const nom of GENRES) {
      for (const cible of [moins(page, nom), nombre(page, nom), plus(page, nom)]) {
        await cible.scrollIntoViewIfNeeded()
        const b = (await cible.boundingBox())!
        expect(b.width, `${nom} : largeur`).toBeGreaterThanOrEqual(39)
        expect(b.height, `${nom} : hauteur`).toBeGreaterThanOrEqual(39)
        // Plus et moins : 48 px au moins, la taille d'un bout de doigt.
        if ((await cible.evaluate((el) => el.tagName)) === 'BUTTON') {
          expect(b.width, `${nom} : largeur du bouton`).toBeGreaterThanOrEqual(48)
          expect(b.height, `${nom} : hauteur du bouton`).toBeGreaterThanOrEqual(48)
        }
        expect(b.x, `${nom} : bord gauche`).toBeGreaterThanOrEqual(0)
        expect(b.x + b.width, `${nom} : bord droit`).toBeLessThanOrEqual(fenetre.width)
        // Rien n'est dessiné par-dessus, ni le menu ni une barre collée.
        const dessus = await cible.evaluate((el) => {
          const r = el.getBoundingClientRect()
          const vu = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          return vu !== null && (vu === el || el.contains(vu))
        })
        expect(dessus, `${nom} : recouvert`).toBe(true)
        const m = (await menu.boundingBox())!
        expect(b.y + b.height, `${nom} : sous le menu`).toBeLessThanOrEqual(m.y + 0.5)
      }
    }
    // La note sur les coffrets et celle sur le train en relief se lisent en entier, sans défilement de côté.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    // Le nom du véhicule n'est jamais coupé ni recouvert par son compteur.
    const chevauchements = await page.locator('.vehicule').evaluateAll((lignes) =>
      lignes.flatMap((l) => {
        const nom = l.querySelector('.nom')!.getBoundingClientRect()
        const compteur = l.querySelector('.compteur')!.getBoundingClientRect()
        const cote = nom.right <= compteur.left + 0.5 || compteur.top >= nom.bottom - 0.5
        return cote && nom.width > 40 ? [] : [l.textContent ?? '']
      }),
    )
    expect(chevauchements).toEqual([])
    // Aucun mot coupé en deux (« marchandis-es ») : chaque mot du nom tient sur une seule ligne.
    const coupes = await page.locator('.vehicule .nom').evaluateAll((noms) =>
      noms.flatMap((nom) => {
        const coupes: string[] = []
        const marche = document.createTreeWalker(nom, NodeFilter.SHOW_TEXT)
        for (let n = marche.nextNode(); n; n = marche.nextNode()) {
          for (const mot of (n.textContent ?? '').matchAll(/\S+/g)) {
            const r = document.createRange()
            r.setStart(n, mot.index)
            r.setEnd(n, mot.index + mot[0].length)
            if (r.getClientRects().length !== 1) coupes.push(mot[0])
          }
        }
        return coupes
      }),
    )
    expect(coupes, 'mots coupés').toEqual([])
  })
}

for (const largeur of [320, 390, 412]) {
  test(`${largeur} px : les boutons plus et moins des rails font 48 px au moins, sans couper un nom de rail`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 844 })
    await arriver(page)
    await page.getByRole('button', { name: /Ajouter Lillabo 45/ }).click()
    const boutons = await page.locator('.piece .compteur button').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect()).map((r) => Math.min(r.width, r.height)))
    expect(boutons.length).toBeGreaterThan(10)
    expect(Math.min(...boutons)).toBeGreaterThanOrEqual(48)
    const coupes = await page.locator('.piece .nom').evaluateAll((noms) =>
      noms.flatMap((nom) => {
        const coupes: string[] = []
        const marche = document.createTreeWalker(nom, NodeFilter.SHOW_TEXT)
        for (let n = marche.nextNode(); n; n = marche.nextNode()) {
          for (const mot of (n.textContent ?? '').matchAll(/\S+/g)) {
            const r = document.createRange()
            r.setStart(n, mot.index)
            r.setEnd(n, mot.index + mot[0].length)
            if (r.getClientRects().length !== 1) coupes.push(mot[0])
          }
        }
        return coupes
      }),
    )
    expect(coupes, 'mots coupés').toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  })
}

test('un nombre n’est jamais séparé de son mot, ni un deux-points rejeté en début de ligne', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await arriver(page)
  await nombre(page, 'Voiture de voyageurs').fill('2')
  await page.getByRole('button', { name: /Ajouter Lillabo 45/ }).click()
  const brut = (selecteur: string) => page.locator(selecteur).evaluate((el) => el.textContent ?? '')
  // Des espaces insécables : « 5 véhicules » et « changer : » restent d'un seul tenant.
  expect(await brut('.chapo')).toContain('26\u00a0pièces dans la caisse, dont 18\u00a0rails, et 5\u00a0véhicules.')
  expect(await brut('.annulation')).toContain('La caisse vient de changer\u00a0: 26\u00a0pièces et 5\u00a0véhicules maintenant.')
  const fautes = await page.locator('.page p').evaluateAll((ps) => ps.map((p) => p.textContent ?? '').filter((t) => / [:;!?»]|« /.test(t)))
  expect(fautes, 'espace ordinaire devant une ponctuation double').toEqual([])
  // Les véhicules seuls, sans rail.
  await deuxAppuis(page.getByRole('button', { name: 'Vider la caisse' }))
  await nombre(page, 'Locomotive').fill('2')
  expect(await brut('.chapo')).toContain('2\u00a0véhicules dans la caisse')
})

test.describe('le train en relief', () => {
  // La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
  test.describe.configure({ timeout: 120_000 })

  test('sans rien compter, le train reste celui d’avant : la locomotive et deux voitures', async ({ page }) => {
    await arriver(page)
    await remplirCaisse(page)
    await enRelief(page, 'Le huit')
    expect(await genres(page)).toEqual(['locomotive', 'voiture', 'voiture'])
  })

  test('le train a les véhicules comptés : la locomotive devant, puis les wagons, puis les voitures', async ({ page }) => {
    const erreurs: string[] = []
    page.on('pageerror', (e) => erreurs.push(String(e)))
    await arriver(page)
    await remplirCaisse(page)
    await plus(page, 'Locomotive').click()
    await nombre(page, 'Wagon de marchandises').fill('3')
    await nombre(page, 'Voiture de voyageurs').fill('1')
    await enRelief(page, 'Le huit')
    expect(await genres(page)).toEqual(['locomotive', 'wagon', 'wagon', 'wagon', 'voiture'])
    // Changer de train garde la composition comptée.
    await page.getByRole('button', { name: 'Changer de train' }).click()
    await page.getByRole('button', { name: 'Locomotive vapeur' }).click()
    await expect.poll(() => genres(page)).toEqual(['locomotive', 'wagon', 'wagon', 'wagon', 'voiture'])
    // Depuis la cabine aussi.
    await page.getByRole('button', { name: 'Dans la locomotive' }).click()
    await expect(page.locator('canvas')).toHaveAttribute('data-vue', 'locomotive')
    expect(await genres(page)).toHaveLength(5)
    expect(erreurs).toEqual([])
  })

  test('le compte dit combien de véhicules suivent, le train choisi à quoi ils ressemblent ; une rame qui ne se défait pas garde les siens', async ({ page }) => {
    const erreurs: string[] = []
    page.on('pageerror', (e) => erreurs.push(String(e)))
    await arriver(page)
    await remplirCaisse(page)
    await plus(page, 'Locomotive').click()
    await nombre(page, 'Wagon de marchandises').fill('3')
    await nombre(page, 'Voiture de voyageurs').fill('1')
    // L'écran où l'on compte annonce la règle, deux-points tenu à son mot.
    await expect(page.locator('.note', { hasText: 'combien de véhicules suivent la locomotive' })).toContainText('ne se défont pas\u00a0: ils gardent leurs véhicules à eux')
    await enRelief(page, 'Le huit')
    const choisir = async (train: string) => {
      await page.getByRole('button', { name: 'Changer de train' }).click()
      await page.getByRole('button', { name: train, exact: true }).click()
    }
    // Quatre véhicules comptés : quatre voitures à étage derrière le train régional, quatre wagons derrière la locomotive de marchandises.
    await choisir('Train régional à étage')
    await expect.poll(() => genres(page)).toEqual(['locomotive', 'voiture', 'voiture', 'voiture', 'voiture'])
    await choisir('Locomotive de marchandises')
    await expect.poll(() => genres(page)).toEqual(['locomotive', 'wagon', 'wagon', 'wagon', 'wagon'])
    // Ces trois rames ne se défont pas : quatre caisses, trois véhicules, un seul.
    await choisir('Tram-train de l’Ouest lyonnais')
    await expect.poll(() => genres(page)).toEqual(['locomotive', 'voiture', 'voiture', 'voiture'])
    await choisir('Train à grande vitesse')
    await expect.poll(() => genres(page)).toEqual(['locomotive', 'voiture', 'voiture'])
    await choisir('Petit autorail bleu')
    await expect.poll(() => genres(page)).toEqual(['locomotive'])
    // De retour sur un train de bois d'origine, les wagons et la voiture comptés reviennent tels quels.
    await choisir('Locomotive diesel')
    await expect.poll(() => genres(page)).toEqual(['locomotive', 'wagon', 'wagon', 'wagon', 'voiture'])
    expect(erreurs).toEqual([])
  })

  test('une seule locomotive compte : le train n’a qu’elle', async ({ page }) => {
    await arriver(page)
    await remplirCaisse(page)
    await plus(page, 'Locomotive').click()
    await enRelief(page, 'Le huit')
    expect(await genres(page)).toEqual(['locomotive'])
  })

  test('le petit train du plan a autant de véhicules que celui du relief', async ({ page }) => {
    const surLePlan = page.locator('.tapis .train-plan [data-voiture]:not([style*="none"])')
    await arriver(page)
    await remplirCaisse(page)
    // Une locomotive et aucun wagon : elle roule seule, sur le plan aussi.
    await plus(page, 'Locomotive').click()
    await page.getByRole('button', { name: 'Chercher des circuits' }).click()
    await page.getByRole('button', { name: 'Ouvrir le circuit Le huit' }).click()
    await page.getByRole('button', { name: 'Plan', exact: true }).click()
    await expect(surLePlan).toHaveCount(1)
    await page.getByRole('button', { name: 'En relief' }).click()
    await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', /\d+/, { timeout: 30_000 })
    expect(await genres(page)).toHaveLength(1)
    // Le tram-train ne se défait pas : quatre caisses, ici comme là.
    await page.getByRole('button', { name: 'Changer de train' }).click()
    await page.getByRole('button', { name: 'Tram-train de l’Ouest lyonnais' }).click()
    await expect.poll(() => genres(page)).toHaveLength(4)
    await page.getByRole('button', { name: 'Plan', exact: true }).click()
    await expect(surLePlan).toHaveCount(4)
  })

  test('cinquante wagons comptés : le train s’arrête à sept véhicules et ne se mord pas la queue, même sur le plus petit circuit', async ({ page }) => {
    await arriver(page)
    await remplirCaisse(page)
    await nombre(page, 'Wagon de marchandises').fill('50')
    await nombre(page, 'Voiture de voyageurs').fill('2')
    await enRelief(page, 'Le petit tour')
    const s = await sonde(page)
    expect(s.vehicules.map((v) => v.genre)).toEqual(['locomotive', 'wagon', 'wagon', 'wagon', 'wagon', 'voiture', 'voiture'])
    // Du nez de la locomotive à l'arrière de la dernière voiture : 388 mm, bien moins qu'un tour.
    expect(s.tour).toBeGreaterThan(388 + 60)
  })

  test('avec le train le plus long, sept véhicules, la vue reste légère', async ({ page }) => {
    await arriver(page)
    await remplirCaisse(page)
    await nombre(page, 'Wagon de marchandises').fill('3')
    await nombre(page, 'Voiture de voyageurs').fill('3')
    await enRelief(page, 'Le huit')
    for (const vue of ['En relief', 'Dans la locomotive']) {
      await page.getByRole('button', { name: vue }).click()
      await expect(page.locator('canvas')).toHaveAttribute('data-vue', vue === 'En relief' ? 'ensemble' : 'locomotive')
      await expect.poll(async () => (await sonde(page)).dessin.appels, { timeout: 15_000 }).toBeGreaterThan(0)
      // Mesuré le 27/12 en relief, caisses et voie fondues : 87 objets et 24 536 triangles par image, ombres comprises, 91 avec les clochettes.
      const { dessin, vehicules } = await sonde(page)
      expect(vehicules).toHaveLength(7)
      expect(dessin.appels, `${vue} : objets dessinés par image`).toBeLessThanOrEqual(100)
      expect(dessin.triangles, `${vue} : triangles par image`).toBeLessThanOrEqual(32_000)
    }
  })

  for (const compte of [
    { nom: 'le train compté perd des véhicules pour tenir sur les rails posés', materiel: { locomotive: 1, wagon: 3, voiture: 0 }, attendu: ['locomotive', 'wagon'] },
    { nom: 'sans rien compter, le train reste celui d’avant', materiel: null, attendu: ['locomotive', 'voiture', 'voiture'] },
  ]) {
    test(`sur une voie qui ne se referme pas, une seule droite longue : ${compte.nom}`, async ({ page }) => {
      await page.addInitScript((materiel) => {
        if (materiel) localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: { 'droite-longue': 1 }, materiel }, version: 0 }))
      }, compte.materiel)
      // Un lien partagé peut décrire une voie ouverte : l'atelier, lui, ne garde que des boucles.
      await page.goto('/#circuit=L&nom=Bout')
      await page.getByRole('button', { name: 'En relief' }).click()
      await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', /\d+/, { timeout: 30_000 })
      const s = await sonde(page)
      // 216 mm de rail ; le chemin du train, lui, compte aussi le retour au départ par le vide.
      expect(s.voie).toBeGreaterThan(200)
      expect(s.voie).toBeLessThan(232)
      expect(s.tour).toBeGreaterThan(s.voie + 100)
      expect(s.vehicules.map((v) => v.genre)).toEqual(compte.attendu)
    })
  }
})

test('vider la caisse : le bandeau dit que les trains sont partis aussi', async ({ page }) => {
  await arriver(page)
  await plus(page, 'Voiture de voyageurs').click()
  await plus(page, 'Voiture de voyageurs').click()
  await deuxAppuis(page.getByRole('button', { name: 'Vider la caisse' }))
  const bandeau = page.getByRole('status').filter({ hasText: 'La caisse' })
  await expect(bandeau).toContainText('Les trains sont partis aussi.')
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await expect(bandeau).not.toContainText('partis')
})

test('vider la caisse d’un seul véhicule : le bandeau ne parle pas « des trains »', async ({ page }) => {
  await arriver(page)
  await plus(page, 'Voiture de voyageurs').click()
  await deuxAppuis(page.getByRole('button', { name: 'Vider la caisse' }))
  const bandeau = page.getByRole('status').filter({ hasText: 'La caisse' })
  await expect(bandeau).toContainText('Le véhicule est parti aussi.')
})

test('sans train dans la caisse, la vider n’en parle pas', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await deuxAppuis(page.getByRole('button', { name: 'Vider la caisse' }))
  const bandeau = page.getByRole('status').filter({ hasText: 'La caisse' })
  await expect(bandeau).toContainText('0 pièce maintenant.')
  await expect(bandeau).not.toContainText('partis')
})

test('vider la caisse juste après un coffret : la phrase se lit, elle n’est pas rangée dans la barre', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await arriver(page)
  await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).click()
  await page.waitForTimeout(600)
  await deuxAppuis(page.getByRole('button', { name: 'Vider la caisse' }))
  const phrase = page.getByText('Les trains sont partis aussi.')
  await expect(phrase).toBeInViewport()
  expect((await phrase.boundingBox())!.width).toBeGreaterThan(100)
})
