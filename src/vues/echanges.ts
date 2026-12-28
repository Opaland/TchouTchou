import { useMemo } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { ecartees, echangeSansElle, type Echange } from '../domaine/echange'
import type { Inventaire } from '../domaine/pieces'

/**
 * Pour chaque sorte de rail à sortir, l'échange possible sur le premier rail de cette sorte qui n'est
 * pas encore posé (`etape`), avec son partenaire s'il ne s'enlève qu'à deux. `absentes` : les rangs des rails cherchés sans succès, en texte, pour
 * qu'une liste relue à chaque rendu ne relance pas la recherche.
 */
export function useEchanges(original: Circuit, suivi: Circuit, cat: Catalogue, largeur: number, inv: Inventaire, sortes: Inventaire, etape: number, absentes: string): Map<string, Echange> {
  return useMemo(() => {
    const introuvables = new Set([...ecartees(original, suivi), ...absentes.split(',').map((i) => (i ? (suivi.elements[Number(i)]?.piece ?? '') : ''))])
    const trouves = new Map<string, Echange>()
    for (const id of Object.keys(sortes)) {
      const rangs = suivi.elements.flatMap((e, i) => (i >= etape && e.piece === id ? [i] : []))
      // Quelques rails suffisent : s'ils ne s'échangent pas, les suivants non plus, le plus souvent.
      for (const rang of rangs.slice(0, 6)) {
        const trouve = echangeSansElle(suivi, cat, rang, inv, introuvables, etape, largeur)
        if (!trouve) continue
        trouves.set(id, trouve)
        break
      }
    }
    return trouves
  }, [original, suivi, cat, largeur, inv, sortes, etape, absentes])
}
