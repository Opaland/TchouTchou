import '../styles/silhouette.css'
import { useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { chemin } from '../domaine/contours'
import { feuillesDe, silhouette, type Silhouette as Bois } from '../domaine/silhouette'
import { typo } from './typo'

/** La place du dessin sur une feuille, A4 ou américaine. En millimètres. */
const L = 180
const H = 240
/** L'épaisseur du contour sur le papier. En millimètres. */
const TRAIT = 1.5

/**
 * Le bois peint deux fois : un large trait noir, puis le blanc par-dessus. Il ne reste que le tour, sans un joint ;
 * le blanc déborde un peu, pour refermer le creux autour d'un bouton.
 */
function Contour({ bois, trait }: { bois: Bois; trait: number }) {
  const d = bois.formes.map(chemin).join('')
  return (
    <g strokeLinejoin="round">
      <path d={d} fill="#000000" stroke="#000000" strokeWidth={trait * 4} />
      {/* Forme par forme : deux formes d'un même tracé qui se croisent y feraient un trou. */}
      {bois.formes.map((f, i) => (
        <path key={i} d={chemin(f)} fill="#ffffff" stroke="#ffffff" strokeWidth={trait * 2} />
      ))}
    </g>
  )
}

/** « Silhouette » (issue 63) : le contour du circuit, sans les joints ; à l'impression, à taille réelle, en feuilles à accoler. */
export function Silhouette({ circuit, cat, largeur, titre }: { circuit: Circuit; cat: Catalogue; largeur: number; titre: string }) {
  // Dans le sens qui demande le moins de feuilles.
  const { bois, feuilles } = useMemo(() => {
    const [droit, tourne] = [0, 90].map((sens) => {
      const b = silhouette(circuit, cat, largeur, sens)
      return { bois: b, feuilles: feuillesDe(b, L, H) }
    }) as [{ bois: Bois; feuilles: ReturnType<typeof feuillesDe> }, { bois: Bois; feuilles: ReturnType<typeof feuillesDe> }]
    return tourne.feuilles.length < droit.feuilles.length ? tourne : droit
  }, [circuit, cat, largeur])
  // Tant que ce dessin est choisi, imprimer (bouton ou clavier) ne sort que ses feuilles.
  useEffect(() => {
    document.documentElement.dataset.imprime = 'silhouette'
    return () => void delete document.documentElement.dataset.imprime
  }, [])
  const { minX, minY, maxX, maxY } = bois.boite
  const n = feuilles.length
  return (
    <>
      <svg data-silhouette viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} role="img" aria-label={titre}>
        <Contour bois={bois} trait={Math.max(TRAIT, Math.max(maxX - minX, maxY - minY) / 150)} />
      </svg>
      <p className="note silhouette-dit">
        {typo(`Pour l’enfant : le tour du circuit à taille réelle, sans les joints, à lui de trouver quelle pièce va où. ${n > 1 ? `${n} feuilles à découper sur leur cadre et à accoler` : '1 feuille'}. Imprimez à 100 %, sans « Ajuster à la page ».`)}
      </p>
      {createPortal(
        <div className="silhouette-feuilles">
          {feuilles.map((f, i) => (
            <div key={`${f.rang}-${f.colonne}`} className="feuille-silhouette">
              <p>
                {typo(`TchouTchou · rang ${f.rang + 1}, colonne ${f.colonne + 1} · feuille ${i + 1} sur ${n}`)}
                {i === 0 && <span>{typo(' · ce trait doit mesurer 10 cm :')}</span>}
                {i === 0 && <i aria-hidden="true" />}
              </p>
              <svg viewBox={`${f.x} ${f.y} ${L} ${H}`}>
                <Contour bois={bois} trait={TRAIT} />
                <rect x={f.x} y={f.y} width={L} height={H} fill="none" stroke="#777777" strokeWidth={0.4} />
              </svg>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </>
  )
}
