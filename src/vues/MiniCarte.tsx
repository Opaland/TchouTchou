import { useEffect, useMemo, useRef } from 'react'
import { echantillonner, type Catalogue, type Circuit } from '../domaine/circuit'
import type { Scene3D } from '../trois/scene'

/** Marge autour du tracé, en part de sa plus grande dimension : le rond du train n'est jamais coupé. */
const MARGE = 0.14

/**
 * Le circuit vu d'en haut, tout petit, avec un rond qui avance : depuis la locomotive, on sait où l'on est
 * et si la gare approche. Le rond suit la scène image par image, sans repasser par React.
 */
export function MiniCarte({ circuit, cat, scene, couleur }: { circuit: Circuit; cat: Catalogue; scene: Scene3D | null; couleur: string }) {
  const train = useRef<SVGGElement>(null)
  const { trace, cadre, unite } = useMemo(() => {
    const points = echantillonner(circuit, cat, 25)
    const xs = points.map((p) => p.x)
    const ys = points.map((p) => -p.y)
    const [gauche, haut] = [xs.reduce((a, b) => Math.min(a, b)), ys.reduce((a, b) => Math.min(a, b))]
    const [large, long] = [xs.reduce((a, b) => Math.max(a, b)) - gauche, ys.reduce((a, b) => Math.max(a, b)) - haut]
    // Un carré plutôt qu'un cadre au plus juste : un long circuit plat garde des ronds de la même taille.
    const cote = Math.max(large, long)
    const marge = cote * MARGE
    return {
      trace: `M${points.map((p) => `${Math.round(p.x)} ${Math.round(-p.y)}`).join('L')}Z`,
      cadre: [gauche - marge, haut - marge, large + 2 * marge, long + 2 * marge].map(Math.round).join(' '),
      unite: cote / 100,
    }
  }, [circuit, cat])
  useEffect(() => {
    if (!scene) return
    scene.ecouterPosition((x, y) => train.current?.setAttribute('transform', `translate(${x.toFixed(1)} ${(-y).toFixed(1)})`))
    return () => scene.ecouterPosition(null)
  }, [scene, circuit])
  const quai = scene?.quai
  return (
    <svg className="mini-carte" viewBox={cadre} role="img" aria-label="Petite carte : le rond montre où roule le train">
      <path d={trace} className="voie" />
      {quai && <rect className="quai" x={quai.x - 9 * unite} y={-quai.y - 9 * unite} width={18 * unite} height={18 * unite} rx={2 * unite} />}
      <g ref={train} className="train">
        <circle r={9 * unite} fill={couleur} />
      </g>
    </svg>
  )
}
