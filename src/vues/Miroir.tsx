import { useMemo, useState } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { manqueEnMiroir, pareilEnMiroir } from '../domaine/miroir'
import { encoder } from '../domaine/partage'
import type { Inventaire } from '../domaine/pieces'
import { useSansDoubleAppui } from './appui'
import { combien } from './JeVeux'
import { typo } from './typo'
import '../styles/miroir.css'

/** Deux moitiés de voie, face à face de part et d'autre du miroir. */
export function DessinMiroir() {
  return (
    <svg className="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v18" strokeDasharray="2.500 3.500" />
      <path d="M8 6v12H2.500zM16 6v12h5.500z" />
    </svg>
  )
}

/**
 * « Miroir » : le même circuit, retourné. Absent quand le miroir redonne le même (un rond, un ovale). `caisse` : ce
 * que la famille a ; `null` si on ne le sait pas, et alors on ne dit pas ce qui manquerait.
 */
export function Miroir({ circuit, cat, caisse, retourner }: { circuit: Circuit; cat: Catalogue; caisse: Inventaire | null; retourner: () => void }) {
  const [fait, setFait] = useState<string | null>(null)
  const sansDouble = useSansDoubleAppui()
  const pareil = useMemo(() => pareilEnMiroir(circuit), [circuit])
  const manque = useMemo(() => (caisse ? Object.entries(manqueEnMiroir(circuit, cat, caisse)) : []), [circuit, cat, caisse])
  if (pareil) return null
  // La phrase vaut pour le circuit qu'on vient de retourner : un autre rail échangé, et elle s'en va.
  const dit = fait !== null && fait !== encoder(circuit)
  return (
    <div className="bloc-miroir">
      <button
        type="button"
        className="bouton"
        onClick={(e) =>
          sansDouble(e, () => {
            setFait(encoder(circuit))
            retourner()
          })
        }
      >
        <DessinMiroir />
        Miroir
      </button>
      <p className="note" role="status">
        {dit
          ? typo('Retourné : ce qui tournait à gauche tourne à droite.')
          : manque.length > 0
            ? typo(`Un aiguillage ne se retourne pas : en miroir, il faut ${manque.map(([id, n]) => combien(id, n)).join(' et ')} de plus que dans la caisse.`)
            : ''}
      </p>
    </div>
  )
}
