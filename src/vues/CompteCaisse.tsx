import { useState } from 'react'
import type { Catalogue } from '../domaine/circuit'
import { compteCaisse, estDecor, type LigneCompte } from '../domaine/compte-caisse'
import type { Inventaire } from '../domaine/pieces'
import { compteImprime, garderCompteImprime } from '../etat/preferences'
import { Picto } from './Picto'
import { typo } from './typo'

/**
 * Rail par rail : ce que la caisse contient, ce que ce circuit prend et ce qui reste. Sur la feuille
 * imprimée, il n'y va que si on le coche : au frigo, seul compte ce qu'il faut sortir. Le choix vaut pour les fiches suivantes.
 */
export function CompteCaisse({ inventaire, besoin, cat }: { inventaire: Inventaire; besoin: Inventaire; cat: Catalogue }) {
  const [imprime, setImprime] = useState(compteImprime)
  const lignes = compteCaisse(inventaire, besoin)
  const decor = lignes.filter((l) => estDecor(l.id))
  return (
    <div className={imprime ? 'compte' : 'compte pas-imprime'}>
      <h2>Ce qui reste dans la caisse</h2>
      {/* Les rôles sont écrits : sur un écran étroit, les lignes s'empilent et la feuille de style défait le tableau. */}
      <table role="table">
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">Rail</th>
            <th scope="col" role="columnheader">{typo('J’ai')}</th>
            <th scope="col" role="columnheader">Il prend</th>
            <th scope="col" role="columnheader">Il reste</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          <Lignes lignes={lignes.filter((l) => !estDecor(l.id))} cat={cat} />
        </tbody>
        {decor.length > 0 && (
          <tbody role="rowgroup">
            <tr role="row">
              <th scope="rowgroup" colSpan={4} role="rowheader">Décor</th>
            </tr>
            <Lignes lignes={decor} cat={cat} />
          </tbody>
        )}
      </table>
      <label className="imprimer-compte">
        <input
          type="checkbox"
          checked={imprime}
          onChange={(e) => {
            setImprime(e.target.checked)
            garderCompteImprime(e.target.checked)
          }}
        />
        Imprimer aussi ce tableau
      </label>
    </div>
  )
}

function Lignes({ lignes, cat }: { lignes: LigneCompte[]; cat: Catalogue }) {
  return lignes.map(({ id, ai, prend, reste }) => (
    <tr key={id} role="row">
      <th scope="row" role="rowheader">
        <span>
          <Picto id={id} />
          {cat.get(id)?.nom ?? id}
        </span>
      </th>
      <td role="cell" data-colonne={typo('J’ai')}>{ai}</td>
      <td role="cell" data-colonne="Il prend">{prend}</td>
      <td role="cell" data-colonne="Il reste" className={reste < 0 ? 'manque' : undefined}>{reste < 0 ? `manque ${-reste}` : reste}</td>
    </tr>
  ))
}
