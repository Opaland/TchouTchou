import '../styles/cartes.css'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { CARTES, EXEMPLAIRES, type CarteAction } from '../domaine/cartes'
import { useRetour } from '../etat/retour'
import { direSurCircuit } from '../etat/titre'
import { Icone } from './Icone'
import { typo } from './typo'

/** Le contour de chaque forme, dans la carte de 48 mm, le mot gardé en dessous. */
const CONTOURS: Record<CarteAction['forme'], string> = {
  octogone: 'M16 3H32L42 13V27L32 37H16L6 27V13Z',
  rond: 'M24 3a17 17 0 1 0 0.01 0Z',
  carre: 'M12 3H36Q41 3 41 8V32Q41 37 36 37H12Q7 37 7 32V8Q7 3 12 3Z',
  triangle: 'M24 2L46 37H2Z',
  losange: 'M24 2L45 20L24 38L3 20Z',
}

/** Les dessins, sur une grille de 24 : la main levée, le sifflet, la flèche qui revient, l'escargot, le sablier et ses trois points. */
const DESSINS: Record<CarteAction['id'], string> = {
  arret: 'M8 13V6M11.3 11V3.5M14.6 11V4.5M17.9 13V7M8 13v3c0 3 2 5.5 5 5.5s4.9-2.500 4.9-5.500v-3M8 16l-4-4',
  sifflet: 'M2 10h12a5.500 5.500 0 1 1-5.500 7v-2H2zM13.500 15.500h.01M15 6l1.500-3M19 8l3-2.500',
  'demi-tour': 'M7 21V9a5 5 0 0 1 10 0v9M13 14.500l4 5 4-5',
  doucement: 'M3 19h13c2.600 0 4-1.600 4-4V9.500M20 9.500L18.400 6M20 9.500L22 6.500M5.600 19a6 6 0 1 1 10.400-4c0 2.400-1.600 4-3.800 4M12.600 15a2.600 2.600 0 1 0-2.600 2.400',
  attends: 'M7 2h10M7 17h10M8 2c0 4 4 5 4 7.500S8 13 8 17M16 2c0 4-4 5-4 7.500s4 3.500 4 7.500M5 22.500h.01M12 22.500h.01M19 22.500h.01',
}

/** Où le dessin se loge dans chaque contour : le triangle n'a de place qu'en bas, le losange qu'au milieu. */
const PLACES: Record<CarteAction['forme'], string> = {
  octogone: 'translate(12 8)',
  rond: 'translate(12 8)',
  carre: 'translate(12 8)',
  triangle: 'translate(15.6 18) scale(0.7)',
  losange: 'translate(14.4 10.4) scale(0.8)',
}

/** L'escargot, large et bas, se loge à sa vraie taille dans la base du triangle (issue 1114). */
const PLACES_A_PART: Partial<Record<CarteAction['id'], string>> = { doucement: 'translate(11.5 16)' }

function Carte({ carte }: { carte: CarteAction }) {
  return (
    <svg className="carte-action" data-carte={carte.id} viewBox="0 0 48 48" role="img" aria-label={carte.mot}>
      <rect x={0.15} y={0.15} width={47.7} height={47.7} fill="#ffffff" stroke="#000000" strokeWidth={0.3} strokeDasharray="1.5 1.5" />
      <path d={CONTOURS[carte.forme]} fill="none" stroke={carte.couleur} strokeWidth={2.6} strokeLinejoin="round" />
      <path d={DESSINS[carte.id]} transform={PLACES_A_PART[carte.id] ?? PLACES[carte.forme]} fill="none" stroke="#000000" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      <text x={24} y={45} textAnchor="middle" fontSize={6} fontWeight={800} fill="#000000">
        {carte.mot.toUpperCase()}
      </text>
    </svg>
  )
}

const JOUER = typo('Avec l’enfant : posez les cartes à côté des rails. Avant de partir, demandez : « Où le train va-t-il s’arrêter ? » Puis poussez le train ; devant une carte, il fait ce qu’elle montre.')
const MODE = typo('Imprimez à 100 %, de préférence sur du papier épais, et découpez sur les pointillés. Regardez les cartes ensemble et faites une fois chaque geste.')

/** « Les cartes d'action » (issue 75) : le jeu se passe sur le tapis, l'écran dit les gestes et imprime la planche. */
export function CartesAction({ fermer }: { fermer: () => void }) {
  useRetour(true, fermer)
  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
    // Tant que cet écran est ouvert, imprimer (bouton ou clavier) ne sort que la planche.
    document.documentElement.dataset.imprime = 'cartes'
    return () => void delete document.documentElement.dataset.imprime
  }, [])
  useEffect(() => direSurCircuit('Cartes d’action'), [])
  return (
    <section className="page cartes">
      <button type="button" className="retour" onClick={fermer}>
        <Icone nom="retour" />
        Retour au circuit
      </button>
      <h1 ref={titre} tabIndex={-1}>
        Les cartes d’action
      </h1>
      <p className="chapo">{JOUER}</p>
      <ul className="cartes-gestes">
        {CARTES.map((c) => (
          <li key={c.id}>
            <Carte carte={c} />
            <p>{typo(c.geste)}</p>
          </li>
        ))}
      </ul>
      <div className="actions">
        <button type="button" className="bouton principal" onClick={() => window.print()}>
          Imprimer les cartes
        </button>
      </div>
      <p className="note">{MODE}</p>
      {createPortal(
        <div className="cartes-feuille">
          <p>{JOUER}</p>
          {/* Le papier se suffit : loin de l'écran, on relit ce que fait chaque carte (issue 1114). */}
          <ul>
            {CARTES.map((c) => (
              <li key={c.id}>
                <strong>{typo(c.mot)}</strong> {typo(`: ${c.geste}`)}
              </li>
            ))}
          </ul>
          <div className="cartes-planche">{CARTES.flatMap((c) => Array.from({ length: EXEMPLAIRES }, (_, i) => <Carte key={`${c.id}-${i}`} carte={c} />))}</div>
        </div>,
        document.body,
      )}
    </section>
  )
}
