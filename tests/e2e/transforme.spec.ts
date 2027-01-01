import { expect, test, type Page } from '@playwright/test'
import { arriver, arriverAvec, jeNeLaTrouvePas, passerLePlateau, remplirCaisse } from './entree'
import { caisses50 } from '../unit/caisses'
import { semerAuPremierChargement } from './memoire'
import { decoder, encoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { transformer } from '../../src/domaine/transforme'
import { CLE_TRANSFORME } from '../../src/etat/transformationGardee'

const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true })
const images = process.env.IMAGES_TRANSFORME
const G = { piece: 'courbe-grande', sens: 1 } as const
const L = { piece: 'droite-longue' }
const OVALE = { id: 'b', nom: 'L’ovale', elements: [G, G, G, G, L, G, G, G, G, L] }

async function photo(page: Page, nom: string) {
  if (images) await page.screenshot({ path: `${images}/${test.info().project.name}-${nom}.png`, fullPage: true })
}

async function monter(page: Page) {
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await bouton(page, 'On l’a monté !').click()
}

test('« Transforme-le » : on enlève puis on pose, rail par rail, jusqu’au nouveau circuit', async ({ page }) => {
  await monter(page)
  await bouton(page, 'Transforme-le').click()
  await expect(page.getByRole('heading', { name: 'Transforme-le', level: 1 })).toBeFocused()
  const resume = page.locator('.transforme .consigne')
  await expect(resume).toHaveText(/^Laisse \d+\srails? en place\. Tu en enlèves \d+, puis tu en poses \d+\.$/)
  const [gardes, enleves, poses] = (await resume.textContent())!.match(/\d+/g)!.map(Number) as [number, number, number]
  expect(gardes).toBeGreaterThan(0)
  const rails = (etat: string) => page.locator(`.plan-transforme [data-rail="${etat}"]`)
  await expect(rails('reste')).toHaveCount(gardes)
  await expect(rails('present')).toHaveCount(enleves)
  await expect(rails('futur')).toHaveCount(poses)
  // Tout le tapis est dans le cadre : aucun rail ne dépasse du dessin.
  const dehors = () =>
    page.locator('.plan-transforme').evaluate((svg) => {
      const c = svg.getBoundingClientRect()
      return [...svg.querySelectorAll('[data-rail]')].filter((r) => {
        const b = r.getBoundingClientRect()
        return b.left < c.left - 1 || b.right > c.right + 1 || b.top < c.top - 1 || b.bottom > c.bottom + 1
      }).length
    })
  expect(await dehors()).toBe(0)
  await photo(page, '1-apercu')

  await bouton(page, 'C’est parti').click()
  const rang = page.locator('.transforme .rang').first()
  const total = enleves + poses
  await expect(rang).toHaveText(`Geste 1 sur ${total}`)
  await expect(rails('ici')).toHaveCount(1)
  await expect(resume).toHaveText('Enlève le rail marqué d’une croix.')
  await photo(page, '2-enleve')
  const fait = bouton(page, 'C’est fait')
  expect((await fait.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  // Un petit doigt tape deux fois : un seul geste passe.
  await expect(fait).not.toHaveAttribute('aria-disabled')
  await fait.dblclick()
  await expect(rang).toHaveText(`Geste 2 sur ${total}`)
  for (let i = 2; i <= total; i++) {
    await expect(rang).toHaveText(`Geste ${i} sur ${total}`)
    await expect(rails('reste')).toHaveCount(gardes)
    if (i === enleves + 1) {
      await expect(rails('present')).toHaveCount(0)
      await expect(resume).toHaveText('Pose ce rail à la place marquée d’un plus.')
      await photo(page, '3-pose')
    }
    await expect(fait).not.toHaveAttribute('aria-disabled')
    await fait.click()
  }
  await expect(resume).toHaveText('C’est transformé ! Fais rouler ton train.')
  await expect(rails('reste')).toHaveCount(gardes)
  await expect(rails('present')).toHaveCount(poses)
  await photo(page, '4-fini')
  const voir = bouton(page, 'Voir le nouveau circuit')
  await expect(voir).not.toHaveAttribute('aria-disabled')
  await voir.click()
  await expect(page.locator('.fiche h1')).not.toHaveText('Le petit tour')
  await expect(bouton(page, 'Monter ce circuit')).toBeVisible()
  // Il est monté : marqué sans retaper « On l'a monté ! », on peut le transformer à son tour (issue 1084).
  await expect(page.getByText('Bravo, tu l’as monté !')).toBeVisible()
  await bouton(page, 'Transforme-le').click()
  await expect(page.getByRole('heading', { name: 'Transforme-le', level: 1 })).toBeFocused()
})

test('à 320 px et texte à 200 %, rien ne déborde et les boutons gardent 60 px ; le retour ramène à son bouton', async ({ page }) => {
  await monter(page)
  await page.setViewportSize({ width: 320, height: 640 })
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  await bouton(page, 'Transforme-le').click()
  for (const nom of ['C’est parti', 'C’est fait']) {
    const b = bouton(page, nom)
    await expect(b).not.toHaveAttribute('aria-disabled')
    const cadre = (await b.boundingBox())!
    expect(cadre.height).toBeGreaterThanOrEqual(60)
    expect(cadre.x + cadre.width).toBeLessThanOrEqual(320)
    expect(await page.evaluate(() => [...document.querySelectorAll('.transforme *')].filter((e) => e.getBoundingClientRect().right > 321 && !e.closest('svg')).map((e) => `${e.tagName}.${e.getAttribute('class')} ${Math.round(e.getBoundingClientRect().right)}`))).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    await photo(page, `5-petit-${nom === 'C’est parti' ? 'apercu' : 'geste'}`)
    if (nom === 'C’est parti') await b.click()
  }
  await page.getByRole('button', { name: 'Retour au circuit' }).click()
  await expect(bouton(page, 'Reprendre « Transforme-le »')).toBeFocused()
})

/** Un circuit reçu par lien, marqué monté, puis transformé. */
async function transformerLeLien(page: Page, code: string) {
  await page.goto(`/#circuit=${code}&nom=Essai`)
  await page.reload()
  await bouton(page, 'On l’a monté !').click()
  await bouton(page, 'Transforme-le').click()
}

test('sans autre circuit possible avec ces rails, on le dit, et le retour reste là', async ({ page }) => {
  await transformerLeLien(page, 'GGGGGGGG')
  await expect(page.locator('.transforme .consigne')).toHaveText('Je ne trouve pas d’autre circuit qui garde des rails en place.')
  await expect(page.locator('.plan-transforme')).toHaveCount(0)
  await expect(page.locator('.transforme .actions button')).toHaveCount(0)
  await page.getByRole('button', { name: 'Retour au circuit' }).click()
  await expect(page.locator('.fiche h1')).toHaveText('Essai')
})

test('un aiguillage montre sa branche sur le tapis : on voit de quel côté le poser', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page, 1, { 'aiguillage-gauche': 2 })
  await transformerLeLien(page, 'GGGGYGGGGY')
  await expect(page.locator('.transforme .consigne')).toHaveText(/^Laisse /)
  await expect(page.locator('.plan-transforme [data-branche]').first()).toBeVisible()
  await photo(page, '6-aiguillage')
})

