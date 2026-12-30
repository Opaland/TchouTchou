import { arriver, recharger, remplirCaisse } from './entree'
import { expect, test, type Page } from '@playwright/test'
import { franchirLaPorte } from './porte'
import { VITESSES } from '../../src/domaine/conduite'
import { boucler, CARILLON, intervalleEchappement, lectureCarillon, periodeDuBattement, SONS, vitesseDeLecture } from '../../src/domaine/sons'

// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 120_000 })

/** Ce que la locomotive à piles demande le jour : ses deux sons, les roues, le carillon, les oiseaux. */
const FICHIERS = ['ambiance-oiseaux.mp3', 'carillon-cloche.mp3', 'piles-klaxon.mp3', 'piles-moteur.mp3', 'roues-joint.mp3']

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
const etats = async (page: Page) => [...new Set(Object.values((await sondeSon(page))?.fichiers ?? {}))]
const pret = (page: Page, id: string) => expect.poll(async () => (await sondeSon(page))?.fichiers[id], { timeout: 30_000 }).toBe('pret')
/** Sans les oiseaux : pour les parcours qui attendent le silence. */
const sansAmbiance = (page: Page) =>
  page.addInitScript(() => localStorage.getItem('tchoutchou-train-v1') ?? localStorage.setItem('tchoutchou-train-v1', '{"ambiance":false}'))

async function jusquAuCircuit(page: Page) {
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le huit' }).click()
}
async function enRelief(page: Page) {
  await page.getByRole('button', { name: 'En relief' }).click()
  // Sans carte graphique et machine chargée, la première image peut mettre longtemps à venir.
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', /\d+/, { timeout: 30_000 })
  await page.locator('.scene').scrollIntoViewIfNeeded()
}
async function ouvrirLesCredits(page: Page) {
  const titre = page.locator('.sons summary')
  expect((await titre.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await titre.click()
}
async function ouvrir(page: Page) {
  await jusquAuCircuit(page)
  await enRelief(page)
}
/**
 * Un rond à plat, ouvert par son lien : ni pente ni ligne droite, donc une seule vitesse par
 * allure. Le huit des idées ralentit dans sa rampe et ses virages : deux mesures n'y sont
 * comparables que prises au même endroit.
 */
async function ouvrirLeRond(page: Page) {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await enRelief(page)
}
/** L'allure est prise : deux lectures de suite donnent la même vitesse. Rend sa part de la vitesse « vite ». */
async function allurePrise(page: Page): Promise<number> {
  let vitesse = -1
  await expect
    .poll(async () => {
      const avant = vitesse
      vitesse = Number(await page.locator('canvas').getAttribute('data-vitesse'))
      return vitesse > 100 && vitesse === avant
    }, { intervals: [500], timeout: 30_000 })
    .toBe(true)
  return vitesse / VITESSES.vite
}
/**
 * Après un rechargement : la caisse est gardée, mais les idées proposent un lot neuf, sans
 * les circuits déjà vus. Les sons ne dépendent pas du circuit : le premier venu suffit.
 */
async function rouvrir(page: Page) {
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.getByRole('button', { name: /^Ouvrir le circuit / }).first().click()
  await enRelief(page)
}
async function choisir(page: Page, designation: string) {
  await page.getByRole('button', { name: 'Changer de train' }).click()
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

/**
 * Écoute ce que la page envoie aux haut-parleurs : oscillateurs créés, avec l'instant où chacun
 * part et s'arrête, enregistrements lancés, et niveau à la sortie. Les instants sont ceux de
 * l'horloge du son, pas de la machine : une machine lente ne les change pas.
 */
async function ecouter(page: Page) {
  await page.addInitScript(() => {
    type Ecoute = {
      oscillos: OscillatorNode[]
      sorties: AnalyserNode[]
      horaires: Map<OscillatorNode, { debut: number | null; fin: number | null }>
      departs: { noeud: AudioBufferSourceNode; quand: number; appel: number; duree: number; boucle: boolean; decale: boolean }[]
    }
    const ecoute: Ecoute = { oscillos: [], sorties: [], horaires: new Map(), departs: [] }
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
        ecoute.horaires.set(o, { debut: null, fin: null })
        return o
      }
    }
    const partir = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (this: OscillatorNode, quand?: number) {
      const h = ecoute.horaires.get(this)
      if (h) h.debut = quand ?? this.context.currentTime
      return partir.call(this, quand)
    }
    const finir = OscillatorNode.prototype.stop
    OscillatorNode.prototype.stop = function (this: OscillatorNode, quand?: number) {
      const h = ecoute.horaires.get(this)
      if (h) h.fin = quand ?? this.context.currentTime
      return finir.call(this, quand)
    }
    const lancer = AudioBufferSourceNode.prototype.start as (this: AudioBufferSourceNode, ...a: number[]) => void
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...a: number[]) {
      ecoute.departs.push({ noeud: this, quand: a[0] ?? this.context.currentTime, appel: this.context.currentTime, duree: this.buffer?.duration ?? 0, boucle: this.loop, decale: a.length > 1 })
      return lancer.apply(this, a)
    }
    const brancher = AudioNode.prototype.connect as (this: AudioNode, ...a: unknown[]) => unknown
    AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) {
      const prise = prises.get(this.context)
      if (prise && a[0] === this.context.destination) brancher.call(this, prise)
      return brancher.apply(this, a)
    } as typeof AudioNode.prototype.connect
  })
}
type Ecoute = {
  oscillos: OscillatorNode[]
  sorties: AnalyserNode[]
  horaires: Map<OscillatorNode, { debut: number | null; fin: number | null }>
  departs: { noeud: AudioBufferSourceNode; quand: number; appel: number; duree: number; boucle: boolean; decale: boolean }[]
}
/** Les oscillateurs créés depuis `depuis` : leur note, et quand ils partent et s'arrêtent sur l'horloge du son. */
const horairesDepuis = (page: Page, depuis: number) =>
  page.evaluate((depuis) => {
    const e = (window as unknown as { ecoute: Ecoute }).ecoute
    return e.oscillos.slice(depuis).map((o) => ({ frequence: o.frequency.value, ...e.horaires.get(o)! }))
  }, depuis)

