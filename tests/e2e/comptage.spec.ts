import { expect, test, type Page, type Request, type Route } from '@playwright/test'

/** Une fausse clé : aucun appel réel n'est fait, l'API est simulée par chaque test. */
const CLE = 'cle-essai-0123456789-abcdefghijklmnop'
const API = 'https://api.anthropic.com/**'
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }

type Reponse = { status: number; body: unknown } | 'coupure'

/** Simule l'API ; rend la liste des demandes reçues (hors pré-vérification du navigateur). */
async function simuler(page: Page, reponse: (n: number) => Reponse): Promise<Request[]> {
  const recues: Request[] = []
  await page.route(API, async (route: Route) => {
    const demande = route.request()
    if (demande.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    recues.push(demande)
    const r = reponse(recues.length)
    if (r === 'coupure') return route.abort('internetdisconnected')
    return route.fulfill({ status: r.status, headers: CORS, contentType: 'application/json', body: JSON.stringify(r.body) })
  })
  return recues
}

function message(texte: string, arret = 'end_turn') {
  return {
    status: 200,
    body: {
      id: 'msg_essai',
      type: 'message',
      role: 'assistant',
      model: 'claude-opus-5-6',
      content: texte === '' ? [] : [{ type: 'text', text: texte }],
      stop_reason: arret,
      stop_sequence: null,
      usage: { input_tokens: 10, output_tokens: 10 },
    },
  }
}

function comptage(photos: unknown[]) {
  return message(JSON.stringify({ photos }))
}

function erreur(status: number, type: string) {
  return { status, body: { type: 'error', error: { type, message: 'essai' } } }
}

/** Une petite image dessinée en mémoire : aucune vraie photo dans le dépôt. */
async function image(page: Page, nom: string) {
  const donnees = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 1600
    c.height = 1200
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#3f9a6f'
    ctx.fillRect(0, 0, 1600, 1200)
    ctx.fillStyle = '#e6c88f'
    for (let i = 0; i < 4; i++) ctx.fillRect(150, 150 + i * 250, 1100, 120)
    return c.toDataURL('image/png').split(',')[1]!
  })
  return { name: nom, mimeType: 'image/png', buffer: Buffer.from(donnees, 'base64') }
}

async function saisirCle(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Réglages' }).click()
  const champ = page.getByLabel('Clé Anthropic')
  await expect(champ).toHaveAttribute('type', 'password')
  await champ.pressSequentially(CLE)
  await page.getByRole('button', { name: 'Enregistrer la clé' }).click()
  await expect(page.getByText('Clé enregistrée sur cet appareil.')).toBeVisible()
}

async function choisirPhotos(page: Page, combien: number) {
  await page.getByRole('button', { name: 'Mes rails' }).click()
  await page.getByRole('button', { name: 'Compter avec des photos' }).click()
  const fichiers = []
  for (let i = 0; i < combien; i++) fichiers.push(await image(page, `rails-${i + 1}.png`))
  await page.getByLabel('Choisir des photos').setInputFiles(fichiers)
  await expect(page.locator('.photos img')).toHaveCount(combien)
  // Une grande photo ne doit pas élargir la page : sinon les boutons se retrouvent hors d'atteinte.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
}

const nombre = (page: Page, piece: string) => page.getByLabel(`Nombre de pièces : ${piece}`)

