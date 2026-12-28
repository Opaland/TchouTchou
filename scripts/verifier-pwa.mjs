/**
 * La distribution en PWA, vue de l'extérieur : ce qu'un téléphone reçoit à l'adresse donnée.
 *   node scripts/verifier-pwa.mjs [adresse]
 * Sans adresse : le site en ligne. Pour la version locale : `npm run build && npm run preview`,
 * puis passer http://localhost:4321/. Derrière un mandataire : NODE_USE_ENV_PROXY=1.
 */
const racine = new URL(process.argv[2] ?? 'https://opaland.github.io/TchouTchou/')
if (!racine.pathname.endsWith('/')) racine.pathname += '/'

let echecs = 0
function verifier(vrai, quoi) {
  console.log(`${vrai ? 'ok ' : 'NON'} ${quoi}`)
  if (!vrai) echecs++
}

async function recevoir(chemin) {
  const reponse = await fetch(new URL(chemin, racine), { cache: 'no-store' })
  return { ok: reponse.ok, type: reponse.headers.get('content-type') ?? '', corps: Buffer.from(await reponse.arrayBuffer()) }
}

/** Les dimensions sont écrites dans les seize octets qui suivent la signature d'un PNG. */
const taillePng = (corps) => (corps.length > 24 && corps.toString('latin1', 1, 4) === 'PNG' ? `${corps.readUInt32BE(16)}x${corps.readUInt32BE(20)}` : null)

verifier(racine.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(racine.hostname), 'adresse sûre (HTTPS ou localhost)')

const page = await recevoir('.')
verifier(page.ok, `page d’accueil servie (${racine})`)
const html = page.corps.toString()
verifier(/<link rel="manifest"/.test(html), 'la page nomme son manifeste')
verifier(/apple-touch-icon/.test(html), 'icône pour l’écran d’accueil d’un iPhone')
verifier(/Content-Security-Policy/.test(html), 'règles de contenu (CSP) présentes')

const reponseManifeste = await recevoir('manifest.webmanifest')
verifier(reponseManifeste.ok, 'manifeste servi')
let manifeste = {}
try {
  manifeste = JSON.parse(reponseManifeste.corps.toString())
} catch {
  verifier(false, 'manifeste lisible (JSON)')
}
for (const champ of ['name', 'short_name', 'start_url', 'scope', 'theme_color', 'background_color', 'lang']) verifier(!!manifeste[champ], `manifeste : ${champ}`)
verifier(manifeste.display === 'standalone', 'manifeste : s’ouvre comme une application')
const icones = manifeste.icons ?? []
for (const taille of ['192x192', '512x512']) verifier(icones.some((i) => i.sizes === taille), `manifeste : icône ${taille}`)
verifier(icones.some((i) => i.purpose === 'maskable'), 'manifeste : icône découpable')
for (const icone of icones) {
  const recue = await recevoir(icone.src)
  const annoncee = icone.sizes === 'any' || taillePng(recue.corps) === icone.sizes
  verifier(recue.ok && annoncee, `icône ${icone.src} (${icone.sizes})`)
}

const ouvrier = await recevoir('sw.js')
verifier(ouvrier.ok && /javascript/.test(ouvrier.type), 'service worker servi en JavaScript')
const code = ouvrier.corps.toString()
const precache = [...code.matchAll(/url:"([^"]+)"/g)].map((m) => m[1])
verifier(precache.includes('index.html'), `précache : ${precache.length} fichiers, dont la page d’accueil`)
const absents = []
for (let i = 0; i < precache.length; i += 8) {
  const lot = precache.slice(i, i + 8)
  const recus = await Promise.all(lot.map((c) => recevoir(c)))
  absents.push(...lot.filter((_, n) => !recus[n].ok))
}
verifier(absents.length === 0, `précache : tout est servi${absents.length ? ` (manquent : ${absents.join(', ')})` : ''}`)
verifier(/SKIP_WAITING/.test(code), 'une nouvelle version attend l’accord avant de prendre la place')

console.log(echecs === 0 ? '\nTout est en ordre.' : `\n${echecs} point(s) à voir.`)
process.exitCode = echecs === 0 ? 0 : 1
