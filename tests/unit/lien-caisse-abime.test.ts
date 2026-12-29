import { describe, expect, it } from 'vitest'
import { depuisLienCaisse, lienCaisseIllisible } from '../../src/domaine/lien-caisse'

describe('un lien de caisse abîmé', () => {
  it.each([
    ['une pièce inconnue', '#caisse=droite-240.3,licorne.2', 1],
    ['un nom coupé', '#caisse=droite-240.3,tunn', 1],
    ['un nombre manquant', '#caisse=droite-240.3,tunnel.', 1],
    ['une coupure après la virgule', '#caisse=droite-240.3,', 1],
    ['un véhicule illisible', '#caisse=droite-240.3&trains=locomo', 1],
    ['une suite coupée', '#caisse=droite-240.3&tra', 1],
  ])('compte ce qui n’a pas été lu : %s', (_, lien, illisibles) => {
    expect(depuisLienCaisse(lien)).toEqual({ inventaire: { 'droite-240': 3 }, materiel: {}, illisibles })
  })

  it('ne signale rien pour un lien entier, ni pour un nombre à zéro', () => {
    expect(depuisLienCaisse('#caisse=droite-240.3,tunnel.0&trains=')).toEqual({ inventaire: { 'droite-240': 3 }, materiel: {} })
  })

  it.each(['#caisse=', '#caisse=droite-2', '#caisse=licorne.3'])('reconnaît « %s » comme un lien de caisse illisible', (lien) => {
    expect(lienCaisseIllisible(lien)).toBe(true)
  })

  it.each(['', '#circuit=GGGG', '#caisse=droite-240.3'])('ne dit pas « illisible » de « %s »', (lien) => {
    expect(lienCaisseIllisible(lien)).toBe(false)
  })
})
