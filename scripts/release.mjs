// Prépare l'étiquette et la release à partir des fichiers de la version :
// vérifie que package.json, src/nouveautes.json et CHANGELOG.md disent le même
// numéro, puis écrit les notes (les trois points) sur la sortie.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export function preparer(paquet, nouveautes, journal) {
  const { version } = paquet
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`Version « ${version} » : attendu X.Y.Z.`)
  if (nouveautes.version !== version)
    throw new Error(`src/nouveautes.json dit ${nouveautes.version}, package.json dit ${version}.`)
  if (nouveautes.points.length !== 3) throw new Error('src/nouveautes.json : il faut exactement trois points.')
  if (!journal.includes(`\n## ${version} — `)) throw new Error(`CHANGELOG.md n’a pas de section « ${version} ».`)
  const notes = nouveautes.points.map((p) => `- ${p}`).join('\n')
  return { version, etiquette: `v${version}`, notes: `${notes}\n\nLe détail est dans CHANGELOG.md.\n` }
}

export function lire(racine = new URL('..', import.meta.url)) {
  const texte = (chemin) => readFileSync(new URL(chemin, racine), 'utf8')
  return preparer(JSON.parse(texte('package.json')), JSON.parse(texte('src/nouveautes.json')), texte('CHANGELOG.md'))
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { etiquette, notes } = lire()
  process.stdout.write(process.argv[2] === 'etiquette' ? etiquette : notes)
}
