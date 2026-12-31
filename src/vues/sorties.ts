import { useMemo } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { decorsASortir } from '../domaine/compte-caisse'
import { situer } from '../domaine/decor-pose'
import { tunnelsVoulus } from '../domaine/demande'
import type { Inventaire } from '../domaine/pieces'
import { aSortir } from '../domaine/validation'
import { circuitARanger, commencerRangement, rangementDe } from '../domaine/rangement'
import { useMagasin } from '../etat/magasin'
import { useCaisseDesAppuis } from './caisse'
import { useDecors } from './Decorer'

/** Tout ce que ce circuit a fait sortir de la caisse, comme « Les pièces à sortir » de sa fiche : `suivi` est celui qu'on a monté. */
function useSorties(circuit: Circuit, suivi: Circuit, cat: Catalogue): Inventaire {
  const { inventaire, cotes, voulu } = useMagasin()
  const caisse = useCaisseDesAppuis(cat)
  const decors = useDecors(circuit)
  return useMemo(() => {
    const dessines = situer(decors, suivi, cat, cotes.largeur, circuit)
    const tunnels = dessines.filter((d) => d.genre === 'tunnel').length
    return { ...aSortir(suivi, cat, caisse, tunnelsVoulus(inventaire, voulu), tunnels), ...decorsASortir(dessines, inventaire) }
  }, [decors, suivi, cat, cotes.largeur, circuit, caisse, inventaire, voulu])
}

/**
 * Ce qui est sur le tapis une fois le circuit monté : le circuit avec ses rails échangés, et ce qui est sorti de la
 * caisse. Le guide l'a noté pour le rangement ; sinon c'est `suivi`, celui de la fiche.
 */
export function useTapis(circuit: Circuit, suivi: Circuit, cat: Catalogue) {
  const garde = useMagasin((s) => rangementDe(s.rangement, circuit))
  const rangement = useMemo(() => garde ?? commencerRangement(circuit, suivi.elements), [garde, circuit, suivi])
  const monte = useMemo(() => circuitARanger(rangement, circuit), [rangement, circuit])
  return { rangement, monte, sorties: useSorties(circuit, monte, cat) }
}
