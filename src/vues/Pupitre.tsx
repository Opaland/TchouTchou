import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { angleCadran, CRANS, kmh, OUVERTURE_CADRAN, VITESSES, type Cran } from '../domaine/conduite'

/** Ce que le poste de conduite attend de la scène, quel que soit son moteur. */
export interface SceneConduite {
  /** La vitesse et la vitesse conseillée, en millimètres par seconde, à chaque image : pour le compteur. */
  ecouterPupitre: (ecoute: ((vitesse: number, conseil: number) => void) | null) => void
}

const auBord = (part: number, rayon: number) => {
  const a = ((angleCadran(part) - 90) * Math.PI) / 180
  return `${(50 + rayon * Math.cos(a)).toFixed(2)} ${(50 + rayon * Math.sin(a)).toFixed(2)}`
}
const arc = (de: number, a: number) => `M${auBord(de, 41)}A41 41 0 ${(a - de) * OUVERTURE_CADRAN > 180 ? 1 : 0} 1 ${auBord(a, 41)}`

const repere = (part: number) => `M${auBord(part, 36)}L${auBord(part, 46)}`
/** Le cadran reste teinté au moins ce temps-là, en millisecondes. */
const TEINTE = 900

/**
 * Le compteur : une aiguille, une zone verte jusqu'à la vitesse conseillée. L'aiguille suit la scène image
 * par image, sans repasser par React.
 */
