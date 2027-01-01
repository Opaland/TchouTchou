import { expect, test, type Page } from '@playwright/test'
import { ouvrirReglages } from './porte'

// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 120_000 })

interface Sonde {
  vehicules: { roulis: number; secousse: number }[]
  fumee: number
}
const sonde = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => Sonde }).sonde())
const penche = (s: Sonde) => Math.max(...s.vehicules.map((v) => Math.abs(v.roulis)))
const secoue = (s: Sonde) => Math.max(...s.vehicules.map((v) => v.secousse))

/** Un rond à plat, en relief, lancé à pleine vitesse : le train à vapeur, ou celui à piles qu'on trouve en arrivant. */
async function rouler(page: Page, locomotive: 'vapeur' | 'piles' = 'vapeur') {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', /\d+/, { timeout: 30_000 })
  await page.locator('.scene').scrollIntoViewIfNeeded()
  if (locomotive === 'vapeur') {
    await page.getByRole('button', { name: 'Changer de train' }).click()
    await page.getByRole('button', { name: 'Locomotive vapeur' }).click()
  }
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  await expect.poll(async () => Number(await page.locator('canvas').getAttribute('data-vitesse')), { timeout: 30_000 }).toBeGreaterThan(260)
}
/** Le plus fort de chaque mouvement, sur quelques secondes de route. */
async function observer(page: Page) {
  const vu = { penche: 0, secoue: 0, fumee: 0 }
  for (let i = 0; i < 12; i++) {
    const s = await sonde(page)
    vu.penche = Math.max(vu.penche, penche(s))
    vu.secoue = Math.max(vu.secoue, secoue(s))
    vu.fumee = Math.max(vu.fumee, s.fumee)
    await page.waitForTimeout(250)
  }
  return vu
}
const interrupteurs = (page: Page) => page.getByRole('group', { name: 'Ce qui bouge sur le train' }).getByRole('checkbox')

for (const [nom, rang] of [['penche', 0], ['secoue', 1], ['fumee', 2]] as const) {
  test(`au calme : un mouvement arrêté (${nom}) l’est seul, les deux autres continuent`, async ({ page }) => {
    await page.goto('/')
    await ouvrirReglages(page)
    await interrupteurs(page).nth(rang).uncheck()
    await rouler(page)
    // Le sifflet ne doit rendre ni la fumée ni le sursaut arrêtés.
    await page.getByRole('button', { name: 'Sifflet du train' }).click()
    const vu = await observer(page)
    for (const autre of ['penche', 'secoue', 'fumee'] as const) {
      if (autre === nom) expect(vu[autre], autre).toBe(0)
      else expect(vu[autre], autre).toBeGreaterThan(0)
    }
  })
}

test.describe('avec « moins d’animations » sur l’appareil', () => {
  test.use({ reducedMotion: 'reduce' })

  test('le train ne penche, ne tressaute ni ne fume, et les Réglages le disent', async ({ page }) => {
    await page.goto('/')
    await ouvrirReglages(page)
    await expect(page.getByText('Votre appareil demande moins d’animations')).toBeVisible()
    for (const bouton of await interrupteurs(page).all()) {
      await expect(bouton).toBeDisabled()
      await expect(bouton).not.toBeChecked()
    }
    await rouler(page)
    expect(await observer(page)).toEqual({ penche: 0, secoue: 0, fumee: 0 })
  })
})

test.describe('mouvements réduits', () => {
  test.use({ reducedMotion: 'reduce' })

  test('« moins d’animations » : le train ne penche plus dans les virages', async ({ page }) => {
    await rouler(page)
    expect((await observer(page)).penche).toBe(0)
  })
})

test('au calme : la fumée arrêtée l’est aussi dans le jeu', async ({ page }) => {
  const fumees = () => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => { images: number; fumees: number } }).sonde())
  const jouer = async () => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Jouer', exact: true }).click()
    await page.getByRole('button', { name: /^Niveau 1,/ }).click()
    await expect.poll(async () => (await fumees()).images, { timeout: 60_000 }).toBeGreaterThan(2)
    return (await fumees()).fumees
  }
  expect(await jouer()).toBeGreaterThan(0)
  await page.goto('/')
  await ouvrirReglages(page)
  await page.getByRole('checkbox', { name: 'La locomotive à vapeur fume' }).uncheck()
  expect(await jouer()).toBe(0)
})