/** Un fichier de son tel que le navigateur le décode, à la cadence du son de la page. */
async function decoder(page: Page, fichier: string): Promise<{ echantillons: Float32Array; frequence: number }> {
  const { texte, frequence } = await page.evaluate(async (fichier) => {
    const e = (window as unknown as { ecoute: Ecoute }).ecoute
    const frequence = e.sorties[e.sorties.length - 1]!.context.sampleRate
    const octets = await (await fetch(`sons/${fichier}`)).arrayBuffer()
    const decode = await new OfflineAudioContext(1, 1, frequence).decodeAudioData(octets)
    const vue = new Uint8Array(decode.getChannelData(0).slice().buffer)
    let texte = ''
    for (let i = 0; i < vue.length; i += 0x8000) texte += String.fromCharCode(...vue.subarray(i, i + 0x8000))
    return { texte: btoa(texte), frequence }
  }, fichier)
  return { echantillons: enNombres(texte), frequence }
}
const dureeDecodee = async (page: Page, fichier: string) => {
  const { echantillons, frequence } = await decoder(page, fichier)
  return echantillons.length / frequence
}
const enNombres = (texte: string) => {
  const octets = Buffer.from(texte, 'base64')
  return new Float32Array(octets.buffer, octets.byteOffset, octets.byteLength / 4).slice()
}
/** Les boucles qui tournent vraiment : ce que le nœud joue, sa durée et sa vitesse de lecture du moment. */
const bouclesJouees = (page: Page, avecLeSon = false) =>
  page.evaluate((avecLeSon) => {
    const e = (window as unknown as { ecoute: Ecoute }).ecoute
    // La seconde de souffle calculé tourne aussi en boucle : on ne garde que les enregistrements, plus longs.
    return e.departs
      .filter((d) => d.boucle && d.duree > 1.5 && d.noeud.context === e.sorties[e.sorties.length - 1]!.context)
      .map((d) => {
        let texte = ''
        if (avecLeSon) {
          const vue = new Uint8Array(d.noeud.buffer!.getChannelData(0).slice().buffer)
          for (let i = 0; i < vue.length; i += 0x8000) texte += String.fromCharCode(...vue.subarray(i, i + 0x8000))
        }
        return { duree: d.duree, longueur: d.noeud.buffer!.length, lecture: d.noeud.playbackRate.value, texte: btoa(texte) }
      })
  }, avecLeSon)
/** La vitesse de lecture réelle de la boucle la plus proche de `duree` secondes. */
const lectureReelle = async (page: Page, duree: number) => {
  const b = (await bouclesJouees(page)).find((b) => Math.abs(b.duree - duree) < 0.01)
  return b ? b.lecture : 0
}
/**
 * Instants de départ, sur l'horloge du son, des enregistrements joués une fois et longs de
 * `duree` secondes, passé l'instant `depuis`. Un départ demandé pour un instant déjà passé
 * compte pour l'instant où il a été demandé : c'est là qu'on l'entend.
 */
const departsDe = (page: Page, duree: number, depuis = 0) =>
  page.evaluate(
    ([duree, depuis]) =>
      (window as unknown as { ecoute: Ecoute }).ecoute.departs
        .filter((d) => !d.boucle && !d.decale && Math.abs(d.duree - duree) < 0.005)
        .map((d) => Math.max(d.quand, d.appel))
        .filter((quand) => quand > depuis),
    [duree, depuis] as const,
  )
/** L'heure qu'il est sur l'horloge du son. */
const heureDuSon = (page: Page) =>
  page.evaluate(() => {
    const e = (window as unknown as { ecoute: Ecoute }).ecoute
    return e.sorties[e.sorties.length - 1]!.context.currentTime
  })
