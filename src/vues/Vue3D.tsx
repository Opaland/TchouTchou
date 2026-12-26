import { useEffect, useRef, useState } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { Icone } from './Icone'
import { creerScene, webglDisponible, type Scene3D, type Vue } from '../trois/scene'

interface Props {
  circuit: Circuit
  cat: Catalogue
  largeur: number
  vue: Vue
}

/** iPhone et iPad : l'appareil photo sait afficher un modèle 3D dans la pièce. */
function apercuIphone(): boolean {
  return document.createElement('a').relList.supports('ar')
}

export function Vue3D({ circuit, cat, largeur, vue }: Props) {
  const toile = useRef<HTMLCanvasElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene3D | null>(null)
  const [possible] = useState(webglDisponible)
  const [enMarche, setEnMarche] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [panne, setPanne] = useState(false)
  const [casque, setCasque] = useState(false)
  const [arAndroid, setArAndroid] = useState(false)
  const [iphone] = useState(apercuIphone)
  const [dansLaPiece, setDansLaPiece] = useState(false)
  const [message, setMessage] = useState('')
  const [touche, setTouche] = useState(false)

  useEffect(() => {
    let vivant = true
    navigator.xr
      ?.isSessionSupported('immersive-ar')
      .then((oui) => vivant && setArAndroid(oui))
      .catch(() => undefined)
    return () => {
      vivant = false
    }
  }, [])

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
  useEffect(() => scene.current?.definirCasque(casque && vue === 'locomotive'), [casque, vue, circuit])

  const basculerCasque = async () => {
    const actif = !casque
    setCasque(actif)
    try {
      if (actif) {
        await surface.current?.requestFullscreen?.()
        await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape')
      } else if (document.fullscreenElement) await document.exitFullscreen()
    } catch {
      // Plein écran ou rotation refusés (iPhone) : la vue en deux images reste affichée.
    }
  }

  const poserDansLaPiece = async () => {
    setMessage('')
    try {
      if (arAndroid && surface.current) {
        setDansLaPiece(true)
        await scene.current?.demarrerAR(surface.current, () => setDansLaPiece(false))
        return
      }
      const fichier = await scene.current?.exporterUSDZ()
      if (!fichier) return
      const lien = document.createElement('a')
      lien.rel = 'ar'
      lien.href = URL.createObjectURL(fichier)
      lien.download = 'tchoutchou.usdz'
      lien.appendChild(document.createElement('img'))
      lien.click()
      setTimeout(() => URL.revokeObjectURL(lien.href), 60_000)
    } catch {
      setDansLaPiece(false)
      setMessage('La caméra n’a pas pu démarrer. Vérifiez que le navigateur a le droit de l’utiliser, puis réessayez.')
    }
  }

  if (!possible || panne) {
    return (
      <p className="avis">
        Cet appareil ne sait pas afficher la 3D. Le plan vu de dessus montre le même circuit, avec les mêmes couleurs.
      </p>
    )
  }
  const casqueActif = casque && vue === 'locomotive'
  return (
    <div ref={surface} className={casqueActif ? 'scene casque' : 'scene'} data-casque={casqueActif}>
      <canvas ref={toile} data-vue={vue} onPointerDown={() => setTouche(true)} aria-label={vue === 'locomotive' ? 'Le circuit vu depuis la locomotive' : 'Le circuit en trois dimensions'} />
      <div className="commandes">
        {dansLaPiece ? (
          <p className="aide">Visez le sol, puis touchez l’écran pour poser le circuit.</p>
        ) : (
          <>
            <button type="button" className="bouton" onClick={() => setEnMarche((m) => !m)}>
              <Icone nom={enMarche ? 'pause' : 'rouler'} />
              {enMarche ? 'Arrêter le train' : 'Faire rouler le train'}
            </button>
            {vue === 'locomotive' && (
              <button type="button" className="bouton" aria-pressed={casque} onClick={basculerCasque}>
                <Icone nom="casque" />
                {casque ? 'Quitter le mode casque' : 'Mode casque'}
              </button>
            )}
            {vue === 'ensemble' && (arAndroid || iphone) && (
              <button type="button" className="bouton" onClick={poserDansLaPiece}>
                Voir dans ma pièce
              </button>
            )}
          </>
        )}
      </div>
      {message && (
        <p className="aide erreur" role="status">
          {message}
        </p>
      )}
      {vue === 'ensemble' && !dansLaPiece && !message && !touche && <p className="aide haut">Glissez pour tourner autour.</p>}
    </div>
  )
}