test('un pont reçu par lien, caisse vide : on enlève le tunnel que le guide avait fait poser', async ({ page }) => {
  await transformerLeLien(page, 'LLGGGGMNGGGG')
  await bouton(page, 'C’est parti').click()
  const consigne = page.locator('.transforme .consigne')
  const dites: string[] = []
  const fait = bouton(page, 'C’est fait')
  while (await fait.isVisible()) {
    dites.push((await consigne.textContent())!)
    const rang = await page.locator('.transforme .rang').first().textContent()
    await expect(fait).not.toHaveAttribute('aria-disabled')
    await fait.click()
    await expect(page.locator('.transforme .rang').filter({ hasText: rang! })).toHaveCount(0)
  }
  expect(dites.filter((d) => /pilier|tunnel/.test(d))).toEqual(['Enlève le tunnel.'])
})

for (const [largeur, hauteur] of [[320, 568], [700, 390], [390, 700]] as const) {
  test(`à ${largeur} × ${hauteur}, le rail du geste et « C’est fait » se voient ensemble, sans défiler`, async ({ page }, info) => {
    await monter(page)
    await bouton(page, 'Transforme-le').click()
    await page.setViewportSize({ width: largeur, height: hauteur })
    await bouton(page, 'C’est parti').click()
    const fait = bouton(page, 'C’est fait')
    const rang = page.locator('.transforme .rang').first()
    await expect(rang).toHaveText(/^Geste 1 sur \d+$/)
    const total = Number((await rang.textContent())!.match(/\d+$/)![0])
    for (let i = 1; i <= total; i++) {
      await expect(rang).toHaveText(`Geste ${i} sur ${total}`)
      await expect(fait).toBeInViewport({ ratio: 1 })
      await expect(page.locator('.plan-transforme :is([data-rail="ici"], [data-support="ici"])')).toBeInViewport({ ratio: 0.99 })
      await expect(page.locator('.transforme .consigne')).toBeInViewport({ ratio: 1 })
      // Un plan trop petit ne montre plus rien.
      expect((await page.locator('.plan-transforme').boundingBox())!.height).toBeGreaterThanOrEqual(150)
      await page.screenshot({ path: info.outputPath(`geste-${i}.png`) })
      await expect(fait).not.toHaveAttribute('aria-disabled')
      await fait.click()
    }
  })
}

