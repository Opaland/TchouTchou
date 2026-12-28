import { useRef, useState } from 'react'
import { lireNombre } from './nombre'

/**
 * Le nombre d'une pièce. Le champ garde ce qui est tapé (« 0 », « 012 », un
 * champ vide en cours de frappe) ; c'est la valeur retenue qui est bornée, par
 * celui qui la reçoit. En quittant le champ, il montre de nouveau cette valeur.
 * À l'entrée, le nombre est sélectionné : taper le remplace au lieu de s'y ajouter.
 * Ce qui est tapé reste tel quel le temps de la saisie (retirer la virgule ferait de « 2,5 » un 25) ;
 * ce qui ne se lit pas ne change rien : la valeur d'avant la saisie revient, même si le « 0 » de « 0,5 »
 * l'avait retirée en route.
 */
export function ChampNombre({ valeur, nom, regler }: { valeur: number; nom: string; regler: (n: number) => void }) {
  const [texte, setTexte] = useState<string | null>(null)
  const avant = useRef(valeur)
  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      aria-label={nom}
      value={texte ?? String(valeur)}
      onFocus={(e) => {
        avant.current = valeur
        e.target.select()
      }}
      onChange={(e) => {
        const saisie = e.target.value.slice(0, 12)
        setTexte(saisie)
        regler(lireNombre(saisie) ?? avant.current)
      }}
      onBlur={() => setTexte(null)}
    />
  )
}
