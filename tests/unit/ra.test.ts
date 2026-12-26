import { describe, expect, it } from 'vitest'
import { PLANS_RA, consigneRA } from '../../src/domaine/ra'

describe('voir le circuit dans la pièce', () => {
  it('ce qui est posé aux pieds de l’enfant reste dans l’image : rien n’est coupé à moins de 20 cm ni avant 20 m', () => {
    // En réalité augmentée l'unité est le mètre. La vue ordinaire compte en millimètres :
    // son plan proche de 5 (mm) deviendrait 5 mètres, et le viseur comme le circuit disparaîtraient.
    expect(PLANS_RA.pres).toBeGreaterThan(0)
    expect(PLANS_RA.pres).toBeLessThanOrEqual(0.2)
    expect(PLANS_RA.loin).toBeGreaterThanOrEqual(20)
  })

  it('la consigne suit ce qui se passe : chercher le sol, poser, déplacer', () => {
    expect(consigneRA('cherche')).toContain('Bougez doucement')
    expect(consigneRA('sol')).toContain('touchez l’écran pour poser')
    expect(consigneRA('pose')).toContain('déplacer')
    expect(new Set([consigneRA('cherche'), consigneRA('sol'), consigneRA('pose')]).size).toBe(3)
  })
})
