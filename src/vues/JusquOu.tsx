import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { MODELE_DEFAUT } from '../domaine/locomotives'
import { devinette, LOCOMOTIVE_MM, type Devinette } from '../domaine/portee'
import { useMagasin } from '../etat/magasin'
import { DessinLoco } from './DessinLoco'
import { Icone } from './Icone'
import { Plan2D } from './Plan2D'
import { usePose } from './PlanPiece'
import { typo } from './typo'
import '../styles/jusquou.css'

interface Props {
  circuit: Circuit
  /** Le circuit d'avant l'échange de ses rails : le plan garde son sens. */
  origine: Circuit
  cat: Catalogue
  largeur: number
}

/** Au-delà, une file de locomotives ne se compte plus des yeux. */
const FILE_MAX = 40
/** « 6,4 » : arrondie au centimètre, la file ne tomberait plus juste. */
const LOCO_CM = String(LOCOMOTIVE_MM / 10).replace('.', ',')
const locos = (n: number) => `${n}\u00a0locomotive${n > 1 ? 's' : ''}`

/** « Jusqu'où va ton circuit ? » : l'enfant devine, l'application répond, et le mètre ruban a le dernier mot. Aucun score. */
export function JusquOu({ circuit, origine, cat, largeur }: Props) {
  const piece = useMagasin((s) => s.piece)
  const { pose } = usePose(circuit, cat, piece, largeur, origine)
  const d = useMemo(() => devinette(circuit, cat, largeur, pose?.rotation), [circuit, cat, largeur, pose])
  const [ouvert, setOuvert] = useState(false)
  const [devine, setDevine] = useState<'plus' | 'moins' | null>(null)
  const [enCm, setEnCm] = useState(false)
  const [feuille, setFeuille] = useState(false)
  const reponse = useRef<HTMLParagraphElement>(null)
  // Le bouton « Et en centimètres ? » laisse sa place à la réponse : le clavier y va, et elle se lit.
  useEffect(() => {
    if (enCm) reponse.current?.focus({ preventScroll: true })
  }, [enCm])
  const n = d.portee.locomotives
  return (
    <div className="jusquou">
      <button type="button" className="bouton" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>
        <DessinRuban />
        {typo('Jusqu’où va ton circuit ?')}
      </button>
      {ouvert && (
        <div className="carte-jusquou">
          <p className="question">{typo(`Pousse ton circuit contre un mur, par son petit côté. Du mur au rail le plus loin, il y a plus ou moins de ${d.repere} locomotives ?`)}</p>
          <div className="reponses" role="group" aria-label="Devine">
            {(['plus', 'moins'] as const).map((r) => (
              <button key={r} type="button" className="bouton" aria-pressed={devine === r} onClick={() => setDevine(r)}>
                {r === 'plus' ? `Plus de ${d.repere}` : `Moins de ${d.repere}`}
              </button>
            ))}
          </div>
          <div role="status">
            {devine && (
              <>
                <p className="verdict">{typo(`Il en faut ${n} : c’est ${n > d.repere ? 'plus' : 'moins'} que ${d.repere}.`)}</p>
                {n <= FILE_MAX && (
                  <div className="file-locos" aria-hidden="true">
                    {Array.from({ length: n }, (_, i) => (
                      <DessinLoco key={i} modele={MODELE_DEFAUT} />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
          {devine && !enCm && (
            <button type="button" className="bouton" onClick={() => setEnCm(true)}>
              {typo('Et en centimètres ?')}
            </button>
          )}
          {devine && enCm && (
            <>
              <p className="verdict" ref={reponse} tabIndex={-1}>
                {typo(`Du mur au rail le plus loin : ${d.portee.cm} cm.`)}
              </p>
              <p>{typo(`Et toute la voie, rail après rail : ${locos(d.voie.locomotives)}, ou ${d.voie.cm} cm.`)}</p>
              <p>{typo('Prends un mètre ruban, et vérifie sur tes vrais rails !')}</p>
              <p className="note">{typo(`Ici, une locomotive fait ${LOCO_CM} cm. La tienne est peut-être plus longue.`)}</p>
            </>
          )}
          <button type="button" className="bouton" onClick={() => setFeuille(true)}>
            <Icone nom="crayon" />
            Imprimer la feuille de mesures
          </button>
        </div>
      )}
      {feuille && <FeuilleReleve circuit={circuit} origine={origine} cat={cat} largeur={largeur} d={d} fini={() => setFeuille(false)} />}
    </div>
  )
}

/** Un mètre ruban sorti de son boîtier. */
function DessinRuban() {
  return (
    <svg className="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10a6 6 0 0 1 12 0v8H3zM15 13h7v5h-7M18 13v2.500M9 10h.01" />
    </svg>
  )
}

/**
 * La feuille de relevé. Elle s'imprime seule : le temps d'imprimer, tout le reste de la page s'efface. À l'écran, elle
 * ne se voit pas. Rien de ce qu'on y écrit n'entre dans l'application.
 */
function FeuilleReleve({ circuit, origine, cat, largeur, d, fini }: Props & { d: Devinette; fini: () => void }) {
  const auBout = useRef(fini)
  useEffect(() => {
    auBout.current = fini
  })
  useEffect(() => {
    const finir = () => auBout.current()
    document.documentElement.dataset.imprime = 'releve'
    window.addEventListener('afterprint', finir)
    // Le plan est peint avant d'ouvrir la fenêtre d'impression.
    const image = requestAnimationFrame(() => window.print())
    return () => {
      cancelAnimationFrame(image)
      window.removeEventListener('afterprint', finir)
      delete document.documentElement.dataset.imprime
    }
  }, [])
  return createPortal(
    <div className="feuille-releve">
      <h1>{typo(`Jusqu’où va « ${circuit.nom} » ?`)}</h1>
      <p className="qui">
        <span>Prénom</span>
        <span>Date</span>
      </p>
      <div className="plan-releve">
        <Plan2D circuit={circuit} origine={origine} cat={cat} largeur={largeur} titre={`Plan du circuit ${circuit.nom}`} />
      </div>
      <ol>
        <li>Pousse le circuit contre un mur, par son petit côté.</li>
        <li>Devine, et écris ton idée.</li>
        <li>Mesure avec ta locomotive, puis avec un mètre ruban.</li>
      </ol>
      <table>
        <thead>
          <tr>
            <td />
            <th scope="col">Je devine</th>
            <th scope="col">En locomotives</th>
            <th scope="col">En centimètres</th>
          </tr>
        </thead>
        <tbody>
          {['Du mur au rail le plus loin', 'Toute la voie, rail après rail', 'Une locomotive toute seule', '', ''].map((quoi, i) => (
            <tr key={i}>
              <th scope="row">{quoi}</th>
              <td />
              <td>{i === 2 ? '1' : ''}</td>
              <td />
            </tr>
          ))}
        </tbody>
      </table>
      <p className="plier">Plie la feuille ici avant de deviner</p>
      <p>
        {typo(
          `TchouTchou a calculé : du mur au rail le plus loin, ${d.portee.cm} cm, soit ${locos(d.portee.locomotives)} ; toute la voie, ${d.voie.cm} cm, soit ${locos(d.voie.locomotives)} de ${LOCO_CM} cm. Un ou deux centimètres d’écart, c’est normal : les rails ont un peu de jeu.`,
        )}
      </p>
    </div>,
    document.body,
  )
}
