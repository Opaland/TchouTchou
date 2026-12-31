import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { AIRS, muette, NOTES, pareils, PLACES, SILENCE, type Melodie } from '../domaine/melodie'
import { TEINTES_NOTES } from './couleurs'
import { Icone } from './Icone'

/** Ce que la partition attend de la scène, quel que soit son moteur. */
export interface SceneQuiChante {
  /** Le train vient de croiser une clochette : sa place et sa note. Chaque écoute a son nom, `null` la retire. */
  ecouterClochettes: (nom: string, ecoute: ((place: number, note: number) => void) | null) => void
  /** Un panneau couvre la vue d'ensemble : ce qui est pris en haut (boutons), en bas (panneau) et à gauche, en pixels. */
  couvrir: (haut: number, bas: number, gauche?: number) => void
}

/** Une rangée par note, et tout en bas celle du silence. */
const RANGEES = NOTES.length + 1
/** Le temps pendant lequel la clochette qui vient de tinter saute dans la partition, en millisecondes. */
const SAUT = 260

/**
 * La mélodie des clochettes, dessinée au doigt : une colonne par clochette, plus on touche haut, plus la note
 * est aiguë. Glisser d'un bord à l'autre dessine tout l'air.
 */
export function Partition({ scene, melodie, mesAirs, changer, essayer }: { scene: SceneQuiChante | null; melodie: Melodie; mesAirs: readonly Melodie[]; changer: (m: Melodie, aLaMain: boolean) => void; essayer: (note: number) => void }) {
  const grille = useRef<HTMLDivElement>(null)
  const panneau = useRef<HTMLDivElement>(null)
  /** Le doigt posé, et où il était au dernier relevé. */
  const doigt = useRef<{ id: number; x: number; y: number } | null>(null)
  /** La mélodie en cours de tracé : deux mouvements du doigt peuvent arriver avant que l'écran ne se redessine. */
  const enCours = useRef(melodie)
  useEffect(() => {
    enCours.current = melodie
  }, [melodie])

  useEffect(() => {
    if (!scene) return
    const minuteries = new Set<number>()
    scene.ecouterClochettes('partition', (place) => {
      const colonne = grille.current?.children[place]
      if (!colonne) return
      colonne.toggleAttribute('data-joue', true)
      const m = window.setTimeout(() => {
        minuteries.delete(m)
        colonne.toggleAttribute('data-joue', false)
      }, SAUT)
      minuteries.add(m)
    })
    return () => {
      scene.ecouterClochettes('partition', null)
      minuteries.forEach((m) => clearTimeout(m))
    }
  }, [scene])

  // Un panneau large comme l'image cache le circuit : la scène le cadre entre les boutons et lui.
  useLayoutEffect(() => {
    const p = panneau.current
    if (!scene || !p) return
    const mesurer = () => {
      const cadre = p.closest('.scene')!.getBoundingClientRect()
      const boite = p.getBoundingClientRect()
      const ronds = p.closest('.scene')!.querySelector('.reglages-train')?.getBoundingClientRect()
      const haut = ronds ? ronds.bottom - cadre.top : 0
      if (boite.width > cadre.width * 0.7) scene.couvrir(haut, cadre.bottom - boite.top + 12)
      // Téléphone couché : le panneau prend la gauche de l'image sur presque toute sa hauteur, le circuit se cadre à sa droite.
      else if (boite.height > cadre.height * 0.4) {
        const levier = p.closest('.scene')!.querySelector('.levier')?.getBoundingClientRect()
        scene.couvrir(haut, levier && levier.left >= boite.right ? cadre.bottom - levier.top : 0, boite.right - cadre.left)
      }
      else scene.couvrir(0, 0)
    }
    const guet = new ResizeObserver(mesurer)
    guet.observe(p)
    guet.observe(p.closest('.scene')!)
    mesurer()
    return () => {
      guet.disconnect()
      scene.couvrir(0, 0)
    }
  }, [scene])

  const poser = (place: number, note: number) => {
    if (enCours.current[place] === note) return
    const suite = enCours.current.map((n, i) => (i === place ? note : n))
    enCours.current = suite
    if (note !== SILENCE) essayer(note)
    changer(suite, true)
  }
  const borner = (v: number, max: number) => Math.max(0, Math.min(max, Math.floor(v)))
  /**
   * Du dernier relevé du doigt à celui-ci. Un geste vif saute des colonnes : chacune prend la hauteur du trait en son
   * milieu. Celle où est le doigt le suit tant qu'il n'a pas passé ce milieu, ou s'il monte et descend sur place.
   */
  const tracer = (x: number, y: number) => {
    const r = grille.current!.getBoundingClientRect()
    const large = r.width / PLACES
    const noter = (place: number, h: number) => poser(place, borner(((r.bottom - h) / r.height) * RANGEES, RANGEES - 1) - 1)
    const avant = doigt.current
    const place = borner((x - r.left) / large, PLACES - 1)
    if (!avant) return noter(place, y)
    const [dx, dy] = [x - avant.x, y - avant.y]
    const croisees = Array.from({ length: PLACES }, (_, i) => i).filter((i) => {
      const milieu = r.left + (i + 0.5) * large
      return dx !== 0 && (milieu - avant.x) * (milieu - x) <= 0
    })
    if (dx < 0) croisees.reverse()
    for (const i of croisees) noter(i, avant.y + (dy * (r.left + (i + 0.5) * large - avant.x)) / dx)
    if (croisees.includes(place)) return
    const passe = (x - (r.left + (place + 0.5) * large)) * Math.sign(dx) > 0
    if (Math.abs(dy) > 2 * Math.abs(dx) || !passe) noter(place, y)
  }
  const auClavier = (e: KeyboardEvent, place: number) => {
    const note = enCours.current[place]!
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const voisine = grille.current?.children[place + (e.key === 'ArrowRight' ? 1 : -1)]
      if (voisine instanceof HTMLElement) voisine.focus()
    } else if (e.key === 'ArrowUp') poser(place, Math.min(NOTES.length - 1, note + 1))
    else if (e.key === 'ArrowDown') poser(place, Math.max(SILENCE, note - 1))
    else if (e.key === 'Home') poser(place, SILENCE)
    else if (e.key === 'End') poser(place, NOTES.length - 1)
    else return
    e.preventDefault()
  }

  // Les airs dessinés à la main font partie du tour : un appui sur « Un autre air » ne les perd pas.
  const airs = [...mesAirs.filter((m) => !muette(m) && !AIRS.some((a) => pareils(a.notes, m))).map((notes) => ({ nom: 'Ton air à toi', notes })), ...AIRS]
  const rang = airs.findIndex((a) => pareils(a.notes, melodie))
  const jouer = (m: Melodie) => {
    enCours.current = m
    changer(m, false)
  }
  return (
    <div ref={panneau} className="partition" role="group" aria-label="Les clochettes">
      <div
        ref={grille}
        className="portee"
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          doigt.current = null
          tracer(e.clientX, e.clientY)
          doigt.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (doigt.current?.id !== e.pointerId) return
          tracer(e.clientX, e.clientY)
          doigt.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
        }}
        onPointerUp={() => (doigt.current = null)}
        onPointerCancel={() => (doigt.current = null)}
      >
        {melodie.map((note, i) => (
          <div
            key={i}
            className="place"
            role="slider"
            tabIndex={0}
            aria-label={`Clochette ${i + 1}`}
            aria-orientation="vertical"
            aria-valuemin={SILENCE}
            aria-valuemax={NOTES.length - 1}
            aria-valuenow={note}
            aria-valuetext={note === SILENCE ? 'Silence' : NOTES[note]}
            onKeyDown={(e) => auClavier(e, i)}
          >
            <span style={{ bottom: `${((note + 1) / RANGEES) * 100}%`, ...(note === SILENCE ? {} : { background: TEINTES_NOTES[note], color: note >= 5 ? '#fff' : undefined }) }} data-silence={note === SILENCE || undefined}>
              {note === SILENCE ? '' : NOTES[note]}
            </span>
          </div>
        ))}
      </div>
      <div className="airs">
        <button type="button" onClick={() => jouer(airs[(rang + 1) % airs.length]!.notes)}>
          <Icone nom="note" />
          Un autre air
        </button>
        <button type="button" onClick={() => jouer(Array<number>(PLACES).fill(SILENCE))}>
          <Icone nom="poubelle" />
          Effacer
        </button>
        <strong role="status">{airs[rang]?.nom ?? ''}</strong>
      </div>
    </div>
  )
}
