import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import type { Element } from '../domaine/circuit'
import { appuisLents } from '../etat/appuisLents'
import { Icone } from './Icone'
import { Picto } from './Picto'
import '../styles/tapis-a-jeter.css'

/** En deçà, en pixels, la main tremble : c'est un appui, qui choisit le rail. Un doigt tremble plus qu'une souris. */
const SEUIL = 10
const SEUIL_DOIGT = 16
/** Le doigt qui file aussitôt fait défiler la page, même parti d'un rail : pour tirer un rail, on le tient d'abord un instant. */
const TENIR = 120

interface Prise {
  doigt: number
  toucher: boolean
  x: number
  y: number
  instant: number
  rang: number
  pieces: Element[]
  tenu: boolean
  /** « Appuis lents » allumé : on ne tire pas, on touche. */
  fixe: boolean
}

/**
 * Le tapis d'où l'on jette un rail : on le tire, on le lâche dehors, il retombe dans la caisse. Lâché sur le tapis, il
 * n'a pas bougé. `tirer` reçoit les rails tenus, puis rien quand on lâche. Un appui sans glisser choisit toujours le rail, et « Retirer ce rail » fait la même chose sans glisser.
 */
export function TapisAJeter({ rail, jeter, tirer, children }: { rail?: (ou: { x: number; y: number }, mmParPx: number) => { rang: number; pieces: Element[] } | null; jeter: (rang: number) => void; tirer: (rails: [number, number] | undefined) => void; children: ReactNode }) {
  const tapis = useRef<HTMLDivElement>(null)
  const prise = useRef<Prise | null>(null)
  const oublier = useRef<() => void>(() => undefined)
  const avale = useRef(false)
  const [glisse, setGlisse] = useState<{ x: number; y: number; dehors: boolean; piece: Element } | null>(null)

  const dehors = (x: number, y: number) => {
    const r = tapis.current!.getBoundingClientRect()
    return x < r.left || x > r.right || y < r.top || y > r.bottom
  }
  const lacher = () => {
    if (prise.current?.tenu) tirer(undefined)
    prise.current = null
    oublier.current()
    setGlisse(null)
  }
  /** Le doigt est là ; vrai s'il tient un rail. */
  const suivre = (x: number, y: number, instant: number): boolean => {
    const p = prise.current
    if (!p) return false
    if (!p.tenu) {
      if (Math.hypot(x - p.x, y - p.y) < (p.toucher ? SEUIL_DOIGT : SEUIL)) return p.toucher && instant - p.instant >= TENIR
      if (p.fixe || (p.toucher && instant - p.instant < TENIR)) {
        lacher()
        return false
      }
      p.tenu = true
      tirer([p.rang, p.rang + p.pieces.length - 1])
    }
    setGlisse({ x, y, dehors: dehors(x, y), piece: p.pieces[0]! })
    return true
  }
  // Un `touchmove` retenu garde la page immobile sous le doigt qui tire un rail ; React l'écouterait sans pouvoir le retenir.
  const surDoigt = useRef(suivre)
  useEffect(() => {
    surDoigt.current = suivre
  })
  useEffect(() => {
    const el = tapis.current
    if (!el) return
    const retenir = (e: TouchEvent) => {
      const t = e.touches[0]
      if (e.touches.length === 1 && t && surDoigt.current(t.clientX, t.clientY, e.timeStamp) && e.cancelable) e.preventDefault()
    }
    el.addEventListener('touchmove', retenir, { passive: false })
    return () => {
      el.removeEventListener('touchmove', retenir)
      oublier.current()
    }
  }, [])

  const prendre = (e: PointerEvent<HTMLDivElement>) => {
    // Un second doigt : on pince pour agrandir, on ne jette rien.
    if (prise.current) return lacher()
    const svg = e.currentTarget.querySelector<SVGSVGElement>('svg.plan')
    const repere = svg?.getScreenCTM()
    if (!rail || !repere || e.button !== 0 || !e.isPrimary) return
    const ou = new DOMPoint(e.clientX, e.clientY).matrixTransform(repere.inverse())
    const trouve = rail({ x: ou.x, y: -ou.y }, 1 / repere.a)
    if (!trouve) return
    prise.current = { doigt: e.pointerId, toucher: e.pointerType === 'touch', x: e.clientX, y: e.clientY, instant: e.timeStamp, ...trouve, tenu: false, fixe: appuisLents() }
    const bouge = (m: globalThis.PointerEvent) => {
      if (m.pointerId !== prise.current?.doigt) return
      // Le bouton de la souris a été relâché hors de la fenêtre.
      if (m.pointerType === 'mouse' && m.buttons === 0) return lacher()
      suivre(m.clientX, m.clientY, m.timeStamp)
    }
    const leve = (m: globalThis.PointerEvent) => {
      const p = prise.current
      if (m.pointerId !== p?.doigt) return
      lacher()
      const tremble = p.toucher && !p.tenu && Math.hypot(m.clientX - p.x, m.clientY - p.y) > SEUIL
      if (!p.tenu && !tremble) return
      // Ce glissé n'est pas un appui : le clic qui le suit ne choisit rien.
      avale.current = true
      window.setTimeout(() => (avale.current = false), 50)
      // Le navigateur, lui, ne voit pas toujours un appui dans un doigt qui tremble : on le fait à sa place, là où il s'est posé.
      if (tremble) return void document.elementFromPoint(p.x, p.y)?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: p.x, clientY: p.y }))
      if (dehors(m.clientX, m.clientY)) jeter(p.rang)
    }
    const touche = (k: KeyboardEvent) => k.key === 'Escape' && lacher()
    window.addEventListener('pointermove', bouge)
    window.addEventListener('pointerup', leve)
    window.addEventListener('pointercancel', lacher)
    window.addEventListener('keydown', touche)
    oublier.current = () => {
      window.removeEventListener('pointermove', bouge)
      window.removeEventListener('pointerup', leve)
      window.removeEventListener('pointercancel', lacher)
      window.removeEventListener('keydown', touche)
      oublier.current = () => undefined
    }
  }

  return (
    <div
      className={`tapis${rail ? ' a-jeter' : ''}`}
      ref={tapis}
      data-glisse={glisse ? (glisse.dehors ? 'dehors' : 'dedans') : undefined}
      onPointerDown={prendre}
      onClickCapture={(e) => {
        if (!avale.current || !e.isTrusted) return
        e.stopPropagation()
        avale.current = false
      }}
    >
      {children}
      {glisse && (
        <div className="rail-tire" data-dehors={glisse.dehors || undefined} style={{ '--doigt': `${glisse.x}px`, '--haut': `${glisse.y}px`, '--cote': glisse.x < window.innerWidth / 2 ? 1 : -1 } as CSSProperties} aria-hidden="true">
          <Picto id={glisse.piece.piece} sens={glisse.piece.sens} />
          <span>
            {glisse.dehors && <Icone nom="caisse" />}
            {glisse.dehors ? 'Lâche !' : 'Hors du tapis…'}
          </span>
        </div>
      )}
    </div>
  )
}