const DUREE_FONDU = 0.15
const mediane = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)]!
/** Les quatre derniers écarts entre deux coups, s'ils sont réguliers à 5 % près ; sinon `null` : l'allure change encore. */
function cadence(departs: number[]): number | null {
  if (departs.length < 5) return null
  const ecarts = departs.slice(-5).map((d, i, t) => (i ? d - t[i - 1]! : 0)).slice(1)
  const m = mediane(ecarts)
  return ecarts.every((e) => Math.abs(e - m) < m * 0.05) ? m : null
}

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
  await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['pret'])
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
  await pret(page, 'dieselCorne')
  await choisir(page, 'Locomotive à piles')
  expect(demandes).toHaveLength(7)

  // Les règles de contenu du site n'ont pas été élargies pour autant.
  const regles = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  expect(regles).toContain("default-src 'self'")
  expect(regles).toContain("script-src 'self'")
  expect(regles).toContain("connect-src 'self' blob: data: https://api.anthropic.com")
  // La règle entière, à l'identique : un hôte ajouté à la suite ne passe pas.
  const sorties = (regles ?? '').split(';').map((r) => r.trim()).filter((r) => r.startsWith('connect-src'))
  expect(sorties).toEqual(["connect-src 'self' blob: data: https://api.anthropic.com"])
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
  await sansAmbiance(page)
  await ouvrirLeRond(page)
  await choisir(page, 'Locomotive diesel')
  await expect.poll(async () => (await sondeSon(page))?.moteur, { timeout: 30_000 }).toBe('fichier')
  // La lecture se cale sur l'allure « doucement » avant qu'on accélère.
  const doucement = await allurePrise(page)
  const lente = vitesseDeLecture(doucement)
  expect(lente).toBeGreaterThan(0.8)
  await expect.poll(async () => Math.abs((await sondeSon(page))!.lecture - lente), { timeout: 20_000 }).toBeLessThan(0.01)
  // Ce que la boucle joue vraiment, lu sur le nœud lui-même : la vitesse de lecture rejoint celle qui est visée.
  const duree = (await dureeDecodee(page, 'diesel-moteur.mp3')) - DUREE_FONDU
  const ecartAvecLaVisee = async () => Math.abs((await lectureReelle(page, duree)) - (await sondeSon(page))!.lecture)
  await expect.poll(ecartAvecLaVisee, { timeout: 20_000 }).toBeLessThan(0.03)
  expect(Math.abs((await lectureReelle(page, duree)) - lente)).toBeLessThan(0.04)
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  await expect.poll(async () => (await sondeSon(page))!.lecture, { timeout: 20_000 }).toBeGreaterThan(lente + 0.1)
  await expect.poll(() => lectureReelle(page, duree), { timeout: 20_000 }).toBeGreaterThan(lente + 0.1)
  // L'allure « vite » prise, la boucle joue à la vitesse que cette allure demande.
  const rapide = vitesseDeLecture(await allurePrise(page))
  expect(rapide).toBeGreaterThan(lente + 0.2)
  await expect.poll(async () => Math.abs((await lectureReelle(page, duree)) - rapide), { timeout: 20_000 }).toBeLessThan(0.03)
  await expect.poll(ecartAvecLaVisee, { timeout: 20_000 }).toBeLessThan(0.03)
  await expect.poll(() => niveauSonore(page), { timeout: 20_000 }).toBeGreaterThan(0.005)

  // La corne peut arriver après le moteur : on l'attend avant d'appuyer.
  await expect.poll(async () => (await sondeSon(page))!.fichiers.dieselCorne, { timeout: 30_000 }).toBe('pret')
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
  await sansAmbiance(page)
  await ouvrir(page)
  await choisir(page, 'Locomotive vapeur')
  await expect.poll(async () => (await sondeSon(page))?.fichiers.vapeurEchappement, { timeout: 30_000 }).toBe('pret')
  const depart = (await sondeSon(page))!.echappements
  await expect.poll(async () => (await sondeSon(page))!.echappements, { timeout: 20_000 }).toBeGreaterThan(depart + 5)
  // Le sifflet peut arriver après le « tchou » : on l'attend avant d'appuyer.
  await expect.poll(async () => (await sondeSon(page))!.fichiers.vapeurSifflet, { timeout: 30_000 }).toBe('pret')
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

