import { expect, test, type Page } from '@playwright/test'

// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 120_000 })

const FICHIERS = ['diesel-corne.mp3', 'diesel-moteur.mp3', 'grande-vitesse-souffle.mp3', 'vapeur-echappement.mp3', 'vapeur-sifflet.mp3']

/** Ce que le son dit de lui-même, lu sur la toile comme la sonde de la scène. */
interface SondeSon {
  fichiers: Record<string, 'attente' | 'pret' | 'echec'>
  moteur: 'synthese' | 'fichier'
  lecture: number
  echappements: number
  avertisseur: 'synthese' | 'fichier' | null
  carillons: number
}
const sondeSon = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as { sondeSon: () => SondeSon | null }).sondeSon())
const etats = async (page: Page) => Object.values((await sondeSon(page))?.fichiers ?? {}).sort()

async function jusquAuCircuit(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le huit' }).click()
}
async function enRelief(page: Page) {
  await page.getByRole('button', { name: 'En relief' }).click()
  // Sans carte graphique et machine chargée, la première image peut mettre longtemps à venir.
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', /\d+/, { timeout: 30_000 })
  await page.locator('.scene').scrollIntoViewIfNeeded()
}
async function ouvrir(page: Page) {
  await jusquAuCircuit(page)
  await enRelief(page)
}
async function choisir(page: Page, designation: string) {
  await page.getByRole('button', { name: 'Changer de locomotive' }).click()
  await page.getByRole('button', { name: designation, exact: true }).click()
}
async function arreter(page: Page) {
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', '0', { timeout: 15_000 })
}
const rouleBien = (page: Page) => expect.poll(async () => Number(await page.locator('canvas').getAttribute('data-vitesse')), { timeout: 15_000 }).toBeGreaterThan(100)

function surveiller(page: Page, saufReseau = false): string[] {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  page.on('console', (m) => {
    if (m.type() !== 'error' && !/WebGL context/i.test(m.text())) return
    if (saufReseau && /Failed to load resource/i.test(m.text())) return
    erreurs.push(m.text())
  })
  return erreurs
}

/** Écoute ce que la page envoie aux haut-parleurs : oscillateurs créés et niveau à la sortie. */
async function ecouter(page: Page) {
  await page.addInitScript(() => {
    type Ecoute = { oscillos: OscillatorNode[]; sorties: AnalyserNode[] }
    const ecoute: Ecoute = { oscillos: [], sorties: [] }
    ;(window as unknown as { ecoute: Ecoute }).ecoute = ecoute
    const Vrai = window.AudioContext
    const prises = new WeakMap<BaseAudioContext, AnalyserNode>()
    window.AudioContext = class extends Vrai {
      constructor(options?: AudioContextOptions) {
        super(options)
        const prise = this.createAnalyser()
        prise.fftSize = 2048
        prises.set(this, prise)
        ecoute.sorties.push(prise)
      }
      createOscillator() {
        const o = super.createOscillator()
        ecoute.oscillos.push(o)
        return o
      }
    }
    const brancher = AudioNode.prototype.connect as (this: AudioNode, ...a: unknown[]) => unknown
    AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) {
      const prise = prises.get(this.context)
      if (prise && a[0] === this.context.destination) brancher.call(this, prise)
      return brancher.apply(this, a)
    } as typeof AudioNode.prototype.connect
  })
}
type Ecoute = { oscillos: OscillatorNode[]; sorties: AnalyserNode[] }
const nombreOscillos = (page: Page) => page.evaluate(() => (window as unknown as { ecoute: Ecoute }).ecoute.oscillos.length)
const notesDepuis = (page: Page, depuis: number) =>
  page.evaluate((depuis) => (window as unknown as { ecoute: Ecoute }).ecoute.oscillos.slice(depuis).map((o) => o.frequency.value), depuis)
const niveauSonore = (page: Page, duree = 1500) =>
  page.evaluate(async (duree) => {
    const e = (window as unknown as { ecoute: Ecoute }).ecoute
    const prise = e.sorties[e.sorties.length - 1]
    if (!prise) return 0
    const tampon = new Float32Array(prise.fftSize)
    let somme = 0
    let n = 0
    const fin = performance.now() + duree
    while (performance.now() < fin) {
      prise.getFloatTimeDomainData(tampon)
      for (const x of tampon) somme += x * x
      n += tampon.length
      await new Promise((r) => requestAnimationFrame(r))
    }
    return Math.sqrt(somme / n)
  }, duree)