function Compteur({ scene, vitesseMax, arret }: { scene: SceneConduite | null; vitesseMax: number; arret: (arrete: boolean) => void }) {
  const cadran = useRef<SVGSVGElement>(null)
  const aiguille = useRef<SVGGElement>(null)
  const vert = useRef<SVGPathElement>(null)
  const bord = useRef<SVGPathElement>(null)
  const chiffre = useRef<SVGTextElement>(null)
  useEffect(() => {
    if (!scene) return
    // Le bord vert glisse au lieu de sauter quand une courbe approche.
    let montre = 1
    let avant = performance.now()
    let tropDepuis: number | null = null
    scene.ecouterPupitre((vitesse, conseil) => {
      const part = vitesse / VITESSES.vite
      // React ne redessine que si la réponse change : on peut le lui dire à chaque image.
      arret(vitesse < 1)
      const maintenant = performance.now()
      montre += (conseil / VITESSES.vite - montre) * (1 - Math.exp((avant - maintenant) / 250))
      avant = maintenant
      aiguille.current?.setAttribute('transform', `rotate(${angleCadran(part).toFixed(1)} 50 50)`)
      vert.current?.setAttribute('d', arc(0, montre))
      bord.current?.setAttribute('d', repere(montre))
      const lu = String(kmh(vitesse, vitesseMax))
      if (chiffre.current && chiffre.current.textContent !== lu) chiffre.current.textContent = lu
      // L'aiguille posée sur le bord du vert ne fait pas clignoter le cadran : teinté, il le reste un moment.
      if (part > montre + 0.04) tropDepuis ??= maintenant
      else if (tropDepuis !== null && maintenant - tropDepuis > TEINTE) tropDepuis = null
      cadran.current?.toggleAttribute('data-trop', tropDepuis !== null)
    })
    return () => scene.ecouterPupitre(null)
  }, [scene, vitesseMax, arret])
  return (
    <svg ref={cadran} className="compteur" viewBox="0 0 100 100" role="img" aria-label={`Compteur de vitesse, gradué jusqu’à ${vitesseMax} km/h`}>
      <circle cx="50" cy="50" r="48.5" className="fond" />
      <path d={arc(0, 1)} className="zone" />
      <path ref={vert} d={arc(0, 1)} className="zone verte" />
      <path ref={bord} d={repere(1)} className="bord" />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M${auBord(i / 8, 34)}L${auBord(i / 8, i % 4 === 0 ? 27 : 30)}`} className="trait" />
      ))}
      <text ref={chiffre} x="50" y="80" className="chiffre">
        0
      </text>
      <text x="50" y="91" className="unite">
        km/h
      </text>
      <g ref={aiguille} transform={`rotate(${angleCadran(0)} 50 50)`}>
        <path d="M45.5 56L49 15.5Q50 14 51 15.5L54.5 56Z" className="aiguille" />
      </g>
      <circle cx="50" cy="50" r="5" className="moyeu" />
    </svg>
  )
}

const NOMS: Record<Cran, string> = { [-1]: 'Frein', 0: 'Élan', 1: 'Traction 1', 2: 'Traction 2', 3: 'Traction 3' }
const COURTS: Record<Cran, string> = { [-1]: 'Frein', 0: 'Élan', 1: '1', 2: '2', 3: '3' }
const DE_HAUT_EN_BAS = [...CRANS].reverse()
/** Le doigt posé à cheval sur deux crans ne fait pas trembler la manette, en pixels. */
const MARGE = 6

/** Un dessin par cran, pour qui ne lit pas : le carré des trois boutons, une roue libre, puis une à trois flèches. */
function Dessin({ cran }: { cran: Cran }) {
  return (
    <svg viewBox="0 0 34 12" aria-hidden="true">
      {cran < 0 ? (
        <rect x="12" y="1" width="10" height="10" rx="1.5" />
      ) : cran === 0 ? (
        <path d="M17 1.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6zM17 4.4a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2zM2 5.2h7v1.6H2zM25 5.2h7v1.6h-7z" fillRule="evenodd" />
      ) : (
        Array.from({ length: cran }, (_, i) => <path key={i} transform={`translate(${17 - cran * 5 + i * 10} 0)`} d="M1 1l8 5-8 5z" />)
      )}
    </svg>
  )
}

/**
 * La manette : on la pousse, le train tire ; on la lâche au milieu, il file ; on la ramène, il freine.
 * `seul` : le train va tout seul à la gare, la manette attend. La toucher, même sur le cran où elle est, la reprend.
 */
function Manette({ cran, seul, arrete, changer }: { cran: Cran; seul: boolean; arrete: boolean; changer: (c: Cran) => void }) {
  // À l'élan, un train arrêté ne part pas : le premier cran clignote, pour qu'on ne croie pas à une panne.
  const sansElan = arrete && cran === 0 && !seul
  const aide = useId()
  const rail = useRef<HTMLDivElement>(null)
  const tenue = useRef<number | null>(null)
  const choisi = useRef(cran)
  const pousser = (vise: Cran) => {
    choisi.current = vise
    changer(vise)
  }
  const auCran = (y: number) => {
    const r = rail.current!.getBoundingClientRect()
    return DE_HAUT_EN_BAS[Math.max(0, Math.min(CRANS.length - 1, Math.floor(((y - r.top) / r.height) * CRANS.length)))]!
  }
  const suivre = (e: PointerEvent) => {
    const [plusHaut, plusBas] = [auCran(e.clientY + MARGE), auCran(e.clientY - MARGE)]
    if (plusHaut === plusBas && plusHaut !== choisi.current) pousser(plusHaut)
  }
  const auClavier = (e: KeyboardEvent) => {
    // Alt+flèche appartient au navigateur : la page précédente.
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const i = CRANS.indexOf(cran)
    const vise =
      e.key === 'ArrowUp' || e.key === 'ArrowRight' ? CRANS[Math.min(CRANS.length - 1, i + 1)]
      : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? CRANS[Math.max(0, i - 1)]
      : e.key === 'Home' ? CRANS[0]
      : e.key === 'End' ? CRANS[CRANS.length - 1]
      : undefined
    if (vise === undefined) return
    e.preventDefault()
    pousser(vise)
  }
  const lacher = (e: PointerEvent) => {
    if (tenue.current === e.pointerId) tenue.current = null
  }
  return (
    <div
      ref={rail}
      className="manette"
      role="slider"
      tabIndex={0}
      aria-label="Manette du train"
      aria-orientation="vertical"
      aria-valuemin={CRANS[0]}
      aria-valuemax={CRANS[CRANS.length - 1]}
      aria-valuenow={cran}
      aria-valuetext={seul ? 'Le train va seul à la gare' : NOMS[cran]}
      data-seul={seul || undefined}
      data-sans-elan={sansElan || undefined}
      aria-describedby={sansElan ? aide : undefined}
      onKeyDown={auClavier}
      onPointerDown={(e) => {
        // Le premier doigt posé sur la manette la tient, même si un pouce est déjà posé ailleurs sur l'écran.
        if (tenue.current !== null || e.button !== 0) return
        tenue.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        pousser(auCran(e.clientY))
      }}
      onPointerMove={(e) => {
        if (tenue.current === e.pointerId) suivre(e)
      }}
      onPointerUp={lacher}
      onPointerCancel={lacher}
      onLostPointerCapture={lacher}
    >
      {DE_HAUT_EN_BAS.map((c) => (
        <span key={c} data-cran={c} data-ici={(c === cran && !seul) || undefined}>
          <Dessin cran={c} />
          {COURTS[c]}
        </span>
      ))}
      {sansElan && (
        <i id={aide} className="cache">
          Le train est arrêté : poussez la manette vers le haut pour partir.
        </i>
      )}
    </div>
  )
}

/** Le poste de conduite : le compteur et la manette, à la place des trois boutons. */
export function Pupitre({ scene, vitesseMax, cran, seul, changer }: { scene: SceneConduite | null; vitesseMax: number; cran: Cran; seul: boolean; changer: (c: Cran) => void }) {
  const [arrete, setArrete] = useState(false)
  return (
    <div className="pupitre" role="group" aria-label="Poste de conduite">
      <Compteur scene={scene} vitesseMax={vitesseMax} arret={setArrete} />
      <Manette cran={cran} seul={seul} arrete={arrete} changer={changer} />
    </div>
  )
}