test('le train à grande vitesse porte son nom, roule et klaxonne en vrai', async ({ page }) => {
  const erreurs = surveiller(page)
  await ecouter(page)
  await ouvrir(page)
  await page.getByRole('button', { name: 'Changer de train' }).click()
  const choix = page.getByRole('group', { name: 'Choisir le train' })
  await expect(choix.getByRole('button')).toHaveText(['À piles', 'Vapeur', 'Diesel', 'Train à grande vitesse', 'Tram-train', 'À étage', 'Marchandises', 'Autorail'])
  await expect(choix).not.toContainText(/rapide|TGV|inOui|Ouigo/i)
  // Le nom, plus long que les autres, tient dans son bouton et dans la scène.
  const scene = (await page.locator('.scene').boundingBox())!
  for (const bouton of await choix.getByRole('button').all()) {
    const b = (await bouton.boundingBox())!
    expect(b.x).toBeGreaterThanOrEqual(scene.x)
    expect(b.x + b.width).toBeLessThanOrEqual(scene.x + scene.width + 0.5)
    // À un pixel près : le navigateur arrondit chaque hauteur de son côté.
    expect(await bouton.evaluate((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight + 1)).toBe(true)
  }
  await choix.getByRole('button', { name: 'Train à grande vitesse', exact: true }).click()
  await expect.poll(async () => (await sondeSon(page))?.moteur, { timeout: 30_000 }).toBe('fichier')
  await rouleBien(page)
  await expect.poll(async () => (await sondeSon(page))!.lecture, { timeout: 20_000 }).toBeGreaterThan(0.8)
  await pret(page, 'grandeVitesseDeuxTons')
  await page.getByRole('button', { name: 'Deux tons : avertisseur du train' }).click()
  expect((await sondeSon(page))!.avertisseur).toBe('fichier')
  // Le choix est gardé sous son nouveau nom.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-train-v1') ?? '{}').modele)).toBe('grandeVitesse')
  expect(erreurs).toEqual([])
})

test('la locomotive à piles joue elle aussi de vrais enregistrements', async ({ page }) => {
  await ecouter(page)
  await ouvrir(page)
  await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['pret'])
  await rouleBien(page)
  await expect.poll(async () => (await sondeSon(page))!.moteur).toBe('fichier')
  await page.getByRole('button', { name: 'Klaxon du train' }).click()
  expect((await sondeSon(page))!.avertisseur).toBe('fichier')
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
    await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['echec'])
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
  const erreurs = surveiller(page, true)
  await ecouter(page)
  await sansAmbiance(page)
  // Sans la cloche enregistrée, le carillon est calculé : ses notes se lisent sur les oscillateurs.
  await page.route('**/sons/carillon-cloche.mp3', (route) => route.abort())
  await ouvrir(page)
  await rouleBien(page)
  await expect.poll(async () => (await sondeSon(page))?.fichiers.carillonCloche, { timeout: 30_000 }).toBe('echec')
  expect((await sondeSon(page))!.carillons).toBe(0)
  const avant = await nombreOscillos(page)
  // Un petit doigt appuie deux fois : le second appui, pendant que le train freine, ne fait pas taire le carillon.
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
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
  // Le rythme réellement joué, relevé au départ de chaque note sur l'horloge du son : long, bref, bref, long.
  const jouees = (await horairesDepuis(page, avant)).filter((n) => n.frequence < 700)
  expect(jouees.map((n) => n.debut)).not.toContain(null)
  const departs = jouees.map((n) => n.debut! - jouees[0]!.debut!)
  departs.forEach((d, i) => expect(d, `départ de la note ${i + 1}`).toBeCloseTo(CARILLON[i]!.debut, 3))
  const [premiere, deuxieme, troisieme] = [departs[1]! - departs[0]!, departs[2]! - departs[1]!, departs[3]! - departs[2]!]
  expect(premiere).toBeGreaterThan(deuxieme * 1.5)
  expect(Math.abs(troisieme - deuxieme)).toBeLessThan(0.02)
  // La dernière résonne plus longtemps que toutes les autres ; quatre notes égales, ce serait un autre air.
  const tenues = jouees.map((n) => n.fin! - n.debut!)
  expect(tenues[3]!).toBeGreaterThan(Math.max(tenues[0]!, tenues[1]!, tenues[2]!) * 1.5)
  expect(tenues[3]!).toBeGreaterThan(troisieme * 3)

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

test('le carillon joue ses quatre notes sur la cloche enregistrée', async ({ page }) => {
  await ecouter(page)
  await sansAmbiance(page)
  await ouvrir(page)
  await rouleBien(page)
  await pret(page, 'carillonCloche')
  const duree = await dureeDecodee(page, 'carillon-cloche.mp3')
  const depuis = await heureDuSon(page)
  await arreter(page)
  await expect.poll(async () => (await departsDe(page, duree, depuis)).length, { timeout: 15_000 }).toBe(4)
  const departs = await departsDe(page, duree, depuis)
  departs.forEach((d, i) => expect(d - departs[0]!).toBeCloseTo(CARILLON[i]!.debut, 3))
  const lectures = await page.evaluate(
    (duree) => (window as unknown as { ecoute: Ecoute }).ecoute.departs.filter((d) => Math.abs(d.duree - duree) < 0.005).map((d) => d.noeud.playbackRate.value),
    duree,
  )
  lectures.forEach((l, i) => expect(l).toBeCloseTo(lectureCarillon(CARILLON[i]!.midi), 4))
})

test.describe('mouvements réduits', () => {
  test.use({ reducedMotion: 'reduce' })

  test('le train attend à l’arrêt : pas de carillon tant qu’il n’a pas roulé', async ({ page }) => {
    await ecouter(page)
    await sansAmbiance(page)
    await ouvrir(page)
    await expect(page.getByRole('button', { name: 'Arrêter le train' })).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['pret'])
    await page.getByRole('button', { name: 'Arrêter le train' }).click()
    expect((await sondeSon(page))!.carillons).toBe(0)
    expect(await niveauSonore(page, 600)).toBeLessThan(0.0005)
  })
})