test('sans clé, le bouton explique où la saisir et y mène, sans rien envoyer', async ({ page }) => {
  const recues = await simuler(page, () => comptage([]))
  await page.goto('/')
  await page.getByRole('button', { name: 'Compter avec des photos' }).click()
  await expect(page.getByRole('heading', { name: 'Il manque une clé' })).toBeVisible()
  await expect(page.locator('input[type=file]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Saisir ma clé dans Réglages' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible()
  await expect(page.getByLabel('Clé Anthropic')).toBeFocused()
  expect(recues).toHaveLength(0)
})

test('deux photos comptées, relues, corrigées puis ajoutées à la caisse, et annulables', async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  const recues = await simuler(page, () =>
    comptage([
      { numero: 1, pieces: [{ id: 'droite-longue', quantite: 4, confiance: 'sure' }, { id: 'courbe-grande', quantite: 8, confiance: 'moyenne' }], remarques: [] },
      { numero: 2, pieces: [{ id: 'droite-longue', quantite: 2, confiance: 'faible' }, { id: 'arbre', quantite: 3, confiance: 'sure' }], remarques: ['Deux pièces se chevauchent.'] },
    ]),
  )
  await saisirCle(page)
  await page.getByRole('button', { name: 'Mes rails' }).click()
  await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).click()
  await expect(nombre(page, 'Droite longue')).toHaveValue('2')

  await choisirPhotos(page, 2)
  // Le champ de prise de vue est celui que le téléphone ouvre sur l'appareil photo.
  await expect(page.locator('input[type=file][accept="image/*"][capture="environment"][multiple]')).toHaveCount(1)
  // Avant l'envoi : ce qui part, où, et qui paie.
  const envoi = page.locator('.envoi')
  await expect(envoi).toContainText('Ces 2 photos vont partir chez Anthropic')
  await expect(envoi).toContainText('Rien d’autre ne part')
  await expect(envoi).toContainText('facturée sur votre compte Anthropic')
  expect(recues).toHaveLength(0)

  await page.getByRole('button', { name: 'Envoyer et compter' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Relire le comptage' })).toBeVisible()

  // La demande : la clé dans son en-tête, deux images JPEG réduites, le modèle et la sortie structurée.
  expect(recues).toHaveLength(1)
  const demande = recues[0]!
  expect(new URL(demande.url()).pathname).toBe('/v1/messages')
  expect(demande.url()).not.toContain(CLE)
  const entetes = await demande.allHeaders()
  expect(entetes['authorization']).toBe(`Bearer ${CLE}`)
  expect(entetes['anthropic-dangerous-direct-browser-access']).toBe('true')
  const corps = demande.postDataJSON()
  expect(JSON.stringify(corps)).not.toContain(CLE)
  expect(corps.model).toBe('claude-opus-5-6')
  expect(corps.output_config.format.type).toBe('json_schema')
  const images = corps.messages[0].content.filter((b: { type: string }) => b.type === 'image')
  expect(images).toHaveLength(2)
  for (const i of images) {
    expect(i.source.media_type).toBe('image/jpeg')
    // Un JPEG encodé commence toujours par ces caractères.
    expect(i.source.data.startsWith('/9j/')).toBe(true)
  }

  // La relecture : quantités additionnées, confiance la plus basse, remarque située.
  await expect(page.getByText('17 pièces trouvées')).toBeVisible()
  await expect(nombre(page, 'Droite longue')).toHaveValue('6')
  await expect(nombre(page, 'Grande courbe')).toHaveValue('8')
  await expect(nombre(page, 'Arbre')).toHaveValue('3')
  await expect(nombre(page, 'Tunnel')).toHaveValue('0')
  const ligne = (nom: string) => page.locator('.piece', { hasText: nom })
  await expect(ligne('Droite longue')).toContainText('Peu sûr : recomptez')
  await expect(ligne('Grande courbe')).toContainText('À vérifier')
  await expect(ligne('Arbre')).toContainText('Sûr')
  await expect(ligne('Tunnel')).toContainText('Aucune vue')
  await expect(page.getByText('Photo 2 : Deux pièces se chevauchent.')).toBeVisible()

  // Le parent corrige avec les mêmes compteurs que la caisse.
  await page.getByRole('button', { name: 'Retirer une pièce : Droite longue' }).click()
  await page.getByRole('button', { name: 'Ajouter une pièce : Tunnel' }).click()
  await expect(nombre(page, 'Droite longue')).toHaveValue('5')

  await page.getByRole('button', { name: 'Ajouter à la caisse' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
  await expect(nombre(page, 'Droite longue')).toHaveValue('7')
  await expect(nombre(page, 'Grande courbe')).toHaveValue('16')
  await expect(nombre(page, 'Tunnel')).toHaveValue('1')
  await expect(nombre(page, 'Arbre')).toHaveValue('3')

  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await expect(nombre(page, 'Droite longue')).toHaveValue('2')
  await expect(nombre(page, 'Grande courbe')).toHaveValue('8')
  await expect(nombre(page, 'Arbre')).toHaveValue('0')
  expect(erreurs).toEqual([])
})

test('« Remplacer la caisse » remplace tout, et s’annule', async ({ page }) => {
  await simuler(page, () => comptage([{ numero: 1, pieces: [{ id: 'gare', quantite: 1, confiance: 'sure' }, { id: 'droite-courte', quantite: 5, confiance: 'sure' }], remarques: [] }]))
  await saisirCle(page)
  await page.getByRole('button', { name: 'Mes rails' }).click()
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await choisirPhotos(page, 1)
  await expect(page.locator('.envoi')).toContainText('Cette photo va partir chez Anthropic')
  await page.getByRole('button', { name: 'Envoyer et compter' }).click()
  await page.getByRole('button', { name: 'Remplacer la caisse' }).click()
  await expect(page.getByText('6 pièces dans la caisse, dont 5 rails.')).toBeVisible()
  await expect(nombre(page, 'Grande courbe')).toHaveValue('0')
  await expect(nombre(page, 'Droite courte')).toHaveValue('5')
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await expect(nombre(page, 'Grande courbe')).toHaveValue('16')
  await expect(nombre(page, 'Droite courte')).toHaveValue('10')
})

const ECHECS: Array<{ nom: string; reponse: Reponse; texte: string }> = [
  { nom: 'clé refusée (401)', reponse: erreur(401, 'authentication_error'), texte: 'La clé a été refusée' },
  { nom: 'quota atteint (429)', reponse: erreur(429, 'rate_limit_error'), texte: 'surchargé, ou le quota' },
  { nom: 'service surchargé (529)', reponse: erreur(529, 'overloaded_error'), texte: 'surchargé, ou le quota' },
  { nom: 'pas de réseau', reponse: 'coupure', texte: 'Pas de réseau' },
  { nom: 'refus du modèle', reponse: message('', 'refusal'), texte: 'Le modèle a refusé' },
  { nom: 'réponse qui n’est pas du JSON', reponse: message('Voici : 3 arbres et <b>2</b> gares'), texte: 'La réponse était illisible' },
  { nom: 'réponse JSON sans la bonne forme', reponse: message('{"arbre": 3}'), texte: 'La réponse était illisible' },
  { nom: 'réponse coupée', reponse: message('{"photos":[', 'max_tokens'), texte: 'La réponse était illisible' },
]

for (const echec of ECHECS) {
  test(`${echec.nom} : un message clair, les photos gardées, et l’on peut réessayer`, async ({ page }) => {
    let panne = true
    const recues = await simuler(page, () =>
      panne ? echec.reponse : comptage([{ numero: 1, pieces: [{ id: 'arbre', quantite: 2, confiance: 'sure' }], remarques: [] }]),
    )
    await saisirCle(page)
    await choisirPhotos(page, 2)
    await page.getByRole('button', { name: 'Envoyer et compter' }).click()

    const alerte = page.getByRole('alert')
    await expect(alerte).toContainText(echec.texte, { timeout: 20_000 })
    await expect(alerte).toContainText('Vos photos sont toujours là')
    // Ni la clé ni le message technique du service ne sont montrés.
    await expect(page.locator('body')).not.toContainText(CLE)
    await expect(page.locator('body')).not.toContainText('essai')
    await expect(page.locator('.photos img')).toHaveCount(2)
    expect(recues.length).toBeGreaterThanOrEqual(1)
    if (echec.nom.startsWith('clé refusée')) await expect(page.getByRole('button', { name: 'Ouvrir Réglages' })).toBeVisible()

    // L'écran n'est pas bloqué : le même envoi réussit dès que la panne cesse.
    panne = false
    await page.getByRole('button', { name: 'Réessayer' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Relire le comptage' })).toBeVisible()
    await expect(nombre(page, 'Arbre')).toHaveValue('2')
  })
}

test('une réponse hostile est bornée, triée et affichée comme du texte', async ({ page }) => {
  const alertes: string[] = []
  page.on('dialog', (d) => {
    alertes.push(d.message())
    void d.dismiss()
  })
  await simuler(page, () =>
    comptage([
      {
        numero: 1,
        pieces: [
          { id: 'aiguillage-pirate', quantite: 7, confiance: 'sure' },
          { id: 'arbre', quantite: 1e9, confiance: 'sure' },
          { id: 'gare', quantite: -5, confiance: 'sure' },
          { id: 'pilier', quantite: 2.7, confiance: 'certaine' },
        ],
        remarques: ['<script>window.pirate = 1</script><img src=x onerror="window.pirate = 2">', 'x'.repeat(5000)],
      },
    ]),
  )
  await saisirCle(page)
  await choisirPhotos(page, 1)
  await page.getByRole('button', { name: 'Envoyer et compter' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Relire le comptage' })).toBeVisible()

  await expect(nombre(page, 'Arbre')).toHaveValue('999')
  await expect(page.locator('.piece', { hasText: 'Arbre' })).toContainText('Peu sûr : recomptez')
  await expect(nombre(page, 'Gare ou maison')).toHaveValue('0')
  await expect(nombre(page, 'Pilier de pont')).toHaveValue('2')
  await expect(page.locator('.piece', { hasText: 'Pilier de pont' })).toContainText('Peu sûr : recomptez')
  await expect(page.locator('.pieces .piece')).toHaveCount(10)
  await expect(page.locator('body')).not.toContainText('aiguillage-pirate')
  await expect(page.getByText('Une réponse a été écartée')).toBeVisible()

  // La remarque est du texte : la balise se lit, elle ne s'exécute pas.
  const remarques = page.locator('.remarques li')
  await expect(remarques.first()).toHaveText('<script>window.pirate = 1</script><img src=x onerror="window.pirate = 2">')
  expect(await page.locator('.remarques script, .remarques img').count()).toBe(0)
  expect(await page.evaluate(() => (window as unknown as { pirate?: number }).pirate)).toBeUndefined()
  expect(((await remarques.nth(1).textContent()) ?? '').length).toBeLessThanOrEqual(200)
  expect(alertes).toEqual([])

  // Même versée, la quantité démesurée reste dans les bornes de la caisse.
  await page.getByRole('button', { name: 'Ajouter à la caisse' }).click()
  await expect(nombre(page, 'Arbre')).toHaveValue('999')
  const garde = await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.inventaire)
  expect(garde).toEqual({ arbre: 999, pilier: 2 })
})

test('la clé reste à part : ni dans la caisse gardée, ni dans l’adresse, ni dans un lien de partage', async ({ page }) => {
  await simuler(page, () => comptage([{ numero: 1, pieces: [{ id: 'courbe-grande', quantite: 8, confiance: 'sure' }], remarques: [] }]))
  await saisirCle(page)
  // Une fois enregistrée, la clé n'est plus affichée nulle part.
  await expect(page.getByLabel('Clé Anthropic')).toHaveValue('')
  await expect(page.locator('body')).not.toContainText(CLE)
  expect(await page.evaluate(() => localStorage.getItem('tchoutchou-cle'))).toBe(CLE)

  await choisirPhotos(page, 1)
  await page.getByRole('button', { name: 'Envoyer et compter' }).click()
  await page.getByRole('button', { name: 'Ajouter à la caisse' }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.locator('.idee .apercu').first().click()
  // Le lien de partage est attrapé à la place du menu de partage du téléphone.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (d: { url?: string }) => void ((window as unknown as { lienPartage?: string }).lienPartage = d.url) })
  })
  await page.locator('.partage summary').click()
  await page.getByRole('button', { name: 'Envoyer le lien' }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { lienPartage?: string }).lienPartage ?? '')).toContain('#')

  const etat = await page.evaluate(() => ({
    garde: localStorage.getItem('tchoutchou-v1') ?? '',
    cles: Object.keys(localStorage).sort(),
    session: JSON.stringify(sessionStorage),
    adresse: location.href,
    lien: (window as unknown as { lienPartage?: string }).lienPartage ?? '',
    page: document.documentElement.outerHTML,
  }))
  expect(etat.garde).toContain('courbe-grande')
  expect(etat.garde).not.toContain(CLE)
  expect(etat.cles).toEqual(['tchoutchou-cle', 'tchoutchou-v1'])
  expect(etat.session).not.toContain(CLE)
  expect(etat.adresse).not.toContain(CLE)
  expect(etat.lien).toContain('#')
  expect(etat.lien).not.toContain(CLE)
  expect(etat.page).not.toContain(CLE)
  expect(page.url()).not.toContain(CLE)
})

test('la clé s’efface d’un bouton, et une saisie qui n’est pas une clé est refusée', async ({ page }) => {
  await saisirCle(page)
  await page.getByRole('button', { name: 'Effacer la clé' }).click()
  await expect(page.getByText('Clé effacée de cet appareil.')).toBeVisible()
  await expect(page.getByText('Aucune clé enregistrée.')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('tchoutchou-cle'))).toBeNull()

  await page.getByLabel('Clé Anthropic').pressSequentially('pas une clé')
  await page.getByRole('button', { name: 'Enregistrer la clé' }).click()
  await expect(page.getByText('Cela ne ressemble pas à une clé')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('tchoutchou-cle'))).toBeNull()

  await page.getByRole('button', { name: 'Mes rails' }).click()
  await page.getByRole('button', { name: 'Compter avec des photos' }).click()
  await expect(page.getByRole('heading', { name: 'Il manque une clé' })).toBeVisible()
})

test('pas plus de six photos, et une photo se retire', async ({ page }) => {
  await saisirCle(page)
  await page.getByRole('button', { name: 'Mes rails' }).click()
  await page.getByRole('button', { name: 'Compter avec des photos' }).click()
  const fichiers = []
  for (let i = 0; i < 8; i++) fichiers.push(await image(page, `rails-${i + 1}.png`))
  await page.getByLabel('Choisir des photos').setInputFiles(fichiers)
  await expect(page.locator('.photos img')).toHaveCount(6)
  await expect(page.getByText('Pas plus de 6 photos à la fois')).toBeVisible()
  await expect(page.getByLabel('Choisir des photos')).toBeDisabled()
  await page.getByRole('button', { name: 'Retirer la photo 2' }).click()
  await expect(page.locator('.photos img')).toHaveCount(5)
  await expect(page.getByLabel('Choisir des photos')).toBeEnabled()
})

test('les réglages ne promettent plus que rien ne quitte l’appareil', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Réglages' }).click()
  await expect(page.locator('body')).not.toContainText('Rien n’est envoyé ailleurs')
  await expect(page.getByText(/les photos que\s+vous envoyez vous-même pour compter la caisse partent chez Anthropic/)).toBeVisible()
})