test('au calme : les volumes restent sur l’appareil, et les voix coupées ôtent le bouton « Écouter »', async ({ page }) => {
  // La voix de l'appareil, remplacée par un relevé de ce qu'on lui demande de dire.
  await page.addInitScript(() => {
    const dits: number[] = []
    Object.assign(window, { dits })
    window.speechSynthesis.speak = (phrase) => void dits.push(phrase.volume)
  })
  await page.goto('/')
  await ouvrirReglages(page)
  const groupe = (nom: string) => page.getByRole('group', { name: nom })
  for (const nom of ['Les bruits du train', 'Les voix', 'L’ambiance']) {
    await expect(groupe(nom).getByRole('radio', { name: 'Normal' })).toBeChecked()
    for (const cible of await groupe(nom).locator('label').all()) expect((await cible.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
  const revenir = async () => {
    await page.reload()
    await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Réglages' }).click()
  }
  await groupe('Les voix').getByRole('radio', { name: 'Doux' }).check()
  await revenir()
  await page.getByRole('button', { name: /^Écouter/ }).click()
  const dits = await page.evaluate(() => (window as unknown as { dits: number[] }).dits)
  expect(dits).toHaveLength(1)
  expect(dits[0]).toBeCloseTo(0.35, 2)
  await ouvrirReglages(page)
  await expect(groupe('Les voix').getByRole('radio', { name: 'Doux' })).toBeChecked()
  await groupe('Les voix').getByRole('radio', { name: 'Coupé' }).check()
  await revenir()
  await expect(page.getByLabel(/Pour entrer/)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Écouter/ })).toHaveCount(0)
})

test('au calme : les bruits du train « coupés » se taisent, « doux » baissent', async ({ page }) => {
  // Le même signal aux trois écoutes : le ronron calculé du train à piles, continu. Les enregistrements
  // arrivaient entre deux écoutes, et les « tchou » de la vapeur, lancés par la page, se raréfiaient
  // sur une machine chargée : « normal » se mesurait alors deux fois trop bas.
  await page.route(/\/sons\//, (route) => route.abort())
  // Une prise d'écoute à la sortie du son.
  await page.addInitScript(() => {
    const brancher = AudioNode.prototype.connect as (this: AudioNode, ...a: unknown[]) => unknown
    AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) {
      if (a[0] === this.context.destination) {
        const prise = this.context.createAnalyser()
        prise.fftSize = 2048
        Object.assign(window, { prise })
        brancher.call(this, prise)
      }
      return brancher.apply(this, a)
    } as typeof AudioNode.prototype.connect
  })
  const niveau = () =>
    page.evaluate(async () => {
      const prise = (window as unknown as { prise: AnalyserNode }).prise
      const bloc = new Float32Array(prise.fftSize)
      const blocs: number[] = []
      for (const fin = performance.now() + 4000; performance.now() < fin; ) {
        prise.getFloatTimeDomainData(bloc)
        blocs.push(Math.sqrt(bloc.reduce((somme, v) => somme + v * v, 0) / bloc.length))
        await new Promise((r) => setTimeout(r, 40))
      }
      // La médiane des relevés, et non leur moyenne : un coup de sonnette tombé dans une seule
      // des fenêtres, sur une machine chargée, faisait passer « doux » au-dessus de « normal ».
      return blocs.sort((a, b) => a - b)[Math.floor(blocs.length / 2)]!
    })
  const ecouterAvec = async (volume: 'Normal' | 'Doux' | 'Coupé') => {
    await page.goto('/')
    await ouvrirReglages(page)
    await page.getByRole('group', { name: 'L’ambiance' }).getByRole('radio', { name: 'Coupé' }).check()
    await page.getByRole('group', { name: 'Les bruits du train' }).getByRole('radio', { name: volume }).check()
    await rouler(page, 'piles')
    await page.waitForTimeout(2000)
    return niveau()
  }
  const normal = await ecouterAvec('Normal')
  const doux = await ecouterAvec('Doux')
  const coupe = await ecouterAvec('Coupé')
  expect(normal).toBeGreaterThan(0.005)
  expect(doux).toBeGreaterThan(0.001)
  expect(doux).toBeLessThan(normal * 0.6)
  expect(coupe).toBeLessThan(0.0001)
})

test('tout « coupé » au calme : en relief, « Son » est éteint, et le toucher dit où le remettre', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ son: true, volumes: { train: 'coupe', voix: 'coupe', ambiance: 'coupe' } })))
  await page.goto('/#circuit=LGGGGLGGGG&nom=Essai')
  await page.getByRole('button', { name: 'En relief' }).click()
  const son = page.getByRole('button', { name: 'Son', exact: true })
  await expect(son).toHaveAttribute('aria-pressed', 'false')
  await son.click()
  await expect(page.getByText('Le son est coupé dans Réglages')).toBeVisible()
  await expect(son).toHaveAttribute('aria-pressed', 'false')
  // Le réglage du son, lui, n'a pas bougé : le remettre au calme suffit.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-train-v1')!).son)).toBe(true)
  await expect(page.getByText('Le son est coupé dans Réglages')).toHaveCount(0)
})

// Issue 794 : un volume réglé dans un autre onglet ne se perd pas quand on en règle un autre ici.
test('« Au calme » : régler un volume n’annule pas celui réglé dans un autre onglet', async ({ page, context }) => {
  const volume = (onglet: Page, famille: string, choix: string) => onglet.getByRole('group', { name: famille }).getByRole('radio', { name: choix })
  const ouvrir = async (onglet: Page) => {
    await onglet.goto('/')
    await ouvrirReglages(onglet)
    await onglet.getByText('Au calme', { exact: true }).click()
  }
  await ouvrir(page)
  const autre = await context.newPage()
  await ouvrir(autre)
  await volume(autre, 'Les voix', 'Coupé').check()
  await volume(page, 'Les bruits du train', 'Doux').check()
  const garde = await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-train-v1')!).volumes)
  expect(garde).toMatchObject({ train: 'doux', voix: 'coupe' })
  // Et l'écran d'ici le montre.
  await expect(volume(page, 'Les voix', 'Coupé')).toBeChecked()
})
