import { useEffect, useMemo, useRef } from 'react'
import type { Catalogue, Element } from '../domaine/circuit'
import { direHuitiemes, ecrireHuitiemes, fermeture, HUITIEME, longueursDuTour, tourDe } from '../domaine/tour'
import { TOLERANCE_DEFAUT } from '../domaine/validation'
import { cmJuste } from './cmJuste'
import { direTour, REGLES } from './direTour'
import { Icone } from './Icone'
import { typo } from './typo'
import '../styles/cadran.css'

/** Un point du cadran, à `h` huitièmes de tour à gauche du haut. */
const bord = (h: number, r: number) => {
  const a = (h * HUITIEME * Math.PI) / 180
  return `${(-r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`
}

/** Le cadran : le haut est le sens du départ, l'aiguille celui du train, et la part jaune ce qu'il a tourné. */
export function Cadran({ net }: { net: number }) {
  const plein = Math.abs(net) >= 8
  return (
    <svg className="cadran" viewBox="-50 -50 100 100" aria-hidden="true">
      <circle r={45} fill={plein ? '#f2b632' : '#fff'} />
      {!plein && net !== 0 && <path data-part d={`M0 0L0 -45A45 45 0 ${Math.abs(net) > 4 ? 1 : 0} ${net > 0 ? 0 : 1} ${bord(net, 45)}Z`} fill="#f2b632" />}
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d={`M${bord(i, 45)}L${bord(i, i === 0 ? 27 : 35)}`} stroke="#17251f" strokeWidth={i === 0 ? 7 : 4} />
      ))}
      <circle r={45} fill="none" stroke="#17251f" strokeWidth={5} />
      <g data-aiguille transform={`rotate(${-net * HUITIEME})`}>
        <path d="M-12 11L0 -34L12 11L0 4Z" fill="#d63a2f" stroke="#17251f" strokeWidth={4} strokeLinejoin="round" />
      </g>
    </svg>
  )
}

/** Les phrases de « Pourquoi ça ferme ? », les mêmes dans l'atelier et sur la fiche. */
function Explication({ elements, cat }: { elements: Element[]; cat: Catalogue }) {
  const f = useMemo(() => fermeture(elements, cat), [elements, cat])
  const l = longueursDuTour(cat)
  const angle = cat.get('courbe-grande')?.angle ?? HUITIEME
  return (
    <>
      <div className="cadran-carte">
        <Cadran net={f.net} />
        <div>
          {direTour(f).map((d) => (
            <p key={d}>{typo(d)}</p>
          ))}
        </div>
      </div>
      <ul className="cadran-regles">
        <li>
          {Math.abs(angle - HUITIEME) < 0.05
            ? 'Une grande courbe, c’est un huitième de tour. Deux font un quart, huit font un rond.'
            : `Une grande courbe tourne de ${angle.toFixed(1).replace(/\.0$/, '').replace('.', ',')} degrés. Un rond en fait 360.`}
        </li>
        {REGLES.map((r) => (
          <li key={r}>{typo(r)}</li>
        ))}
      </ul>
      <details className="autres">
        <summary>{typo('Pour les grands : les longueurs')}</summary>
        <p>{typo(`Une grande courbe fait ${cmJuste(l.courbe)} de voie, une droite longue ${cmJuste(l.droite)}. Posée en diagonale, cette droite n’avance que de ${cmJuste(l.diagonale)} dans chaque sens.`)}</p>
        <p>{typo(`Ces longueurs tombent rarement juste ensemble. Le jeu entre les rails rattrape le reste, jusqu’à ${TOLERANCE_DEFAUT.distance} mm en tout.`)}</p>
        {f.ferme && f.ecart >= 0.5 && <p>{typo(`${f.diagonale ? 'Ce circuit a des diagonales : il' : 'Ici, il'} reste ${Math.round(f.ecart)} mm entre les deux bouts, que le jeu rattrape.`)}</p>}
      </details>
    </>
  )
}

const TITRE = typo('Pourquoi ça ferme ?')

/**
 * Le petit cadran de l'atelier, à jour à chaque pièce ; le toucher ouvre l'explication. `court` : la place manque pour
 * écrire la question ; `muet` : pour écrire quoi que ce soit. Un compte qui n'est pas entier ne s'écrit jamais en
 * huitièmes : l'aiguille le montre, et seul le lecteur d'écran le dit, en mots.
 */
export function BoutonCadran({ elements, cat, court, muet, ouvrir }: { elements: Element[]; cat: Catalogue; court: boolean; muet: boolean; ouvrir: () => void }) {
  const { net } = useMemo(() => tourDe(elements, cat), [elements, cat])
  const entier = Number.isInteger(net)
  const dit = entier ? `${ecrireHuitiemes(net)} de tour` : direHuitiemes(net).replace(/^./, (l) => l.toUpperCase())
  const ecrit = entier && !muet
  return (
    <button type="button" className="bouton bouton-cadran" data-aide="tour" aria-label={court || !ecrit ? `${dit}. ${TITRE}` : undefined} onClick={ouvrir}>
      <Cadran net={net} />
      {(ecrit || !court) && (
        <span>
          {ecrit && dit}
          {!court && <span className="cadran-titre"> {TITRE}</span>}
        </span>
      )}
    </button>
  )
}

/** Dans l'atelier : l'explication prend la place de la palette. */
export function PourquoiCaFerme({ elements, cat, fermer }: { elements: Element[]; cat: Catalogue; fermer: () => void }) {
  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => titre.current?.focus({ preventScroll: true }), [])
  return (
    <section className="pourquoi" aria-labelledby="pourquoi-titre">
      <h2 id="pourquoi-titre" ref={titre} tabIndex={-1}>
        {TITRE}
      </h2>
      <Explication elements={elements} cat={cat} />
      <button type="button" className="bouton pourquoi-fermer" onClick={fermer}>
        <Icone nom="retour" />
        Revenir au circuit
      </button>
    </section>
  )
}

/** Sur la fiche : la même explication, repliée. Rien pour un circuit qui ne se referme pas : la fiche le dit déjà. */
export function CadranDeLaFiche({ elements, cat }: { elements: Element[]; cat: Catalogue }) {
  const f = useMemo(() => fermeture(elements, cat), [elements, cat])
  if (!f.ferme) return null
  return (
    <details className="pourquoi pourquoi-fiche autres">
      <summary>
        <Cadran net={f.net} />
        {TITRE}
      </summary>
      <Explication elements={elements} cat={cat} />
    </details>
  )
}
