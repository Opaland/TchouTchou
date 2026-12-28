// Les releases GitHub viennent de docs/releases/X.Y.Z.md : un texte écrit pour
// être lu, l'application et le moteur séparés, les tickets classés par type.
// Vérifie aussi que la version courante a les mêmes numéro partout.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const RACINE = new URL('..', import.meta.url)
const RUBRIQUES = ['Nouveautés', 'Améliorations pour les enfants', 'Préparations', 'Corrections', 'Préparations techniques']

export function lireNotes(version, texte) {
  const commit = /^<!-- commit: ([0-9a-f]{40}) -->$/m.exec(texte)?.[1] ?? null
  const titre = /^<!-- titre: (.+) -->$/m.exec(texte)?.[1] ?? `Version ${version}`
  const parties = [...texte.matchAll(/^## (.+)$/gm)].map((m) => m[1])
  if (!parties.length || parties.some((p) => p !== 'L’application' && p !== 'Le moteur'))
    throw new Error(`Notes ${version} : les parties sont « L’application » et « Le moteur ».`)
  for (const [, rubrique] of texte.matchAll(/^### (.+)$/gm))
    if (!RUBRIQUES.includes(rubrique)) throw new Error(`Notes ${version} : rubrique inconnue « ${rubrique} ».`)
  return { version, etiquette: `v${version}`, titre, commit, texte }
}

export function preparer(paquet, nouveautes, journal, notes) {
  const { version } = paquet
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`Version « ${version} » : attendu X.Y.Z.`)
  if (nouveautes.version !== version)
    throw new Error(`src/nouveautes.json dit ${nouveautes.version}, package.json dit ${version}.`)
  if (nouveautes.points.length !== 3) throw new Error('src/nouveautes.json : il faut exactement trois points.')
  if (!journal.includes(`\n## ${version} — `)) throw new Error(`CHANGELOG.md n’a pas de section « ${version} ».`)
  if (!notes.some((n) => n.version === version)) throw new Error(`Il manque docs/releases/${version}.md.`)
  return notes
}

export function lire(racine = RACINE) {
  const texte = (chemin) => readFileSync(new URL(chemin, racine), 'utf8')
  const notes = readdirSync(new URL('docs/releases/', racine))
    .filter((f) => /^\d+\.\d+\.\d+\.md$/.test(f))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map((f) => lireNotes(f.slice(0, -3), texte(`docs/releases/${f}`)))
  return preparer(JSON.parse(texte('package.json')), JSON.parse(texte('src/nouveautes.json')), texte('CHANGELOG.md'), notes)
}

// Pour la « Mise en ligne » : une ligne par version (étiquette, commit, titre),
// les notes de chacune dans notes-vX.Y.Z.md.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  for (const n of lire()) {
    writeFileSync(`notes-${n.etiquette}.md`, n.texte)
    process.stdout.write(`${n.etiquette}\t${n.commit ?? '-'}\t${n.titre}\n`)
  }
}
