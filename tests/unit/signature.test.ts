import { describe, expect, it } from 'vitest'
import { formesMontees, trouver } from '../../src/domaine/montes'
import { decoder, encoder } from '../../src/domaine/partage'
import { assainir } from '../../src/domaine/sauvegarde'
import { resigner } from '../../src/domaine/signature'
import { signature } from '../../src/domaine/solveur'
import { compacter, relire } from '../../src/etat/lot'
import type { Circuit } from '../../src/domaine/circuit'

const circuit = (code: string): Circuit => ({ id: code, nom: 'Le mien', elements: decoder(code)! })

/** Comme avant la correction : à l'envers, les mini-droites « e » (deux creux) et « E » (deux boutons) restaient. */
const AVANT_RETOUR: Record<string, string> = { G: 'D', D: 'G', g: 'd', d: 'g', M: 'N', N: 'M', F: 'H', H: 'F' }
const AVANT_MIROIR: Record<string, string> = { G: 'D', D: 'G', g: 'd', d: 'g', Y: 'y', y: 'Y' }
const traduire = (s: string, t: Record<string, string>) => [...s].map((x) => t[x] ?? x).join('')
const tourner = (s: string) => Array.from({ length: s.length }, (_, i) => s.slice(i) + s.slice(0, i)).sort()[0]!
/** Les quatre écritures parmi lesquelles l'ancienne règle choisissait la signature. */
const anciennes = (s: string) => {
  const retour = traduire([...s].reverse().join(''), AVANT_RETOUR)
  return [s, traduire(s, AVANT_MIROIR), retour, traduire(retour, AVANT_MIROIR)].map(tourner)
}

/** Des circuits tels que l'application les pose : toujours deux creux puis deux boutons. */
const CIRCUITS = ['GGGGLeEGGGGLC', 'GGGGeEeEGGGGLL', 'GGDDGGGGeELGGDDGGGGLeE', 'EGGGGLCGGGGLe', 'GGGGMLNGGGGLeEL']

describe('les mini-droites dans un circuit pris à l’envers', () => {
  it.each(CIRCUITS)('%s : la signature remet toujours les deux creux avant les deux boutons', (code) => {
    const cle = signature(circuit(code))
    // Deux fois la clé : la paire peut être à cheval sur la fin et le début.
    expect(cle + cle).toContain('eE')
    // Aucune suite de mini-droites ne commence par les deux boutons.
    expect(cle.slice(-1) + cle).not.toMatch(/[^eE]E/)
    // Monté dans l'autre sens, boutons vers l'avant : c'est le même circuit.
    const envers = traduire([...code].reverse().join(''), { ...AVANT_RETOUR, e: 'E', E: 'e' })
    expect(signature(circuit(envers))).toBe(cle)
  })

  it.each(CIRCUITS)('%s : toute signature gardée avant redonne celle d’aujourd’hui, et n’en bouge plus', (code) => {
    const cle = signature(circuit(code))
    for (const ancienne of anciennes(code)) expect(resigner(ancienne), ancienne).toBe(cle)
    expect(resigner(cle)).toBe(cle)
  })

  it('sans mini-droite, une signature gardée ne change pas d’une lettre', () => {
    for (const s of ['GGGGGGGG', 'CGGGGLCGGGGL', 'ZZZZ']) expect(resigner(s)).toBe(s)
  })

  it('les étoiles, les circuits déjà vus et les circuits gardés se relisent sans perte', () => {
    for (const code of CIRCUITS) {
      for (const ancienne of anciennes(code)) {
        const d = assainir({
          montesRetires: [ancienne, 'GGGGGGGG'],
          dejaVus: [ancienne],
          favoris: [{ circuit: { ...circuit(code), id: ancienne }, ajoute: 1, monte: { dernier: 1, fois: 2 } }],
          ecartes: [circuit(code)],
        })
        const cle = signature(circuit(code))
        expect(d.montesRetires).toEqual([cle, 'GGGGGGGG'])
        expect(d.dejaVus).toEqual([cle])
        // Le circuit gardé ne bouge pas, rail pour rail, avec sa marque.
        expect(encoder(d.favoris[0]!.circuit)).toBe(code)
        expect(d.favoris[0]!.monte?.fois).toBe(2)
        expect(trouver(d.favoris, circuit(code))).toBe(d.favoris[0])
        expect(formesMontees(d.favoris, d.montesRetires)).toEqual([cle, 'GGGGGGGG'])
        expect(encoder(d.ecartes[0]!)).toBe(code)
      }
    }
  })

  it('le lot d’idées gardé reprend la signature d’aujourd’hui, ses rails dans le même ordre', () => {
    const code = CIRCUITS[0]!
    const ancienne = anciennes(code)[2]!
    const p = { circuit: { ...circuit(code), id: ancienne }, etiquette: 'Le stade', famille: 'stade', rails: code.length, pieces: code.length, emprise: { minX: 0, minY: 0, maxX: 1, maxY: 1, largeur: 1, profondeur: 1 }, avecPont: false, difficulte: 1 as const, restantes: {} }
    const lu = relire(compacter([p]))![0]!
    expect(lu.circuit.id).toBe(signature(circuit(code)))
    expect(encoder(lu.circuit)).toBe(code)
  })
})
