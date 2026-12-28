import { describe, expect, it } from 'vitest'
// @ts-expect-error : script sans types, lancé par la « Mise en ligne »
import { lire, preparer } from '../../scripts/release.mjs'

const paquet = { version: '1.2.0' }
const nouveautes = { version: '1.2.0', points: ['a', 'b', 'c'] }
const journal = '# Journal\n\n## 1.2.0 — 28 décembre 2026\n'

describe('release', () => {
  it('donne l’étiquette et les trois points', () => {
    const r = preparer(paquet, nouveautes, journal)
    expect(r.etiquette).toBe('v1.2.0')
    expect(r.notes).toContain('- a\n- b\n- c')
  })
  it('refuse des numéros qui ne concordent pas', () => {
    expect(() => preparer(paquet, { ...nouveautes, version: '1.1.0' }, journal)).toThrow('nouveautes.json')
    expect(() => preparer(paquet, nouveautes, '# Journal\n')).toThrow('CHANGELOG')
    expect(() => preparer(paquet, { ...nouveautes, points: ['a'] }, journal)).toThrow('trois points')
  })
  it('la version du dépôt est cohérente', () => {
    expect(() => lire(new URL('../../', 'file://' + __filename))).not.toThrow()
  })
})
