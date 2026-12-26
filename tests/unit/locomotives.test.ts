import { describe, expect, it } from 'vitest'
import { LOCOMOTIVES } from '../../src/domaine/locomotives'
import { NIVEAUX } from '../../src/domaine/relief'

const canaux = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const ecart = (a: string, b: string) => Math.max(...canaux(a).map((v, k) => Math.abs(v - canaux(b)[k]!)))

describe('teintes des locomotives', () => {
  // La légende des hauteurs : bois au sol, orange en pente, rouge tout en haut, bleu des piliers.
  const legende = { ...Object.fromEntries(Object.entries(NIVEAUX).map(([k, v]) => [k, v.couleur])), pilier: '#2a5fb0' }

  it('aucune locomotive, aucun wagon ne reprend une couleur de la légende des hauteurs', () => {
    for (const l of LOCOMOTIVES) {
      for (const [partie, teinte] of [['caisse', l.caisse], ['toit', l.toit], ['wagon 1', l.wagons[0]], ['wagon 2', l.wagons[1]]] as const) {
        for (const [niveau, couleur] of Object.entries(legende)) {
          expect(ecart(teinte, couleur), `${l.nom}, ${partie} ${teinte} contre « ${niveau} » ${couleur}`).toBeGreaterThanOrEqual(64)
        }
      }
    }
  })

  it('les quatre locomotives se distinguent par leur caisse', () => {
    LOCOMOTIVES.forEach((a, i) => LOCOMOTIVES.slice(i + 1).forEach((b) => expect(ecart(a.caisse, b.caisse), `${a.nom} / ${b.nom}`).toBeGreaterThanOrEqual(64)))
  })
})