test('un rail introuvable au montage n’est pas compté comme posé sur le tapis', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await page.goto('/#circuit=GGGGLGGGGL&nom=Essai')
  await page.reload()
  await bouton(page, 'Monter ce circuit').click()
  await passerLePlateau(page)
  const pose = bouton(page, 'Pièce posée')
  const suite = async () => {
    await expect(pose).not.toHaveAttribute('aria-disabled', 'true')
  }
  await suite()
  await jeNeLaTrouvePas(page)
  for (let i = 2; i <= 10; i++) {
    await expect(page.locator('.montage .etape .rang')).toHaveText(`Pièce ${i} sur 10`)
    await suite()
    await pose.click()
  }
  await expect(bouton(page, 'On l’a monté !')).not.toHaveAttribute('aria-disabled', 'true')
  await bouton(page, 'On l’a monté !').click()
  // Un double appui sur « On l’a monté ! » ne choisit pas la suite : on attend, comme une main.
  await page.waitForTimeout(1500)
  await bouton(page, 'Transforme-le').click()
  const resume = page.locator('.transforme .consigne')
  await expect(resume).toHaveText(/^Laisse \d+\srails? en place/)
  const [gardes, enleves] = (await resume.textContent())!.match(/\d+/g)!.map(Number) as [number, number]
  // Neuf rails sur le tapis, pas dix : la place restée vide ne se laisse ni ne s'enlève.
  expect(gardes + enleves).toBe(9)
})

test('quitter ou recharger en route : la transformation reprend à son geste', async ({ page }) => {
  await monter(page)
  await bouton(page, 'Transforme-le').click()
  await bouton(page, 'C’est parti').click()
  const rang = page.locator('.transforme .rang').first()
  const fait = bouton(page, 'C’est fait')
  await expect(fait).not.toHaveAttribute('aria-disabled')
  await fait.click()
  await expect(rang).toHaveText(/^Geste 2 sur \d+$/)
  const geste = (await rang.textContent())!
  await page.getByRole('button', { name: 'Retour au circuit' }).click()
  // Le bouton dit qu'un geste attend (issue 1098).
  const reprendre = bouton(page, 'Reprendre « Transforme-le »')
  await reprendre.click()
  await expect(rang).toHaveText(geste)
  await page.reload()
  await reprendre.click()
  await expect(rang).toHaveText(geste)
})