for (const fenetre of [{ nom: 'téléphone', width: 390, height: 844 }, { nom: 'ordinateur', width: 1280, height: 800 }]) {
  test(`Réglages, ${fenetre.nom} : les crédits des sons se lisent, au-dessus du menu`, async ({ page }) => {
    await page.setViewportSize(fenetre)
    await arriver(page)
    await page.getByRole('navigation').getByRole('button', { name: 'Réglages' }).click()
    await franchirLaPorte(page)
    await expect(page.getByRole('heading', { level: 2, name: 'Les sons du train' })).toBeVisible()
    const credits = page.getByRole('list', { name: 'Enregistrements utilisés' }).getByRole('listitem')
    // La liste est longue : repliée, elle ne repousse pas « Vos données » à plusieurs écrans.
    await expect(credits.first()).toBeHidden()
    const sons = (await page.getByRole('heading', { level: 2, name: 'Les sons du train' }).boundingBox())!
    const donnees = (await page.getByRole('heading', { level: 2, name: 'Vos données' }).boundingBox())!
    expect(donnees.y - sons.y).toBeLessThan(fenetre.height)
    await ouvrirLesCredits(page)
    await expect(credits).toHaveCount(SONS.length)
    for (const son of SONS) {
      const credit = credits.filter({ hasText: son.affiche ?? son.titre }).filter({ hasText: son.role })
      await expect(credit).toContainText(son.auteur)
      await expect(credit).toContainText('Creative Commons 0')
      const lien = credit.getByRole('link')
      await expect(lien).toHaveAttribute('href', son.adresse)
      await expect(lien).toHaveAttribute('target', '_blank')
      await expect(lien).toHaveAttribute('rel', 'noopener noreferrer')
    }
    const section = page.locator('.sons')
    await expect(section).toContainText('carillon')
    await expect(section).not.toContainText(/TGV|inOui|Ouigo/i)
    // Le sifflet copié d'effets de studio n'est plus servi ni crédité.
    await expect(section).not.toContainText(/craigsmith|G48/)

    // Le dernier crédit se lit en entier : ni sous le menu, ni coupé à droite.
    const dernier = credits.last()
    await dernier.scrollIntoViewIfNeeded()
    const boite = (await dernier.boundingBox())!
    const menu = (await page.getByRole('navigation', { name: 'Menu principal' }).boundingBox())!
    const recouvert = boite.y + boite.height > menu.y && boite.y < menu.y + menu.height && boite.x < menu.x + menu.width && boite.x + boite.width > menu.x
    expect(recouvert).toBe(false)
    expect(boite.x + boite.width).toBeLessThanOrEqual(fenetre.width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    // Un lien assez haut pour un doigt, et dont la zone tactile ne mord sur aucun texte voisin.
    for (const lien of await credits.getByRole('link').all()) expect((await lien.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    const mordus = await page.locator('.sons a').evaluateAll((liens) =>
      liens.flatMap((lien) => {
        const li = lien.closest('li, p')!
        const zones = [...lien.getClientRects()]
        const textes = document.createTreeWalker(li, NodeFilter.SHOW_TEXT)
        const touches: string[] = []
        for (let t = textes.nextNode(); t; t = textes.nextNode()) {
          if (lien.contains(t)) continue
          const portee = document.createRange()
          portee.selectNodeContents(t)
          const mord = [...portee.getClientRects()].some((r) => zones.some((z) => Math.min(r.right, z.right) - Math.max(r.left, z.left) > 1 && Math.min(r.bottom, z.bottom) - Math.max(r.top, z.top) > 1))
          if (mord) touches.push(`${lien.textContent} / ${t.textContent}`)
        }
        return touches
      }),
    )
    expect(mordus).toEqual([])
  })
}

test('hors ligne : les sons déjà entendus se rejouent sans réseau, gardés par la page et non par le service', async ({ page, request }) => {
  const erreurs = surveiller(page)
  const demandes: string[] = []
  page.on('request', (r) => {
    if (/\.mp3(\?|$)/.test(r.url())) demandes.push(r.url())
  })
  await ouvrir(page)
  await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['pret'])
  expect(demandes).toHaveLength(5)
  // Ils sont rangés sur l'appareil, et rien d'autre avec eux.
  const gardes = () =>
    page.evaluate(async () => {
      const noms = await caches.keys()
      const adresses: string[] = []
      for (const nom of noms) for (const r of await (await caches.open(nom)).keys()) adresses.push(new URL(r.url).pathname.split('/').pop()!)
      return adresses.sort()
    })
  await expect.poll(gardes, { timeout: 30_000 }).toEqual(FICHIERS)

  // Plus de réseau pour les sons : après un rechargement, ils viennent de l'appareil.
  await page.route('**/sons/*.mp3', (route) => route.abort())
  await recharger(page)
  await rouvrir(page)
  await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['pret'])
  expect(demandes).toHaveLength(5)
  await expect.poll(async () => (await sondeSon(page))?.moteur, { timeout: 30_000 }).toBe('fichier')

  // Le service worker, lui, ne télécharge pas les sons d'avance et n'a aucune règle de cache pour eux.
  const service = await (await request.get('sw.js')).text()
  expect(service).not.toMatch(/\.mp3|sons\//)
  expect(erreurs).toEqual([])
})

test('un fichier abîmé n’est pas gardé sur l’appareil', async ({ page }) => {
  await page.route('**/sons/*.mp3', (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'ceci n’est pas un son' }))
  await ouvrir(page)
  await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['echec'])
  expect(await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (n) => (await (await caches.open(n)).keys()).length))).reduce((a, b) => a + b, 0))).toBe(0)
  // Le réseau revenu, la visite suivante retrouve les vrais sons.
  await page.unroute('**/sons/*.mp3')
  await recharger(page)
  await rouvrir(page)
  await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['pret'])
})

