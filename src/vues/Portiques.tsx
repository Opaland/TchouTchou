import '../styles/portiques.css'
import { useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { planNumerote, surFeuille } from '../domaine/numeros'
import { patronArche, type Portique } from '../domaine/portiques'
import { useRetour } from '../etat/retour'
import { direSurCircuit } from '../etat/titre'
import { useCaisseDesAppuis } from './caisse'
import { composer } from './composition'
import { Icone } from './Icone'
import { Dessin } from './PlanImprime'
import { useSens } from './pose'
import { typo } from './typo'

interface Props {
  circuit: Circuit
  origine: Circuit
  cat: Catalogue
  largeur: number
  hauteurPont: number
  places: Portique[]
  fermer: () => void
}

/** Le plan du circuit, avec un rond numéroté là où se pose chaque portique. */
function Ou({ circuit, origine, cat, largeur, places }: Omit<Props, 'hauteurPont' | 'fermer'>) {
  const caisse = useCaisseDesAppuis(cat)
  const sens = useSens(circuit, cat, largeur, false, origine)
  const plan = useMemo(() => planNumerote(circuit, cat, caisse, largeur, composer({ circuit, cat, largeur, caisse, origine }), sens, { largeur: 180, hauteur: 190 }, false), [circuit, origine, cat, largeur, caisse, sens])
  const { minX, minY, maxX, maxY } = plan.boite
  const r = Math.max(maxX - minX, maxY - minY) / 18
  return (
    <Dessin plan={{ ...plan, boite: { minX: minX - r, minY: minY - r, maxX: maxX + r, maxY: maxY + r } }} titre={`Où poser les portiques du circuit ${circuit.nom}`} barree={false}>
      {places.map((p) => {
        const { x, y } = surFeuille(p.x, p.y, sens)
        return (
          <g key={p.n} data-portique={p.n} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
            <circle r={r} fill={p.n === 1 ? '#000000' : '#ffffff'} stroke="#000000" strokeWidth={r / 7} />
            <text textAnchor="middle" y={r * 0.45} fontSize={r * 1.3} fontWeight={700} fill={p.n === 1 ? '#ffffff' : '#000000'}>
              {p.n}
            </text>
          </g>
        )
      })}
    </Dessin>
  )
}

/** Une arche à découper et à plier, en millimètres : le numéro sur le dessus et sur les deux montants, à l'endroit une fois dressée. */
function Arche({ n, largeur, hauteurPont }: { n: number; largeur: number; hauteurPont: number }) {
  const { bande, longueur, plis, pied, hauteur, ouverture } = patronArche(largeur, hauteurPont)!
  const milieu = bande / 2
  const chiffre = (y: number, tourne = 0) => (
    <text transform={`translate(${milieu} ${y}) rotate(${tourne})`} textAnchor="middle" dominantBaseline="central" fontSize={22} fontWeight={700}>
      {n}
    </text>
  )
  return (
    <svg data-arche={n} viewBox={`0 0 ${bande} ${longueur}`} style={{ width: `${bande}mm`, height: `${longueur}mm` }}>
      <rect x={0.2} y={0.2} width={bande - 0.4} height={longueur - 0.4} fill="none" stroke="#000000" strokeWidth={0.4} />
      {plis.map((y) => (
        <path key={y} d={`M0 ${y}H${bande}`} stroke="#000000" strokeWidth={0.4} strokeDasharray="2 2" />
      ))}
      {/* Le pied est en bas d'une arche dressée : le premier montant se lit tête en bas sur la bande. */}
      {chiffre(pied + hauteur / 2, 180)}
      {chiffre(pied + hauteur + ouverture / 2, 90)}
      {chiffre(longueur - pied - hauteur / 2)}
      {[pied / 2, longueur - pied / 2].map((y) => (
        <text key={y} x={milieu} y={y} textAnchor="middle" dominantBaseline="central" fontSize={5}>
          pied
        </text>
      ))}
    </svg>
  )
}

/** « Les portiques » (issue 53) : le jeu se passe sur le tapis, l'écran ne sert qu'à imprimer. */
export function Portiques(props: Props) {
  const { circuit, largeur, hauteurPont, places, fermer } = props
  useRetour(true, fermer)
  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
    // Tant que cet écran est ouvert, imprimer (bouton ou clavier) ne sort que ses feuilles.
    document.documentElement.dataset.imprime = 'portiques'
    return () => void delete document.documentElement.dataset.imprime
  }, [])
  useEffect(() => direSurCircuit('Portiques'), [])
  const mode = typo('Imprimez à 100 %, de préférence sur du papier épais. Découpez les quatre bandes, pliez sur les pointillés, les pieds vers l’extérieur, posez chaque arche à sa place et scotchez ses pieds.')
  const jouer = typo('Avec l’enfant : on monte le circuit, on pose les portiques, puis on pousse le train du 1 au 4.')
  return (
    <section className="page portiques">
      <button type="button" className="retour" onClick={fermer}>
        <Icone nom="retour" />
        Retour au circuit
      </button>
      <h1 ref={titre} tabIndex={-1}>
        Les portiques
      </h1>
      <p className="chapo">{jouer}</p>
      <div className="portiques-plan">
        <Ou {...props} />
      </div>
      <div className="actions">
        <button type="button" className="bouton principal" onClick={() => window.print()}>
          Imprimer les portiques
        </button>
      </div>
      <p className="note">{mode}</p>
      {createPortal(
        <div className="portiques-feuilles">
          <div className="feuille-portiques">
            <h2>{typo(`TchouTchou · ${circuit.nom} : où poser les portiques`)}</h2>
            <p>{jouer}</p>
            <Ou {...props} />
            <p>{mode}</p>
          </div>
          <div className="feuille-portiques arches">
            {places.map((p) => (
              <Arche key={p.n} n={p.n} largeur={largeur} hauteurPont={hauteurPont} />
            ))}
          </div>
        </div>,
        document.body,
      )}
    </section>
  )
}