test('les sons enregistrés ne sont demandés qu’à l’ouverture de la vue en relief, et au site lui-même', async ({ page }) => {
  const erreurs = surveiller(page)
  const demandes: string[] = []
  const reponses: { adresse: string; statut: number; type: string }[] = []
  page.on('request', (r) => {
    if (/\.(mp3|ogg|wav|m4a)(\?|$)/.test(r.url())) demandes.push(r.url())
  })
  page.on('response', (r) => {
    if (/\.mp3(\?|$)/.test(r.url())) reponses.push({ adresse: r.url(), statut: r.status(), type: r.headers()['content-type'] ?? '' })
  })
  await jusquAuCircuit(page)
  await expect(page.getByRole('button', { name: 'En relief' })).toBeVisible()
  // Accueil, caisse, liste, fiche du circuit : pas un son téléchargé.
  expect(demandes).toEqual([])

  await enRelief(page)
  await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['pret', 'pret', 'pret', 'pret', 'pret'])
  const origine = new URL(page.url()).origin
  expect(demandes.map((d) => new URL(d).origin)).toEqual(Array(5).fill(origine))
  expect(demandes.map((d) => new URL(d).pathname.split('/').pop()).sort()).toEqual(FICHIERS)
  expect(demandes.every((d) => new URL(d).pathname.endsWith(`/sons/${new URL(d).pathname.split('/').pop()}`))).toBe(true)
  for (const r of reponses) {
    expect(r.statut, r.adresse).toBe(200)
    expect(r.type, r.adresse).toMatch(/^audio\//)
  }
  // Changer de vue ou de locomotive ne les redemande pas.
  await choisir(page, 'Locomotive diesel')
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vue', 'locomotive')
  expect(demandes).toHaveLength(5)

  // Les règles de contenu du site n'ont pas été élargies pour autant.
  const regles = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  expect(regles).toContain("default-src 'self'")
  expect(regles).toContain("script-src 'self'")
  expect(regles).toContain("connect-src 'self' blob: data: https://api.anthropic.com")
  expect(regles).not.toMatch(/media-src|freesound|\*/)
  expect(erreurs).toEqual([])
})

test('son coupé : aucun fichier de son n’est téléchargé', async ({ page }) => {
  const demandes: string[] = []
  page.on('request', (r) => {
    if (/\.mp3(\?|$)/.test(r.url())) demandes.push(r.url())
  })
  await page.addInitScript(() => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ son: false, modele: 'diesel', nuit: false })))
  await ouvrir(page)
  await expect(page.getByRole('button', { name: 'Son', exact: true })).toHaveAttribute('aria-pressed', 'false')
  await rouleBien(page)
  expect(await sondeSon(page)).toBeNull()
  expect(demandes).toEqual([])
})

test('diesel : le moteur enregistré tourne et monte avec la vitesse, la corne est un enregistrement', async ({ page }) => {
  const erreurs = surveiller(page)
  await ecouter(page)
  await ouvrir(page)
  await choisir(page, 'Locomotive diesel')
  await expect.poll(async () => (await sondeSon(page))?.moteur, { timeout: 30_000 }).toBe('fichier')
  await rouleBien(page)
  // La lecture se cale sur l'allure « doucement » avant qu'on accélère.
  let lente = 0
  await expect
    .poll(async () => {
      const avant = lente
      lente = (await sondeSon(page))!.lecture
      return lente > 0.8 && lente === avant
    }, { timeout: 20_000 })
    .toBe(true)
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  await expect.poll(async () => (await sondeSon(page))!.lecture, { timeout: 20_000 }).toBeGreaterThan(lente + 0.1)
  await expect.poll(() => niveauSonore(page), { timeout: 20_000 }).toBeGreaterThan(0.005)

  await page.getByRole('button', { name: 'Corne du train' }).click()
  expect((await sondeSon(page))!.avertisseur).toBe('fichier')
  // À l'arrêt le moteur se tait, une fois le carillon passé.
  await arreter(page)
  await expect.poll(() => niveauSonore(page, 600), { timeout: 30_000 }).toBeLessThan(0.0005)
  expect(erreurs).toEqual([])
})