test('les boucles de moteur jouées sont raccordées, et celle de la diesel fait un nombre entier de battements', async ({ page }) => {
  await ecouter(page)
  await ouvrir(page)
  await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['pret'])
  await choisir(page, 'Locomotive diesel')
  await pret(page, 'dieselMoteur')
  const jouees = await bouclesJouees(page, true)
  // Le petit moteur, les oiseaux, la diesel.
  expect(jouees).toHaveLength(3)
  for (const fichier of ['diesel-moteur.mp3', 'piles-moteur.mp3', 'ambiance-oiseaux.mp3']) {
    const { echantillons, frequence } = await decoder(page, fichier)
    const attendue = boucler(echantillons, frequence)
    // Plus courte que le fichier, de la durée du fondu : ce n'est pas le fichier coupé franc qui tourne.
    expect(attendue.length, fichier).toBeLessThanOrEqual(echantillons.length - Math.round(DUREE_FONDU * frequence))
    const jouee = jouees.find((b) => b.longueur === attendue.length)
    expect(jouee, `${fichier} : aucune boucle de ${attendue.length} échantillons parmi ${jouees.map((b) => b.longueur).join(', ')}`).toBeDefined()
    const boucle = enNombres(jouee!.texte)
    let ecart = 0
    let saut = 0
    for (let i = 0; i < boucle.length; i++) ecart = Math.max(ecart, Math.abs(boucle[i]! - attendue[i]!))
    for (let i = 1; i < boucle.length; i++) saut = Math.max(saut, Math.abs(boucle[i]! - boucle[i - 1]!))
    expect(ecart, fichier).toBeLessThan(1e-6)
    // En repassant au début, pas de saut plus grand que ceux du son lui-même.
    expect(Math.abs(boucle[0]! - boucle[boucle.length - 1]!), fichier).toBeLessThanOrEqual(saut)

    // Un moteur qui bat doit boucler sur un nombre entier de battements, à 5 % d'un battement près.
    const periode = periodeDuBattement(boucle, frequence)
    // Seul le ralenti de la diesel bat.
    if (fichier !== 'diesel-moteur.mp3') continue
    expect(periode, 'le ralenti de la diesel bat').not.toBeNull()
    if (periode === null) continue
    const battements = boucle.length / frequence / periode
    expect(Math.round(battements), fichier).toBeGreaterThanOrEqual(5)
    expect(Math.abs(battements - Math.round(battements)), `${fichier} : ${battements.toFixed(3)} battements de ${periode.toFixed(4)} s`).toBeLessThan(0.05)
  }
})

test('vapeur : les coups d’échappement joués se rapprochent quand le train va vite', async ({ page }) => {
  await ecouter(page)
  await ouvrirLeRond(page)
  await choisir(page, 'Locomotive vapeur')
  await expect.poll(async () => (await sondeSon(page))?.fichiers.vapeurEchappement, { timeout: 30_000 }).toBe('pret')
  const duree = await dureeDecodee(page, 'vapeur-tchou.mp3')
  // L'écart entre deux coups, lu sur l'horloge du son, une fois l'allure « doucement » prise.
  const doucement = await allurePrise(page)
  let lent: number | null = null
  const depuisDoucement = await heureDuSon(page)
  await expect.poll(async () => (lent = cadence(await departsDe(page, duree, depuisDoucement))), { timeout: 30_000 }).not.toBeNull()
  // C'est l'écart que cette vitesse demande, pas un autre.
  expect(Math.abs(lent! / intervalleEchappement(doucement)! - 1)).toBeLessThan(0.05)
  expect(lent!).toBeLessThan(1)

  await page.getByRole('button', { name: 'Rouler vite' }).click()
  await expect.poll(async () => Number(await page.locator('canvas').getAttribute('data-vitesse')), { timeout: 20_000 }).toBeGreaterThan(doucement * VITESSES.vite * 1.5)
  const vivement = await allurePrise(page)
  // On ne compte que les coups partis une fois la nouvelle allure prise : aucun coup d'avant ne s'y mêle.
  const depuisVite = await heureDuSon(page)
  let vite: number | null = null
  await expect.poll(async () => (vite = cadence(await departsDe(page, duree, depuisVite))), { timeout: 30_000 }).not.toBeNull()
  expect(Math.abs(vite! / intervalleEchappement(vivement)! - 1)).toBeLessThan(0.05)
  expect(vite!).toBeLessThan(lent! * 0.8)
  expect(vite!).toBeGreaterThan(0.15)
})

