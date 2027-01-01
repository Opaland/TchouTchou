// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const NOM = 'tchoutchou-v1'
const texte = (state: object) => JSON.stringify({ state, version: 0 })
const maison = { idCaisse: 1, nomCaisse: 'Maison', autresCaisses: [] }
const garde = () => JSON.parse(localStorage.getItem(NOM)!).state

/** Un onglet : sa propre mémoire de module, le même appareil. */
async function onglet() {
  vi.resetModules()
  const o = await import('../../src/etat/stockage')
  void o.stockage.getItem(NOM)
  return o
}
const lu = (o: Awaited<ReturnType<typeof onglet>>) => (o.ecritAilleurs(NOM) as { nomCaisse: string } | null)?.nomCaisse

beforeEach(() => localStorage.clear())

describe('deux onglets à moins d’une demi-seconde (issue 984)', () => {
  it('celui qui a lu notre nom puis en donne un autre est suivi, sans qu’on réécrive le nôtre', async () => {
    localStorage.setItem(NOM, texte(maison))
    const a = await onglet()
    void a.stockage.setItem(NOM, texte({ ...maison, nomCaisse: 'Salon' }))
    const b = await onglet()
    void b.stockage.setItem(NOM, texte({ ...maison, nomCaisse: 'Grenier' }))
    expect(lu(a)).toBe('Grenier')
    expect(garde().nomCaisse).toBe('Grenier')
  })

  it('écrits sans s’être vus, ils finissent d’accord au lieu de se réécrire sans fin', async () => {
    localStorage.setItem(NOM, texte(maison))
    const a = await onglet()
    const b = await onglet()
    const avant = localStorage.getItem(NOM)!
    void a.stockage.setItem(NOM, texte({ ...maison, nomCaisse: 'Salon' }))
    // Le navigateur tarde à montrer à B ce que A vient d'écrire.
    localStorage.setItem(NOM, avant)
    void b.stockage.setItem(NOM, texte({ ...maison, nomCaisse: 'Grenier' }))
    expect(lu(a)).toBe('Salon')
    expect(lu(b)).toBe('Salon')
    expect(garde().nomCaisse).toBe('Salon')
    expect(lu(a)).toBeUndefined()
  })

  it('une écriture qui ne change rien laisse le texte tel quel : ni réécriture ni réveil de l’autre onglet', async () => {
    localStorage.setItem(NOM, texte(maison))
    const a = await onglet()
    void a.stockage.setItem(NOM, texte({ ...maison, nomCaisse: 'Salon' }))
    const avant = localStorage.getItem(NOM)
    void a.stockage.setItem(NOM, texte({ ...maison, nomCaisse: 'Salon' }))
    expect(localStorage.getItem(NOM)).toBe(avant)
  })
})
