import { useEffect, useRef, useState } from 'react'
import type { Catalogue } from '../domaine/circuit'
import type { Cotes, Inventaire } from '../domaine/pieces'
import type { OptionsSolveur, Proposition } from '../domaine/solveur'
import { circuitDuJour, surprendre } from '../domaine/surprise'
import { useMagasin } from '../etat/magasin'
import type { Demande, Reponse } from '../solveur.worker'
import { sansRepetition } from './appui'
import { Icone } from './Icone'

/** Le dernier circuit ouvert d'ici : au retour de sa fiche, la page et le focus reviennent sur son bouton (voir `place.ts`). */
let dernier: string | undefined

/**
 * « Surprends-moi » et « Le circuit du jour » : deux gros boutons qui ouvrent un circuit sans passer par la liste, pour
 * qui ne lit pas encore. Placés sous le premier circuit : rien de plus en haut de l'écran, sur un téléphone.
 */
export function Surprise({ caisse, cotes, cat, essai, recherche }: { caisse: Inventaire; cotes: Cotes; cat: Catalogue; essai: boolean; recherche: (graine: number) => OptionsSolveur }) {
  const { ouvrir, noterMontre } = useMagasin()
  const [etat, setEtat] = useState<'repos' | 'cherche' | 'rien'>('repos')
  const bloc = useRef<HTMLDivElement>(null)
  const ouvrier = useRef<Worker | null>(null)
  useEffect(() => () => ouvrier.current?.terminate(), [])

  const demander = (quoi: { surprise: true } | { jour: number }) => {
    if (etat === 'cherche') return
    setEtat('cherche')
    const options = recherche((Date.now() % 1e9) + 1)
    const finir = (p: Proposition | null) => {
      ouvrier.current?.terminate()
      ouvrier.current = null
      if (!p) {
        setEtat('rien')
        return
      }
      dernier = p.circuit.id
      if (bloc.current) bloc.current.dataset.carte = dernier
      noterMontre(p, essai)
      // En relief, train en marche, comme le premier circuit de la page.
      ouvrir(p.circuit, 'ensemble')
    }
    const secours = () => finir('jour' in quoi ? circuitDuJour(caisse, cat, options, quoi.jour) : surprendre(caisse, cat, options))
    try {
      const w = new Worker(new URL('../solveur.worker.ts', import.meta.url), { type: 'module' })
      ouvrier.current = w
      w.onmessage = (e: MessageEvent<Reponse>) => finir(e.data.resultat as Proposition | null)
      w.onerror = secours
      w.postMessage({ numero: 0, inventaire: caisse, cotes, options, ...quoi } satisfies Demande)
    } catch {
      secours()
    }
  }

  // Éteints par `aria-disabled` pendant la recherche : un bouton `disabled` perd le focus du clavier.
  const commun = { type: 'button' as const, 'aria-disabled': etat === 'cherche' || undefined, onKeyDown: sansRepetition }
  return (
    <div className="surprise" ref={bloc} data-carte={dernier}>
      <button {...commun} className="bouton principal" onClick={() => demander({ surprise: true })}>
        <Icone nom="baguette" />
        Surprends-moi
      </button>
      <button {...commun} className="bouton" onClick={() => demander({ jour: Date.now() })}>
        <Icone nom="jour" />
        Le circuit du jour
      </button>
      <p role="status">{etat === 'cherche' ? 'Je cherche…' : etat === 'rien' ? 'Je n’ai pas trouvé de circuit.' : ''}</p>
    </div>
  )
}