test('vapeur : le coup d’échappement enregistré bat tant que le train roule, le sifflet est un enregistrement', async ({ page }) => {
  const erreurs = surveiller(page)
  await ecouter(page)
  await ouvrir(page)
  await choisir(page, 'Locomotive vapeur')
  await expect.poll(async () => (await sondeSon(page))?.fichiers.vapeurEchappement, { timeout: 30_000 }).toBe('pret')
  const depart = (await sondeSon(page))!.echappements
  await expect.poll(async () => (await sondeSon(page))!.echappements, { timeout: 20_000 }).toBeGreaterThan(depart + 5)
  await page.getByRole('button', { name: 'Sifflet du train' }).click()
  expect((await sondeSon(page))!.avertisseur).toBe('fichier')

  await arreter(page)
  // Le silence revenu, plus un coup n'est parti depuis l'arrêt.
  await expect.poll(() => niveauSonore(page, 600), { timeout: 30_000 }).toBeLessThan(0.0005)
  const alArret = (await sondeSon(page))!.echappements
  await expect.poll(() => niveauSonore(page, 600), { timeout: 30_000 }).toBeLessThan(0.0005)
  expect((await sondeSon(page))!.echappements).toBe(alArret)
  expect(erreurs).toEqual([])
})

test('le train à grande vitesse porte son nom, souffle en vrai et garde son klaxon deux tons calculé', async ({ page }) => {
  const erreurs = surveiller(page)
  await ecouter(page)
  await ouvrir(page)
  await page.getByRole('button', { name: 'Changer de locomotive' }).click()
  const choix = page.getByRole('group', { name: 'Choisir la locomotive' })
  await expect(choix.getByRole('button')).toHaveText(['À piles', 'Vapeur', 'Diesel', 'Train à grande vitesse'])
  await expect(choix).not.toContainText(/rapide|TGV|inOui|Ouigo/i)
  // Le nom, plus long que les autres, tient dans son bouton et dans la scène.
  const scene = (await page.locator('.scene').boundingBox())!
  for (const bouton of await choix.getByRole('button').all()) {
    const b = (await bouton.boundingBox())!
    expect(b.x).toBeGreaterThanOrEqual(scene.x)
    expect(b.x + b.width).toBeLessThanOrEqual(scene.x + scene.width + 0.5)
    expect(await bouton.evaluate((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight)).toBe(true)
  }
  await choix.getByRole('button', { name: 'Train à grande vitesse', exact: true }).click()
  await expect.poll(async () => (await sondeSon(page))?.moteur, { timeout: 30_000 }).toBe('fichier')
  await rouleBien(page)
  await expect.poll(async () => (await sondeSon(page))!.lecture, { timeout: 20_000 }).toBeGreaterThan(0.8)
  await page.getByRole('button', { name: 'Deux tons du train' }).click()
  expect((await sondeSon(page))!.avertisseur).toBe('synthese')
  // Le choix est gardé sous son nouveau nom.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-train-v1') ?? '{}').modele)).toBe('grandeVitesse')
  expect(erreurs).toEqual([])
})

test('la locomotive à piles reste entièrement calculée', async ({ page }) => {
  await ecouter(page)
  await ouvrir(page)
  await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['pret', 'pret', 'pret', 'pret', 'pret'])
  await rouleBien(page)
  const s = (await sondeSon(page))!
  expect(s.moteur).toBe('synthese')
  expect(s.lecture).toBe(0)
  await page.getByRole('button', { name: 'Klaxon du train' }).click()
  expect((await sondeSon(page))!.avertisseur).toBe('synthese')
})

