import qrcode from 'qrcode-generator'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { Circuit } from '../domaine/circuit'
import { versFragment } from '../domaine/partage'
import { typo } from './typo'

/** L'adresse de l'application suivie de ce fragment, et son QR code en SVG (`null` si elle est trop longue pour un code). */
export function useLien(fragment: string): { lien: string; qr: string | null } {
  const lien = `${window.location.origin}${window.location.pathname}${fragment}`
  const qr = useMemo(() => {
    try {
      const q = qrcode(0, 'L')
      q.addData(lien)
      q.make()
      return q.createSvgTag({ cellSize: 4, margin: 4, scalable: true })
    } catch {
      return null
    }
  }, [lien])
  return { lien, qr }
}

/** L'adresse qui rouvre le circuit, et son QR code. */
export const useLienCircuit = (circuit: Circuit) => useLien(versFragment(circuit))

/** Lien et QR code pour rouvrir le circuit sur un autre appareil. */
export function Partage({ circuit }: { circuit: Circuit }) {
  return <Envoi fragment={versFragment(circuit)} titre={circuit.nom} bouton="Envoyer ce circuit sur un autre appareil" code="QR code du circuit" />
}

/** Un lien à envoyer, et son QR code, derrière un bouton qui se déplie. `titre` : ce que montre la feuille de partage du téléphone. */
export function Envoi({ fragment, titre, bouton, code: nomDuCode, children }: { fragment: string; titre: string; bouton: string; code: string; children?: ReactNode }) {
  const [etat, setEtat] = useState<'' | 'copie' | 'echec'>('')
  const { lien, qr } = useLien(fragment)
  const code = useRef<HTMLDivElement>(null)

  const envoyer = async () => {
    try {
      if (navigator.share) await navigator.share({ title: `TchouTchou : ${titre}`, url: lien })
      else {
        await navigator.clipboard.writeText(lien)
        setEtat('copie')
      }
    } catch (e) {
      // L'annulation du partage par la personne n'est pas une erreur.
      if (!(e instanceof DOMException && e.name === 'AbortError')) setEtat('echec')
    }
  }

  return (
    <details
      className="partage"
      // Tout en bas de la fiche, ce qui se déplie s'ouvrait sous le bas de l'écran : il y monte, le code d'abord quand l'écran est bas.
      onToggle={(e) => {
        if (!e.currentTarget.open) return
        e.currentTarget.scrollIntoView({ block: 'nearest' })
        code.current?.scrollIntoView({ block: 'nearest' })
      }}
    >
      <summary className="bouton">{bouton}</summary>
      <p>Visez ce code avec l’appareil photo d’un téléphone, ou envoyez le lien.</p>
      {children}
      {qr && <div ref={code} className="qr" role="img" aria-label={nomDuCode} dangerouslySetInnerHTML={{ __html: qr }} />}
      <button type="button" className="bouton" onClick={envoyer}>
        Envoyer le lien
      </button>
      {etat === 'copie' && <p role="status">Lien copié.</p>}
      {etat === 'echec' && (
        <p role="status" className="lien">
          {typo('Le lien n’a pas pu être copié. Le voici :')} {lien}
        </p>
      )}
    </details>
  )
}
