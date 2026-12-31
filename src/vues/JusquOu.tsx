import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { MODELE_DEFAUT } from '../domaine/locomotives'
import { contreLeMur, devinette, LOCOMOTIVE_MM, type Devinette } from '../domaine/portee'
import { useMagasin } from '../etat/magasin'
import { useSansDoubleAppui } from './appui'
import { DessinLoco } from './DessinLoco'
import { Icone } from './Icone'
import { useLecture } from './lecture'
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
  const question = `Plus ou moins de ${d.repere} locomotives ?`
  const verdict = `Il en faut ${n} : c’est ${n > d.repere ? 'plus' : 'moins'} que ${d.repere}.`
  // Le haut-parleur du guide : il lit la question, que le dessin explique, puis la réponse.
  const dit = devine ? verdict.replace(' :', ',') : `Du mur au rail le plus loin. ${question}`
  const lecture = useLecture(devine ?? 'question', dit, dit)
  const sansDouble = useSansDoubleAppui()
  return (
    <div className="jusquou">
      <button type="button" className="bouton" aria-expanded={ouvert} onClick={() => {
          // La carte se referme : la voix se tait avec elle.
          if (ouvert && lecture.parle) lecture.basculer()
          setOuvert(!ouvert)
        }}>
        <DessinRuban />
        {typo('Jusqu’où va ton circuit ?')}
      </button>
      {ouvert && (
        <div className="carte-jusquou">
          <DessinDuMur circuit={circuit} cat={cat} largeur={largeur} rotation={pose?.rotation} />
          <div className="question-dite">
            <p className="question">{typo(question)}</p>
            {lecture.possible && (
              <button
                type="button"
                className="ecouter haut-parleur"
                aria-pressed={lecture.parle}
                aria-label="Lire à voix haute"
                title={lecture.parle ? 'Arrêter la voix' : 'Lire à voix haute'}
                onClick={(e) => sansDouble(e, lecture.basculer)}
              >
                <Icone nom="son" />
              </button>
            )}
          </div>
          <div className="reponses" role="group" aria-label="Devine">
            {(['plus', 'moins'] as const).map((r) => (
              <button key={r} type="button" className="bouton" aria-pressed={devine === r} onClick={() => setDevine(r)}>
                {r === 'plus' ? `Plus de ${d.repere}` : `Moins de ${d.repere}`}
              </button>
            ))}
          </div>
          <div role="status" aria-live={lecture.parle ? 'off' : undefined}>
            {devine && (
              <>
                <p className="verdict">{typo(verdict)}</p>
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

/** Ce qu'on mesure, sans lire : le mur, le circuit poussé contre lui, et une flèche jusqu'au rail le plus loin. */
function DessinDuMur({ circuit, cat, largeur, rotation }: { circuit: Circuit; cat: Catalogue; largeur: number; rotation?: number }) {
  const { points, longueur, hauteur } = useMemo(() => contreLeMur(circuit, cat, largeur, rotation), [circuit, cat, largeur, rotation])
  // Tout se mesure en centièmes de la longueur : le dessin garde ses traits, du petit rond au grand circuit.
  const u = longueur / 100
  const voie = `M${points.map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)}`).join('L')}Z`
  const loin = points.reduce((a, b) => (b.x > a.x ? b : a))
  const fleche = hauteur + 9 * u
  const bas = hauteur + 15 * u
  return (
    <svg className="dessin-mur" viewBox={`${-9 * u} ${-3 * u} ${112 * u} ${bas + 4 * u}`} role="img" aria-label="Le circuit est poussé contre un mur. Une flèche va du mur jusqu’au rail le plus loin.">
      <g data-mur stroke="#17251f" strokeWidth={0.8 * u}>
        <rect x={-8 * u} y={-2 * u} width={8 * u} height={bas + 2 * u} fill="#c9714f" />
        <path d={Array.from({ length: Math.ceil((bas + 2 * u) / (5 * u)) }, (_, i) => `M${-8 * u} ${(5 * i - 2) * u}h${8 * u}M${(i % 2 ? -5.5 : -2.5) * u} ${(5 * i - 2) * u}V${Math.min(bas, (5 * i + 3) * u)}`).join('')} fill="none" />
      </g>
      <g fill="none" strokeLinejoin="round">
        <path d={voie} stroke="#4a3414" strokeWidth={Math.max(largeur, 3 * u)} />
        <path d={voie} stroke="#e6c88f" strokeWidth={Math.max(largeur, 3 * u) * 0.65} />
      </g>
      <path d={`M${longueur} ${loin.y}V${bas}`} stroke="#17251f" strokeWidth={0.8 * u} strokeDasharray={`${2 * u} ${1.5 * u}`} fill="none" />
      <path data-fleche d={`M${u} ${fleche}H${longueur - 2 * u}M${longueur - 7 * u} ${fleche - 4 * u}L${longueur - 1.5 * u} ${fleche}L${longueur - 7 * u} ${fleche + 4 * u}`} stroke="#b3261e" strokeWidth={2.2 * u} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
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