for (const panne of ['fichier abîmé', 'réseau coupé', 'fichier absent'] as const) {
  test(`repli : ${panne}, la diesel et la vapeur gardent leur bruit calculé`, async ({ page }) => {
    const erreurs = surveiller(page, panne !== 'fichier abîmé')
    await ecouter(page)
    await page.route('**/sons/*.mp3', (route) =>
      panne === 'réseau coupé'
        ? route.abort()
        : panne === 'fichier absent'
          ? route.fulfill({ status: 404, contentType: 'text/html', body: '<h1>Introuvable</h1>' })
          : route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'ceci n’est pas un son' }),
    )
    await ouvrir(page)
    await choisir(page, 'Locomotive diesel')
    await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['echec', 'echec', 'echec', 'echec', 'echec'])
    await rouleBien(page)
    expect((await sondeSon(page))!.moteur).toBe('synthese')
    await expect.poll(() => niveauSonore(page), { timeout: 20_000 }).toBeGreaterThan(0.005)
    await page.getByRole('button', { name: 'Corne du train' }).click()
    expect((await sondeSon(page))!.avertisseur).toBe('synthese')

    await choisir(page, 'Locomotive vapeur')
    await rouleBien(page)
    await expect.poll(() => niveauSonore(page), { timeout: 20_000 }).toBeGreaterThan(0.005)
    expect((await sondeSon(page))!.echappements).toBe(0)
    expect(erreurs).toEqual([])
  })
}

test('le carillon de gare : quatre notes à l’arrêt du train, qui ne sont pas celles de la SNCF', async ({ page }) => {
  const erreurs = surveiller(page)
  await ecouter(page)
  await ouvrir(page)
  await rouleBien(page)
  expect((await sondeSon(page))!.carillons).toBe(0)
  const avant = await nombreOscillos(page)
  await arreter(page)
  await expect.poll(async () => (await sondeSon(page))!.carillons, { timeout: 15_000 }).toBe(1)
  const notes = await notesDepuis(page, avant)
  const midi = (f: number) => 69 + 12 * Math.log2(f / 440)
  // Chaque oscillateur du carillon joue une de ses quatre notes, à l'octave près.
  expect(notes.length).toBeGreaterThanOrEqual(4)
  for (const f of notes) expect(Math.abs(midi(f) - Math.round(midi(f))), `${f} Hz`).toBeLessThan(0.01)
  const classes = [...new Set(notes.map((f) => ((Math.round(midi(f)) % 12) + 12) % 12))].sort((a, b) => a - b)
  // la (9), do dièse (1), si (11), mi (4) ; jamais do (0), sol (7), la bémol (8), mi bémol (3).
  expect(classes).toEqual([1, 4, 9, 11])
  // Les fondamentales, dans l'ordre : la, do dièse, si, mi.
  const fondamentales = notes.filter((f) => f < 700).map((f) => Math.round(midi(f)))
  expect(fondamentales).toEqual([69, 73, 71, 76])

  // Appuyer encore sur « Arrêt » ne le rejoue pas ; repartir puis s'arrêter, si.
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  await expect.poll(() => niveauSonore(page, 600), { timeout: 30_000 }).toBeLessThan(0.0005)
  expect((await sondeSon(page))!.carillons).toBe(1)
  await page.getByRole('button', { name: 'Rouler doucement' }).click()
  await rouleBien(page)
  await arreter(page)
  await expect.poll(async () => (await sondeSon(page))!.carillons, { timeout: 15_000 }).toBe(2)
  expect(erreurs).toEqual([])
})

test.describe('mouvements réduits', () => {
  test.use({ reducedMotion: 'reduce' })

  test('le train attend à l’arrêt : pas de carillon tant qu’il n’a pas roulé', async ({ page }) => {
    await ecouter(page)
    await ouvrir(page)
    await expect(page.getByRole('button', { name: 'Arrêter le train' })).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['pret', 'pret', 'pret', 'pret', 'pret'])
    await page.getByRole('button', { name: 'Arrêter le train' }).click()
    expect((await sondeSon(page))!.carillons).toBe(0)
    expect(await niveauSonore(page, 600)).toBeLessThan(0.0005)
  })
})

