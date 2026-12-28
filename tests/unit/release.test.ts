import { describe, expect, it } from 'vitest'
// @ts-expect-error : script sans types, lancé par la « Mise en ligne »
import { lire, lireNotes, preparer } from '../../scripts/release.mjs'

const paquet = { version: '1.2.0' }
const nouveautes = { version: '1.2.0', points: ['a', 'b', 'c'] }
const journal = '# Journal\n\n## 1.2.0 — 28 décembre 2026\n'
const notes = [lireNotes('1.2.0', '## L’application\n\n### Corrections\n- x (#1)\n')]

describe('release', () => {
  it('lit le titre, le commit et les parties', () => {
    const commit = 'a'.repeat(40)
    const n = lireNotes('1.0.0', `<!-- commit: ${commit} -->\n<!-- titre: Un -->\n## Le moteur\n`)
    expect([n.etiquette, n.commit, n.titre]).toEqual(['v1.0.0', commit, 'Un'])
  })
  it('refuse des notes mal rangées', () => {
    expect(() => lireNotes('1.0.0', 'rien')).toThrow('parties')
    expect(() => lireNotes('1.0.0', '## Le moteur\n### Divers\n')).toThrow('rubrique')
  })
  it('refuse des numéros qui ne concordent pas', () => {
    expect(() => preparer(paquet, { ...nouveautes, version: '1.1.0' }, journal, notes)).toThrow('nouveautes.json')
    expect(() => preparer(paquet, nouveautes, '# Journal\n', notes)).toThrow('CHANGELOG')
    expect(() => preparer(paquet, { ...nouveautes, points: ['a'] }, journal, notes)).toThrow('trois points')
    expect(() => preparer(paquet, nouveautes, journal, [])).toThrow('docs/releases/1.2.0.md')
  })
  it('la version du dépôt est cohérente', () => {
    expect(() => lire(new URL('../../', 'file://' + __filename))).not.toThrow()
  })
})