for (const [largeur, hauteur] of [[320, 568], [390, 700], [700, 390]] as const) {
  test(`à ${largeur} × ${hauteur}, « C’est parti » se voit dès l’ouverture, avec le plan et ce qui va changer (issue 1083)`, async ({ page }, info) => {
    await monter(page)
    await bouton(page, 'Transforme-le').click()
    await page.setViewportSize({ width: largeur, height: hauteur })
    const parti = bouton(page, 'C’est parti')
    await expect(page.locator('.transforme .consigne')).toHaveText(/^Laisse /)
    await page.screenshot({ path: info.outputPath('apercu.png') })
    await expect(parti).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.transforme .consigne')).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('heading', { name: 'Transforme-le', level: 1 })).toBeInViewport({ ratio: 1 })
    expect((await page.locator('.plan-transforme').boundingBox())!.height).toBeGreaterThanOrEqual(150)
    expect((await parti.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  })
}

test('« Jeu tranquille » : le nouveau circuit n’a pas de drapeau, mais c’est lui qu’on range (issue 1084)', async ({ page }) => {
  await monter(page)
  await page.evaluate(() => localStorage.setItem('tchoutchou-jeu-tranquille-v1', 'oui'))
  await page.reload()
  await bouton(page, 'Transforme-le').click()
  await bouton(page, 'C’est parti').click()
  const fait = bouton(page, 'C’est fait')
  const rang = page.locator('.transforme .rang').first()
  await expect(rang).toHaveText(/^Geste 1 sur \d+$/)
  const total = Number((await rang.textContent())!.match(/\d+$/)![0])
  for (let i = 1; i <= total; i++) {
    await expect(rang).toHaveText(`Geste ${i} sur ${total}`)
    await expect(fait).not.toHaveAttribute('aria-disabled')
    await fait.click()
  }
  const voir = bouton(page, 'Voir le nouveau circuit')
  await expect(voir).not.toHaveAttribute('aria-disabled')
  await voir.click()
  const etat = await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state)
  expect(etat.favoris).toHaveLength(1)
  await expect(page.getByText('Bravo, tu l’as monté !')).toHaveCount(0)
  expect(etat.rangement.circuit).not.toBe(null)
  // Les lettres du nouveau circuit, une par rail : dix, contre huit au petit tour.
  expect(etat.rangement.circuit).toHaveLength(10)
})

test('avec « Ma pièce » dessinée, la recherche reçoit l’endroit où le circuit est posé (issue 1082)', async ({ page }) => {
  await page.addInitScript(() => {
    const vrai = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (this: Worker, message: { transforme?: unknown; place?: unknown }) {
      if (message.transforme) (window as unknown as { place: unknown }).place = message.place ?? null
      vrai.call(this, message)
    } as typeof vrai
  })
  await arriverAvec(page, { inventaire: caisses50(1), graine: 1, piece: { largeur: 3000, profondeur: 2500, meubles: [] }, favoris: [{ circuit: OVALE, ajoute: 1, monte: { dernier: 1764547200000, fois: 1 } }] })
  await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit L’ovale' }).click()
  await bouton(page, 'Transforme-le').click()
  await expect(bouton(page, 'C’est parti')).toBeVisible()
  const place = await page.evaluate(() => (window as unknown as { place: unknown }).place)
  expect(place).toMatchObject({ piece: { largeur: 3000, profondeur: 2500 }, pose: { x: expect.any(Number), y: expect.any(Number), rotation: 0 } })
})

test('la fiche du nouveau circuit le montre tourné comme sur le tapis (issue 1081)', async ({ page }) => {
  // La transformation au bout de ses gestes, le nouveau circuit tourné d'un quart de tour sur le tapis.
  const cat = indexer(catalogue(COTES_DEFAUT))
  const nouveau = { id: 'n', nom: 'Le long', elements: decoder('GGLLGGGGLLGG')! }
  const transformation = transformer({ ...OVALE, elements: [...OVALE.elements] }, [nouveau], caisses50(1), cat)!
  expect(transformation.origine.cap % 360).not.toBe(0)
  const attendu = String((((-transformation.origine.cap % 360) + 360) % 360))
  await semerAuPremierChargement(page, { inventaire: caisses50(1), graine: 1, favoris: [{ circuit: OVALE, ajoute: 1, monte: { dernier: 1764547200000, fois: 1 } }] })
  await page.addInitScript(
    ([cle, texte]) => {
      if (sessionStorage.getItem('deja-transforme')) return
      sessionStorage.setItem('deja-transforme', '1')
      localStorage.setItem(cle!, texte!)
    },
    [CLE_TRANSFORME, JSON.stringify({ de: `${encoder(OVALE)} `, geste: transformation.pas.length, transformation })],
  )
  await page.goto('/')
  await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit L’ovale' }).click()
  await bouton(page, 'Reprendre « Transforme-le »').click()
  const voir = bouton(page, 'Voir le nouveau circuit')
  await expect(voir).not.toHaveAttribute('aria-disabled')
  await voir.click()
  const plan = page.locator('.fiche svg.plan').first()
  await expect(plan).toHaveAttribute('data-sens', attendu)
  // Et encore après un rechargement.
  await page.reload()
  await expect(plan).toHaveAttribute('data-sens', attendu)
})
