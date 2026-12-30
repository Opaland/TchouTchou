import { useEffect, useMemo, useRef } from 'react'
import type { Catalogue, Element } from '../domaine/circuit'
import { deHuitiemes, direHuitiemes, ecrireHuitiemes, fermeture, HUITIEME, longueursDuTour, tourDe, type Fermeture } from '../domaine/tour'
import { TOLERANCE_DEFAUT } from '../domaine/validation'
import { cmJuste } from './cmJuste'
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

/** Où en est le train, en deux ou trois phrases courtes. */
function direOuOnEst(f: Fermeture): string[] {
  const cote = f.net > 0 ? 'à gauche' : 'à droite'
  const dit = [
    f.net !== 0 ? `Le train a tourné ${deHuitiemes(f.net)} ${cote}.`
    : f.gauche > 0 ? 'Le train a tourné autant à gauche qu’à droite.'
    : 'Le train n’a pas encore tourné.',
  ]
  if (f.gauche > 0 && f.droite > 0) dit.push(`Il a pris ${ecrireHuitiemes(f.gauche)} à gauche et ${ecrireHuitiemes(f.droite)} à droite : l’un se retire de l’autre.`)
  if (f.ferme) dit.push('L’aiguille est revenue en haut et le train est revenu au même endroit : ça ferme !')
  else if (!f.face) dit.push(`Encore ${direHuitiemes(8 - (Math.abs(f.net) % 8))}, et l’aiguille reviendra en haut.`)
  else if (f.gauche + f.droite > 0) dit.push(f.ecart > TOLERANCE_DEFAUT.distance ? `L’aiguille est en haut, mais le train est à ${cmJuste(f.ecart)} du départ : il reste à le ramener au même endroit.` : 'L’aiguille est en haut, mais la voie n’est pas redescendue du pont.')
  return dit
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
          {direOuOnEst(f).map((d) => (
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
        <li>{typo('Une boucle se ferme quand le train regarde comme au départ : l’aiguille est en haut.')}</li>
        <li>{typo('Et quand il est revenu au même endroit : autant de chemin à l’aller qu’au retour.')}</li>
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

/** Le petit cadran de l'atelier, à jour à chaque pièce ; le toucher ouvre l'explication. `court` : la place manque pour écrire la question. */
export function BoutonCadran({ elements, cat, court, ouvrir }: { elements: Element[]; cat: Catalogue; court: boolean; ouvrir: () => void }) {
  const { net } = useMemo(() => tourDe(elements, cat), [elements, cat])
  const valeur = `${ecrireHuitiemes(net)} de tour`
  return (
    <button type="button" className="bouton bouton-cadran" data-aide="tour" aria-label={court ? `${valeur}. ${TITRE}` : undefined} onClick={ouvrir}>
      <Cadran net={net} />
      <span>
        {valeur}
        {!court && <span className="cadran-titre"> {TITRE}</span>}
      </span>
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
