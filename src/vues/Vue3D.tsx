import { useEffect, useRef, useState } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { creerScene, webglDisponible, type Scene3D, type Vue } from '../trois/scene'

interface Props {
  circuit: Circuit
  cat: Catalogue
  largeur: number
  vue: Vue
}

export function Vue3D({ circuit, cat, largeur, vue }: Props) {
  const toile = useRef<HTMLCanvasElement>(null)
  const scene = useRef<Scene3D | null>(null)
  const [possible] = useState(webglDisponible)
  const [enMarche, setEnMarche] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [panne, setPanne] = useState(false)

  useEffect(() => {
    if (!possible || !toile.current) return
    try {
      scene.current = creerScene(toile.current, circuit, cat, largeur)
    } catch {
      // Le navigateur annonce WebGL mais refuse de créer la scène.
      queueMicrotask(() => setPanne(true))
      return
    }
    return () => {
      scene.current?.detruire()
      scene.current = null
    }
  }, [possible, circuit, cat, largeur])

  useEffect(() => scene.current?.definirVue(vue), [vue, circuit])
  useEffect(() => scene.current?.definirMarche(enMarche), [enMarche, circuit])

  if (!possible || panne) {
    return (
      <p className="avis">
        Cet appareil ne sait pas afficher la 3D. Le plan vu de dessus montre le même circuit, avec les mêmes couleurs.
      </p>
    )
  }
  return (
    <div className="scene">
      <canvas ref={toile} data-vue={vue} aria-label={vue === 'locomotive' ? 'Le circuit vu depuis la locomotive' : 'Le circuit en trois dimensions'} />
      <button type="button" className="bouton discret marche" onClick={() => setEnMarche((m) => !m)}>
        {enMarche ? 'Arrêter le train' : 'Faire rouler le train'}
      </button>
      {vue === 'ensemble' && <p className="aide">Glissez pour tourner autour, pincez pour zoomer.</p>}
    </div>
  )
}
