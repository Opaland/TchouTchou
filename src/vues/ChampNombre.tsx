import { useRef, useState } from 'react'
import { lireNombre } from './nombre'
import '../styles/champ-nombre.css'

/**
 * Le nombre d'une pièce. Le champ garde ce qui est tapé (« 0 », « 012 », un
 * champ vide en cours de frappe) ; c'est la valeur retenue qui est bornée, par
 * celui qui la reçoit. En quittant le champ, il montre de nouveau cette valeur.
 * À l'entrée, le nombre est sélectionné : taper le remplace au lieu de s'y ajouter.
 * Les chiffres et la virgule restent tels qu'on les tape (retirer la virgule ferait de « 2,5 » un 25) ; les lettres,
 * elles, ne s'affichent pas : une lettre de trop ne change rien, et ce qui suit la première est coupé.
 * Un texte collé ne compte que s'il contient un seul nombre (« Rails : 12 ») ; sinon rien ne change.
 * Ce qui ne se lit pas ne change rien : la valeur d'avant la saisie revient, même si le « 0 » de « 0,5 »
 * l'avait retirée en route.
 * Les flèches haut et bas ajoutent et retirent un. Plus grand que `max`, le nombre tapé reste écrit, et le champ dit
 * combien il en retient.
 */
export function ChampNombre({ valeur, nom, max, regler }: { valeur: number; nom: string; max: number; regler: (n: number) => void }) {
  const [texte, setTexte] = useState<string | null>(null)
  const avant = useRef(valeur)
  const trop = texte !== null && (lireNombre(texte) ?? 0) > max
  return (
    <span className="champ-nombre">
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
      onPaste={(e) => {
        const colle = e.clipboardData.getData('text')
        if (!/\p{L}/u.test(colle)) return
        e.preventDefault()
        const nombres = colle.match(/[-−]?\p{Nd}+(?:[.,]\p{Nd}+)?/gu) ?? []
        const lu = nombres.length === 1 ? lireNombre(nombres[0]!) : null
        if (lu === null) return
        setTexte(String(lu))
        regler(lu)
      }}
      onChange={(e) => {
        const saisie = e.target.value.slice(0, 12)
        // Une lettre tapée au milieu ne coupe pas le nombre ; collée avec un texte, on garde ce qui la précède.
        if (saisie.replace(/\p{L}/gu, '') === (texte ?? String(valeur))) return
        setTexte(saisie.replace(/\p{L}.*$/su, ''))
        regler(lireNombre(saisie) ?? avant.current)
      }}
      onKeyDown={(e) => {
        const pas = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0
        if (pas === 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
        e.preventDefault()
        const n = Math.max(0, Math.min(max, valeur + pas))
        setTexte(null)
        avant.current = n
        if (n !== valeur) regler(n)
      }}
      onBlur={() => setTexte(null)}
    />
    <span className="au-plus" role="status">
      {trop ? `${max}\u00a0au plus` : ''}
    </span>
    </span>
  )
}
