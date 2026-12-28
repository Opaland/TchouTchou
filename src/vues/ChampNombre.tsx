import { useState } from 'react'
import { lireNombre } from './nombre'

/**
 * Le nombre d'une pièce. Le champ garde ce qui est tapé (« 0 », « 012 », un
 * champ vide en cours de frappe) ; c'est la valeur retenue qui est bornée, par
 * celui qui la reçoit. En quittant le champ, il montre de nouveau cette valeur.
 * À l'entrée, le nombre est sélectionné : taper le remplace au lieu de s'y ajouter.
 * Ce qui est tapé reste tel quel le temps de la saisie (retirer la virgule ferait de « 2,5 » un 25) ;
 * ce qui ne se lit pas ne change rien.
 */
export function ChampNombre({ valeur, nom, regler }: { valeur: number; nom: string; regler: (n: number) => void }) {
  const [texte, setTexte] = useState<string | null>(null)
  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      aria-label={nom}
      value={texte ?? String(valeur)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const saisie = e.target.value.slice(0, 12)
        setTexte(saisie)
        const n = lireNombre(saisie)
        if (n !== null) regler(n)
      }}
      onBlur={() => setTexte(null)}
    />
  )
}
