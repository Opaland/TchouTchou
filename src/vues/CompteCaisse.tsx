import { useState } from 'react'
import type { Catalogue } from '../domaine/circuit'
import { compteCaisse } from '../domaine/compte-caisse'
import type { Inventaire } from '../domaine/pieces'
import { Picto } from './Picto'
import { typo } from './typo'

/**
 * Rail par rail : ce que la caisse contient, ce que ce circuit prend et ce qui reste. Sur la feuille
 * imprimée, il n'y va que si on le coche : au frigo, seul compte ce qu'il faut sortir.
 */
export function CompteCaisse({ inventaire, besoin, cat }: { inventaire: Inventaire; besoin: Inventaire; cat: Catalogue }) {
  const [imprime, setImprime] = useState(false)
  return (
    <div className={imprime ? 'compte' : 'compte pas-imprime'}>
      <h2>Ce qui reste dans la caisse</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Rail</th>
            <th scope="col">{typo('J’ai')}</th>
            <th scope="col">Il prend</th>
            <th scope="col">Il reste</th>
          </tr>
        </thead>
        <tbody>
          {compteCaisse(inventaire, besoin).map(({ id, ai, prend, reste }) => (
            <tr key={id}>
              <th scope="row">
                <span>
                  <Picto id={id} />
                  {cat.get(id)?.nom ?? id}
                </span>
              </th>
              <td>{ai}</td>
              <td>{prend}</td>
              <td className={reste < 0 ? 'manque' : undefined}>{reste < 0 ? `manque ${-reste}` : reste}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <label className="imprimer-compte">
        <input type="checkbox" checked={imprime} onChange={(e) => setImprime(e.target.checked)} />
        Imprimer aussi ce tableau
      </label>
    </div>
  )
}