test('appareil lent : les coups d’échappement gardent l’écart de la vitesse, pas celui des images', async ({ page }) => {
  await ecouter(page)
  await ouvrirLeRond(page)
  await choisir(page, 'Locomotive vapeur')
  await expect.poll(async () => (await sondeSon(page))?.fichiers.vapeurEchappement, { timeout: 30_000 }).toBe('pret')
  const duree = await dureeDecodee(page, 'vapeur-tchou.mp3')
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  await expect.poll(async () => Number(await page.locator('canvas').getAttribute('data-vitesse')), { timeout: 20_000 }).toBeGreaterThan(200)
  const voulu = intervalleEchappement(await allurePrise(page))!
  // L'appareil peine : la page est occupée un quart de seconde d'affilée, sans cesse. Avec le temps de
  // l'image, c'est plus long que l'écart entre deux coups, et que l'avance d'un cinquième de seconde.
  await page.evaluate(() => {
    window.setInterval(() => {
      const fin = performance.now() + 250
      while (performance.now() < fin);
    }, 270)
  })
  // Deux secondes pour que le rythme s'y fasse, puis douze coups de suite.
  const depuis = (await heureDuSon(page)) + 2
  let coups: number[] = []
  await expect.poll(async () => (coups = await departsDe(page, duree, depuis)).length, { timeout: 60_000 }).toBeGreaterThanOrEqual(12)
  const ecarts = coups.slice(1, 12).map((c, i) => (c - coups[i]!) / voulu)
  const dit = `écarts rapportés à l'écart voulu : ${ecarts.map((x) => x.toFixed(2)).join(' ')}`
  // Chaque coup tombe sur le rythme de la vitesse. Une machine d'essai qui cale plus longtemps que prévu peut
  // sauter un temps : l'écart vaut alors deux fois l'écart voulu, jamais une valeur entre les deux, ce qui
  // serait le rythme des images. Et sauter un temps reste l'exception.
  for (const e of ecarts) {
    expect(Math.round(e), dit).toBeGreaterThanOrEqual(1)
    expect(Math.abs(e - Math.round(e)), dit).toBeLessThan(0.05)
  }
  expect(ecarts.filter((e) => Math.round(e) === 1).length, dit).toBeGreaterThanOrEqual(9)
})

test('tant que la corne enregistrée n’est pas arrivée, c’est la corne calculée qui sonne', async ({ page }) => {
  await ecouter(page)
  let lacher = () => {}
  const retenue = new Promise<void>((resolve) => (lacher = resolve))
  await page.route('**/sons/diesel-corne-nette.mp3', async (route) => {
    await retenue
    await route.continue()
  })
  await ouvrir(page)
  await choisir(page, 'Locomotive diesel')
  // Le moteur est là, la corne pas encore.
  await expect.poll(async () => (await sondeSon(page))?.moteur, { timeout: 30_000 }).toBe('fichier')
  expect((await sondeSon(page))!.fichiers.dieselCorne).toBe('attente')
  await page.getByRole('button', { name: 'Corne du train' }).click()
  expect((await sondeSon(page))!.avertisseur).toBe('synthese')
  lacher()
  await pret(page, 'dieselCorne')
  // La corne calculée finit d'abord de sonner : un appui pendant ce temps n'en ajoute pas une seconde.
  await expect
    .poll(async () => {
      await page.getByRole('button', { name: 'Corne du train' }).click()
      return (await sondeSon(page))!.avertisseur
    }, { timeout: 30_000 })
    .toBe('fichier')
})

test('réappuyer sur l’avertisseur pendant qu’il sonne s’entend : un petit « toc », sans second avertisseur', async ({ page }) => {
  const erreurs = surveiller(page)
  await ecouter(page)
  await sansAmbiance(page)
  await ouvrir(page)
  await choisir(page, 'Locomotive diesel')
  await pret(page, 'dieselCorne')
  await arreter(page)
  // Trois appuis dans la même image : aucune machine lente ne laisse la corne finir entre deux.
  const releve = await page.getByRole('button', { name: 'Corne du train' }).evaluate((bouton) => {
    const toile = document.querySelector('canvas') as unknown as { sondeSon: () => { rappels: number } }
    const departs = () => (window as unknown as { ecoute: { departs: unknown[] } }).ecoute.departs.length
    ;(bouton as HTMLButtonElement).click()
    const apresUn = { departs: departs(), rappels: toile.sondeSon().rappels }
    ;(bouton as HTMLButtonElement).click()
    ;(bouton as HTMLButtonElement).click()
    return { apresUn, departs: departs(), rappels: toile.sondeSon().rappels }
  })
  // Deux appuis collés ne font qu'un « toc » : une source de plus, pas deux, et pas une corne.
  expect(releve.departs - releve.apresUn.departs).toBe(1)
  expect([releve.apresUn.rappels, releve.rappels]).toEqual([0, 1])
  expect(erreurs).toEqual([])
})