for (const fenetre of [{ nom: 'téléphone', width: 390, height: 844 }, { nom: 'ordinateur', width: 1280, height: 800 }]) {
  test(`Réglages, ${fenetre.nom} : les crédits des sons se lisent, au-dessus du menu`, async ({ page }) => {
    await page.setViewportSize(fenetre)
    await page.goto('/')
    await page.getByRole('navigation').getByRole('button', { name: 'Réglages' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Les sons du train' })).toBeVisible()
    const credits = page.getByRole('list', { name: 'Enregistrements utilisés' }).getByRole('listitem')
    await expect(credits).toHaveCount(5)
    for (const [titre, auteur, numero] of [
      ['single steam train chuff', 'birdOfTheNorth', '623817'],
      ['G48-08-Close Train Whistle.wav', 'craigsmith', '438776'],
      ['three_diesel_locomotives_idling_loop1.wav', 'themanitou', '146326'],
      ['Locomotive Horn (whistle)', 'kangaroovindaloo', '278176'],
      ['High Speed Train Breathing Noise Loop', 'qubodup', '750222'],
    ] as const) {
      const credit = credits.filter({ hasText: titre })
      await expect(credit).toContainText(auteur)
      await expect(credit).toContainText('Creative Commons 0')
      const lien = credit.getByRole('link')
      await expect(lien).toHaveAttribute('href', `https://freesound.org/people/${auteur}/sounds/${numero}/`)
      await expect(lien).toHaveAttribute('target', '_blank')
      await expect(lien).toHaveAttribute('rel', 'noopener noreferrer')
    }
    const section = page.locator('.sons')
    await expect(section).toContainText('carillon')
    await expect(section).not.toContainText(/TGV|inOui|Ouigo/i)

    // Le dernier crédit se lit en entier : ni sous le menu, ni coupé à droite.
    const dernier = credits.last()
    await dernier.scrollIntoViewIfNeeded()
    const boite = (await dernier.boundingBox())!
    const menu = (await page.getByRole('navigation', { name: 'Menu principal' }).boundingBox())!
    const recouvert = boite.y + boite.height > menu.y && boite.y < menu.y + menu.height && boite.x < menu.x + menu.width && boite.x + boite.width > menu.x
    expect(recouvert).toBe(false)
    expect(boite.x + boite.width).toBeLessThanOrEqual(fenetre.width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    // Un lien assez haut pour un doigt.
    for (const lien of await credits.getByRole('link').all()) expect((await lien.boundingBox())!.height).toBeGreaterThanOrEqual(24)
  })
}

test('hors ligne : les sons déjà entendus se rejouent sans réseau, gardés par la page et non par le service', async ({ page, request }) => {
  const erreurs = surveiller(page)
  const demandes: string[] = []
  page.on('request', (r) => {
    if (/\.mp3(\?|$)/.test(r.url())) demandes.push(r.url())
  })
  await ouvrir(page)
  await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['pret', 'pret', 'pret', 'pret', 'pret'])
  expect(demandes).toHaveLength(5)
  // Les cinq sont rangés sur l'appareil, et rien d'autre avec eux.
  const gardes = () =>
    page.evaluate(async () => {
      const noms = await caches.keys()
      const adresses: string[] = []
      for (const nom of noms) for (const r of await (await caches.open(nom)).keys()) adresses.push(new URL(r.url).pathname.split('/').pop()!)
      return adresses.sort()
    })
  await expect.poll(gardes).toEqual(FICHIERS)

  // Plus de réseau pour les sons : après un rechargement, ils viennent de l'appareil.
  await page.route('**/sons/*.mp3', (route) => route.abort())
  await page.reload()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le huit' }).click()
  await enRelief(page)
  await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['pret', 'pret', 'pret', 'pret', 'pret'])
  expect(demandes).toHaveLength(5)
  await choisir(page, 'Locomotive diesel')
  await expect.poll(async () => (await sondeSon(page))?.moteur, { timeout: 30_000 }).toBe('fichier')

  // Le service worker, lui, ne télécharge pas les sons d'avance et n'a aucune règle de cache pour eux.
  const service = await (await request.get('sw.js')).text()
  expect(service).not.toMatch(/\.mp3|sons\//)
  expect(erreurs).toEqual([])
})

test('un fichier abîmé n’est pas gardé sur l’appareil', async ({ page }) => {
  await page.route('**/sons/*.mp3', (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'ceci n’est pas un son' }))
  await ouvrir(page)
  await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['echec', 'echec', 'echec', 'echec', 'echec'])
  expect(await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (n) => (await (await caches.open(n)).keys()).length))).reduce((a, b) => a + b, 0))).toBe(0)
  // Le réseau revenu, la visite suivante retrouve les vrais sons.
  await page.unroute('**/sons/*.mp3')
  await page.reload()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le huit' }).click()
  await enRelief(page)
  await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['pret', 'pret', 'pret', 'pret', 'pret'])
})
