import { describe, expect, it } from 'vitest'
import journal from '../../CHANGELOG.md?raw'
import paquet from '../../package.json'
import nouveautes from '../../src/nouveautes.json'
import { dateEnToutesLettres } from '../../src/vues/Version'

describe('version affichée et mini journal', () => {
  it('a exactement trois points, tous remplis', () => {
    expect(nouveautes.points).toHaveLength(3)
    for (const p of nouveautes.points) expect(p.trim()).not.toBe('')
  })

  it('décrit la version de package.json : les trois points ne restent pas d’une version passée', () => {
    expect(nouveautes.version).toBe(paquet.version)
  })

  it('porte la date de la section du journal de cette version', () => {
    expect(journal).toContain(`\n## ${paquet.version} — ${dateEnToutesLettres(nouveautes.date)}\n`)
  })
})
