/** Les clochettes que la locomotive croise dans le jeu, où un train roule dans les deux sens. Pur, sans interface. */
import { croisees } from '../../domaine/melodie'

/** Les clochettes entre deux places de la locomotive le long du tour, dans l'ordre où elle les passe. Elle prend le plus court des deux chemins. */
export function clochettesCroisees(avant: number, apres: number, tour: number, places: readonly number[]): number[] {
  if (tour <= 0) return []
  const ecart = (((apres - avant + tour / 2) % tour) + tour) % tour - tour / 2
  return ecart >= 0 ? croisees(avant, avant + ecart, tour, places) : croisees(tour - avant, tour - avant - ecart, tour, places.map((p) => tour - p))
}
