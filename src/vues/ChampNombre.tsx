import { useState } from 'react'

/**
 * Le nombre d'une pièce. Le champ garde ce qui est tapé (« 0 », « 012 », un
 * champ vide en cours de frappe) ; c'est la valeur retenue qui est bornée, par
 * celui qui la reçoit. En quittant le champ, il montre de nouveau cette valeur.
 * À l'entrée, le nombre est sélectionné : taper le remplace au lieu de s'y ajouter.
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
        const chiffres = e.target.value.replace(/\D/g, '').slice(0, 6)
        setTexte(chiffres)
        regler(Number(chiffres))
      }}
      onBlur={() => setTexte(null)}
    />
  )
}
