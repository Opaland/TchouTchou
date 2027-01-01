import { useSansRelief } from '../etat/pause'
import { useMemo } from 'react'
import { longueurDeVoie, type Catalogue, type Circuit } from '../domaine/circuit'
import { direDuree, direMetres, dureeDuTour, NOMS_NOTES, notes, TRIS, type NomNote, type Tri } from '../domaine/notes'
import { typo } from './typo'
import '../styles/notes.css'

const TITRES: Record<NomNote, string> = { amusant: 'Amusant', rapide: 'Rapide', tournis: 'Tournis' }

/** Un dessin par note, à remplir : un sourire, un éclair, une spirale. */
function Dessin({ nom }: { nom: NomNote }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      {nom === 'amusant' && (
        <>
          <circle className="fond" cx="12" cy="12" r="9.5" />
          <path d="M7.5 14c1.5 3.5 7.500 3.5 9 0M9 8.500v1.500M15 8.500v1.500" />
        </>
      )}
      {nom === 'rapide' && <path className="fond" d="M13.500 2L4.500 13.500H11L9.500 22l9.500-12.500h-6.500z" />}
      {nom === 'tournis' && (
        <>
          <circle className="fond" cx="12" cy="12" r="10" stroke="none" />
          <path d="M12 12a1.800 1.800 0 0 1 3 1.500c0 2.500-3 3.700-5.200 2.500C6.500 14.200 7 9.500 10 7.700c4-2.300 9 .4 9.500 5 .5 5-4 8.500-8.500 8.300C5.500 20.800 2.500 16.500 2.500 12" />
        </>
      )}
    </svg>
  )
}

/** Les trois notes, à comparer sans lire. `court` : sur la carte d'une idée, sans les mots. */
export function Notes({ circuit, cat, court = false }: { circuit: Circuit; cat: Catalogue; court?: boolean }) {
  const n = useMemo(() => notes(circuit, cat), [circuit, cat])
  return (
    <ul className={court ? 'notes-circuit court' : 'notes-circuit'} aria-label="Notes du circuit">
      {NOMS_NOTES.map((nom) => (
        <li key={nom} data-note={nom} data-valeur={n[nom]}>
          <span className="cache-notes">{typo(`${TITRES[nom]} : ${n[nom]} sur 3`)}</span>
          <span className="dessins" aria-hidden="true">
            {[1, 2, 3].map((k) => (
              <span key={k} className={k <= n[nom] ? 'pleine' : 'vide'}>
                <Dessin nom={nom} />
              </span>
            ))}
          </span>
          {!court && <strong aria-hidden="true">{TITRES[nom]}</strong>}
        </li>
      ))}
    </ul>
  )
}

/** Sur la fiche : « 4,30 m de voie, environ 40 s le tour », les trois notes, et comment on les calcule. */
export function NotesCircuit({ circuit, cat }: { circuit: Circuit; cat: Catalogue }) {
  const duree = useMemo(() => dureeDuTour(circuit, cat), [circuit, cat])
  const coupe = useSansRelief()
  return (
    <div className="bloc-notes">
      <p className="mesures-tour">
        <strong>{typo(`${direMetres(longueurDeVoie(circuit, cat))} de voie`)}</strong>
        {duree !== null && typo(`, ${direDuree(duree)} le tour en roulant « Doucement ».`)}
      </p>
      <Notes circuit={circuit} cat={cat} />
      <details>
        <summary>{typo('D’où viennent ces notes ?')}</summary>
        <ul>
          <li>{typo('Amusant : les surprises, comme un pont, un aiguillage, une clochette, ou une voie qui tourne des deux côtés.')}</li>
          <li>{typo('Rapide : la part de lignes droites. À partir de la moitié, trois éclairs.')}</li>
          <li>{typo('Tournis : le plus long enchaînement de courbes. Trois quarts de tour ou plus, trois spirales.')}</li>
          <li>{typo(`Le tour : le temps du train ${coupe ? 'à l’écran' : 'de la vue en relief'}, une fois lancé et sans arrêt en gare. Votre vraie locomotive va à sa vitesse.`)}</li>
        </ul>
      </details>
    </div>
  )
}

const NOMS_TRIS: Record<Tri, string> = { ordre: 'Ranger…', long: 'Le plus long', court: 'Le plus court', calme: 'Le plus calme' }

/** Dans quel ordre lire les idées : une seule ligne, pour ne pas éloigner le premier circuit. */
export function TriIdees({ tri, choisir }: { tri: Tri; choisir: (t: Tri) => void }) {
  return (
    <select className="tri-idees" data-tri={tri} aria-label="Ranger les idées" value={tri} onChange={(e) => choisir(TRIS.find((t) => t === e.target.value) ?? 'ordre')}>
      {TRIS.map((t) => (
        <option key={t} value={t}>
          {t === 'ordre' && tri !== 'ordre' ? 'Ne plus ranger' : NOMS_TRIS[t]}
        </option>
      ))}
    </select>
  )
}
