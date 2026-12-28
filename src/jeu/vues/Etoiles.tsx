/** Trois étoiles, pleines ou vides : la forme compte, pas la couleur seule. */
export function Etoiles({ n, label }: { n: number; label: string }) {
  return (
    <b className="jeu-etoiles" role="img" aria-label={`${label} : ${n} étoiles sur 3`}>
      {'★'.repeat(n)}<span>{'☆'.repeat(3 - n)}</span>
    </b>
  )
}