test('un son qui n’est pas arrivé est redemandé sans quitter la vue', async ({ page }) => {
  await ecouter(page)
  await sansAmbiance(page)
  let demandes = 0
  // Le réseau lâche une fois, puis revient.
  await page.route('**/sons/piles-klaxon.mp3', (route) => (++demandes === 1 ? route.abort() : route.continue()))
  await ouvrir(page)
  await pret(page, 'pilesKlaxon')
  expect(demandes).toBe(2)
  await page.getByRole('button', { name: 'Klaxon du train' }).click()
  expect((await sondeSon(page))!.avertisseur).toBe('fichier')
})

test('un fichier abîmé déjà rangé sur l’appareil en est retiré, et la visite suivante retrouve le vrai son', async ({ page }) => {
  const rangees = () =>
    page.evaluate(async () => (await (await caches.open('sons-du-train')).keys()).map((r) => new URL(r.url).pathname.split('/').pop()!).sort())
  await jusquAuCircuit(page)
  await page.evaluate(async () => {
    const rangement = await caches.open('sons-du-train')
    await rangement.put(new URL('sons/piles-klaxon.mp3', document.baseURI).href, new Response('ceci n’est pas un son', { headers: { 'content-type': 'audio/mpeg' } }))
    // Un son d'une version d'avant, remplacé depuis : il ne doit pas rester.
    await rangement.put(new URL('sons/diesel-ralenti.mp3', document.baseURI).href, new Response('ancien'))
  })
  await enRelief(page)
  await expect.poll(async () => (await sondeSon(page))?.fichiers.pilesKlaxon, { timeout: 30_000 }).toBe('echec')
  // Les autres sont arrivés et rangés ; le fichier abîmé et l'ancien ne sont plus sur l'appareil.
  await expect.poll(rangees, { timeout: 30_000 }).toEqual(FICHIERS.filter((f) => f !== 'piles-klaxon.mp3'))
  await recharger(page)
  await rouvrir(page)
  await expect.poll(() => etats(page), { timeout: 30_000 }).toEqual(['pret'])
  await expect.poll(rangees, { timeout: 30_000 }).toEqual(FICHIERS)
})

test('Réglages : chaque lien des crédits offre au doigt 44 px de haut', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await arriver(page)
  await page.getByRole('navigation').getByRole('button', { name: 'Réglages' }).click()
  await franchirLaPorte(page)
  await ouvrirLesCredits(page)
  const liens = page.locator('.sons a')
  await expect(liens).toHaveCount(SONS.length + 1)
  await page.evaluate(() => document.fonts.ready)
  // Chaque morceau d'un lien coupé en deux lignes compte : c'est lui que le doigt vise.
  const hauteurs = await liens.evaluateAll((tous) => tous.flatMap((a) => [...a.getClientRects()].map((r) => r.height)))
  expect(Math.min(...hauteurs)).toBeGreaterThanOrEqual(44)
})

for (const fenetre of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  test(`Réglages à ${fenetre.width} px : aucune ligne des crédits ne commence par une virgule ou un point`, async ({ page }) => {
    await page.setViewportSize(fenetre)
    await arriver(page)
    await page.getByRole('navigation').getByRole('button', { name: 'Réglages' }).click()
    await franchirLaPorte(page)
    await ouvrirLesCredits(page)
    await expect(page.getByRole('list', { name: 'Enregistrements utilisés' }).getByRole('listitem')).toHaveCount(SONS.length)
    await page.evaluate(() => document.fonts.ready)
    // Chaque virgule ou point qui suit un mot doit rester sur la ligne de ce mot.
    const orphelines = await page.locator('.sons').evaluate((section) => {
      const trouvees: string[] = []
      const marcheur = document.createTreeWalker(section, NodeFilter.SHOW_TEXT)
      const lettres: { noeud: Text; rang: number }[] = []
      for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) for (let i = 0; i < (n as Text).data.length; i++) lettres.push({ noeud: n as Text, rang: i })
      const boite = (l: { noeud: Text; rang: number }) => {
        const plage = document.createRange()
        plage.setStart(l.noeud, l.rang)
        plage.setEnd(l.noeud, l.rang + 1)
        return plage.getBoundingClientRect()
      }
      for (let i = 1; i < lettres.length; i++) {
        const l = lettres[i]!
        const signe = l.noeud.data[l.rang]!
        const avant = lettres[i - 1]!
        if (!/[,.]/.test(signe) || /\s/.test(avant.noeud.data[avant.rang]!)) continue
        // Même bloc de texte seulement : un point peut ouvrir un paragraphe, pas une ligne au milieu d'une phrase.
        if (avant.noeud.parentElement!.closest('li, p') !== l.noeud.parentElement!.closest('li, p')) continue
        const [ici, la] = [boite(l), boite(avant)]
        if (ici.width > 0 && la.width > 0 && ici.top >= la.bottom - 1) trouvees.push(`« ${signe}${l.noeud.data.slice(l.rang + 1, l.rang + 14)} »`)
      }
      return trouvees
    })
    expect(orphelines).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })
}
