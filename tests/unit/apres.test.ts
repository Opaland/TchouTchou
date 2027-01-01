import { describe, expect, it } from 'vitest'
import { ACTIVITE_MAX, activiteDite, useApres } from '../../src/etat/apres'

describe('l’activité d’après (issue 38)', () => {
  it('se dit sans blancs autour, coupée à sa longueur, et rien quand rien n’est écrit', () => {
    expect(activiteDite('  le   bain ')).toBe('le bain')
    expect(activiteDite('   ')).toBe('')
    expect(activiteDite('a'.repeat(100))).toHaveLength(ACTIVITE_MAX)
  })
  it('ne se garde nulle part : aucune donnée nouvelle sur l’appareil', () => {
    useApres.getState().choisir('le bain')
    expect(useApres.getState().activite).toBe('le bain')
    expect(Object.keys(globalThis.localStorage ?? {})).not.toContain('tchoutchou-apres-v1')
  })
})
