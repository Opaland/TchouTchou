import { it } from 'vitest'
import { catalogue, COTES_DEFAUT, indexer, type Cotes, type Inventaire } from '../../src/domaine/pieces'
import { proposer } from '../../src/domaine/solveur'

const ANCIENNES: Cotes = { ...COTES_DEFAUT, droiteLongue: 216, droiteCourte: 144, rayon: 182, rampe: 216 }
const CAISSES: Record<string, Inventaire> = {
  'vrai 20': { 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, tunnel: 1 },
  'vrai 45': { 'courbe-grande': 12, 'droite-longue': 4, rampe: 2, tunnel: 1 },
  'vrai 20+50 (types connus)': { 'courbe-grande': 22, 'courbe-petite': 10, 'droite-longue': 7, 'droite-courte': 5, rampe: 2, tunnel: 1 },
  'ancien 50': { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 2, pilier: 2 },
  '480': { 'courbe-grande': 160, 'courbe-petite': 100, 'droite-longue': 100, 'droite-courte': 100, rampe: 20, pilier: 20, tunnel: 4 },
}
it('mesure', () => {
  for (const [nomCotes, cotes] of [['anciennes', ANCIENNES], ['lillabo', COTES_DEFAUT]] as const) {
    const cat = indexer(catalogue(cotes))
    for (const [nom, inv] of Object.entries(CAISSES)) {
      const familles = new Map<string, number>()
      let total = 0
      const dejaVus: string[] = []
      for (let graine = 1; graine <= 8; graine++) {
        const lot = proposer(inv, cat, { graine, essais: 2500, nombre: 6, largeur: cotes.largeur, dejaVus })
        for (const p of lot) {
          if (p.dejaVue) continue
          familles.set(p.famille, (familles.get(p.famille) ?? 0) + 1)
          dejaVus.push(p.circuit.id)
          total++
        }
      }
      console.log(`${nomCotes} | ${nom} | ${total} circuits neufs en 8 lots | ${familles.size} familles : ${[...familles].map(([f, n]) => `${f}×${n}`).join(' ')}`)
    }
  }
})
