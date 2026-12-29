import { useEffect, useRef, useState } from 'react'
import { creerRelief, type Relief } from '../babylon/relief'
import { webglDisponible } from '../babylon/socle'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { lirePreferences } from '../etat/preferences'
import { useCaisseDesAppuis } from './caisse'
import { typo } from './typo'

/** La vue « En relief » du nouveau moteur, pour comparer pendant le chantier : on tourne autour, rien n'y roule encore. */
export function VueChantier({ circuit, cat, largeur }: { circuit: Circuit; cat: Catalogue; largeur: number }) {
  const hote = useRef<HTMLDivElement>(null)
  const caisse = useCaisseDesAppuis(cat)
  const [panne, setPanne] = useState(() => !webglDisponible())
  useEffect(() => {
    if (panne || !hote.current) return
    // Un canevas neuf par scène : celui d'avant a rendu son contexte WebGL pour de bon.
    const c = document.createElement('canvas')
    c.setAttribute('role', 'img')
    c.setAttribute('aria-label', 'Le circuit en trois dimensions, dans la nouvelle vue')
    hote.current.append(c)
    let scene: Relief
    try {
      scene = creerRelief(c, circuit, cat, largeur, {
        calme: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        nuit: lirePreferences().nuit,
        caisse,
      })
    } catch {
      c.remove()
      queueMicrotask(() => setPanne(true))
      return
    }
    Object.assign(c, { sonde: scene.sonde })
    return () => {
      scene.detruire()
      c.remove()
    }
  }, [panne, circuit, cat, largeur, caisse])
  if (panne) return <p className="avis">{typo('Cet appareil ne sait pas afficher la 3D. Le plan vu de dessus montre le même circuit, avec les mêmes couleurs.')}</p>
  return (
    <div className="scene chantier">
      <div ref={hote} className="toile" />
      {/* En haut de l'image : c'est ce qu'on voit d'elle sans défiler, et la seule explication d'un pré vide. */}
      <p className="en-chantier" role="status">
        {typo('En chantier : la voie seule, sans train ni paysage. Glissez pour tourner autour.')}
      </p>
    </div>
  )
}
