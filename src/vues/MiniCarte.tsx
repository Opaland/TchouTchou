import { useEffect, useMemo, useRef } from 'react'
import { echantillonner, type Catalogue, type Circuit } from '../domaine/circuit'

/** Ce que la petite carte attend de la scène, quel que soit son moteur. */
export interface SceneSituee {
  /** Où est la locomotive, vue d'en haut, en millimètres : à chaque image. */
  ecouterPosition: (ecoute: ((x: number, y: number, cap: number) => void) | null) => void
  /** Le point de la voie devant le quai ; `null` sans arrêt en gare. */
  quai: { x: number; y: number } | null
}

/** Marge autour du tracé, en part de sa plus grande dimension : le rond du train n'est jamais coupé. */
const MARGE = 0.14

/** Au-dessus de cette hauteur, en millimètres, la voie passe sur une autre : dessous, un train ne tiendrait pas. */
const EN_HAUTEUR = 45

/**
 * Le circuit vu d'en haut, tout petit, avec un rond qui avance : depuis la locomotive, on sait où l'on est
 * et si la gare approche. Le rond suit la scène image par image, sans repasser par React.
 */
export function MiniCarte({ circuit, cat, scene, couleur }: { circuit: Circuit; cat: Catalogue; scene: SceneSituee | null; couleur: string }) {
  const train = useRef<SVGGElement>(null)
  const { trace, ponts, cadre, unite } = useMemo(() => {
    const points = echantillonner(circuit, cat, 25)
    const xs = points.map((p) => p.x)
    const ys = points.map((p) => -p.y)
    const [gauche, haut] = [xs.reduce((a, b) => Math.min(a, b)), ys.reduce((a, b) => Math.min(a, b))]
    const [large, long] = [xs.reduce((a, b) => Math.max(a, b)) - gauche, ys.reduce((a, b) => Math.max(a, b)) - haut]
    // Un carré plutôt qu'un cadre au plus juste : un long circuit plat garde des ronds de la même taille.
    const cote = Math.max(large, long)
    const marge = cote * MARGE
    // Les morceaux de voie en hauteur se dessinent par-dessus, bordés de clair : au croisement, on voit qui passe sur qui.
    const ponts: string[] = []
    let morceau: string[] = []
    const fermer = () => {
      if (morceau.length > 1) ponts.push(`M${morceau.join('L')}`)
      morceau = []
    }
    for (const p of points) {
      if (p.z > EN_HAUTEUR) morceau.push(`${Math.round(p.x)} ${Math.round(-p.y)}`)
      else fermer()
    }
    fermer()
    return {
      ponts,
      trace: `M${points.map((p) => `${Math.round(p.x)} ${Math.round(-p.y)}`).join('L')}Z`,
      cadre: [gauche - marge, haut - marge, large + 2 * marge, long + 2 * marge].map(Math.round).join(' '),
      unite: cote / 100,
    }
  }, [circuit, cat])
  useEffect(() => {
    if (!scene) return
    scene.ecouterPosition((x, y, cap) => train.current?.setAttribute('transform', `translate(${x.toFixed(1)} ${(-y).toFixed(1)}) rotate(${(-cap).toFixed(0)})`))
    return () => scene.ecouterPosition(null)
  }, [scene, circuit])
  const quai = scene?.quai
  return (
    <svg className="mini-carte" viewBox={cadre} role="img" aria-label="Petite carte : le rond montre où roule le train">
      <path d={trace} className="voie" />
      {ponts.map((d) => (
        <g key={d}>
          <path d={d} className="dessous-pont" />
          <path d={d} className="pont" />
        </g>
      ))}
      {quai && <rect className="quai" x={quai.x - 9 * unite} y={-quai.y - 9 * unite} width={18 * unite} height={18 * unite} rx={2 * unite} />}
      <g ref={train} className="train">
        {/* Un rond avec un nez : il montre où il va. */}
        <path d="M17 0L5 -8.5A9.5 9.5 0 1 0 5 8.5Z" transform={`scale(${unite})`} fill={couleur} />
      </g>
    </svg>
  )
}
