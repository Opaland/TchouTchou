import { useEffect, useRef, useState, type MouseEvent } from 'react'
import type { Catalogue, Circuit, Element } from '../domaine/circuit'
import { trouver } from '../domaine/montes'
import type { Piece } from '../domaine/piece'
import type { Cotes, Inventaire } from '../domaine/pieces'
import { proposer, signature, type OptionsSolveur, type Proposition } from '../domaine/solveur'
import { estA } from '../domaine/profils'
import { useMagasin } from '../etat/magasin'
import type { Demande, Reponse } from '../solveur.worker'
import { useDeuxGestes } from './appui'
import { Icone } from './Icone'
import { BOITE_PLEINE } from './Monte'
import { PlaceAuSol } from './PlanPiece'
import { Plan2D } from './Plan2D'
import { typo } from './typo'

/** Une recherche déjà faite, et ce pour quoi elle vaut. `trouve` nul : rien trouvé. */
export interface DejaTrouve {
  cle: string
  trouve: Proposition | null
}

interface Reste {
  /** Le circuit de la fiche : on en cherche un autre. */
  premier: Circuit
  /** Le même avant l'échange de ses rails, et ces rails : de quoi le rouvrir tel qu'on l'a laissé. */
  origine: Circuit
  adapte: Element[] | null
  reste: Inventaire
  cat: Catalogue
  cotes: Cotes
  piece: Piece | null
  /** La fiche retient la dernière recherche : cet écran-ci se démonte quand « Ma pièce » s'ouvre. */
  deja: DejaTrouve | null
  retenir: (deja: DejaTrouve) => void
}

/**
 * « Un deuxième circuit avec le reste » : le moteur cherche avec les seuls rails que le premier
 * laisse dans la caisse, pour monter les deux à la fois. À remonter (`key`) quand le reste change.
 */
export function DeuxiemeCircuit({ premier, origine, adapte, reste, cat, cotes, piece, deja, retenir }: Reste) {
  const { ecartes, favoris, basculerFavori, ouvrirDeuxieme, marquage, profil, profils } = useMagasin()
  // Ce pour quoi le deuxième vaut : si la caisse a changé entre-temps, il est à chercher de nouveau.
  const cle = JSON.stringify([signature(premier), reste, cotes, piece])
  // De retour du deuxième circuit : il est là, tel qu'on l'avait trouvé.
  const [revenu] = useState(() => {
    const { paire } = useMagasin.getState()
    return paire?.revenu && paire.reste === cle ? paire.trouve : null
  })
  // `undefined` : pas demandé ; `null` : rien trouvé.
  const [trouve, setTrouve] = useState<Proposition | null | undefined>(revenu ?? (deja?.cle === cle ? deja.trouve : undefined))
  const [cherche, setCherche] = useState(false)
  const ouvrier = useRef<Worker | null>(null)
  useEffect(() => () => ouvrier.current?.terminate(), [])
  const versLui = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!revenu) return
    versLui.current?.focus({ preventScroll: true })
    // Après l'application, qui ouvre chaque écran par le haut.
    const image = requestAnimationFrame(() => versLui.current?.scrollIntoView({ block: 'center' }))
    return () => cancelAnimationFrame(image)
  }, [revenu])

  // Le bouton qui cherchait s'efface quand la réponse arrive : le focus qu'il avait va au titre du circuit trouvé.
  // Au doigt, la page ne bouge pas ; au clavier, on voit où l'on est.
  const chercheur = useRef<HTMLButtonElement>(null)
  const auClavier = useRef(false)
  const titre = useRef<HTMLHeadingElement>(null)
  const versTitre = useRef(false)
  useEffect(() => {
    if (!trouve || !versTitre.current) return
    versTitre.current = false
    titre.current?.focus({ preventScroll: true })
    if (auClavier.current) titre.current?.scrollIntoView({ block: 'nearest' })
  }, [trouve])

  const chercher = (e: MouseEvent) => {
    if (cherche) return
    auClavier.current = e.detail === 0
    setCherche(true)
    const options: OptionsSolveur = { graine: 1, essais: 2500, nombre: 1, largeur: cotes.largeur, piece: piece ?? undefined, ecartes: ecartes.map(signature),
      // Le tracé de la fiche ne revient que s'il n'y en a pas d'autre.
      dejaVus: [signature(premier)] }
    const finir = (p: Proposition[]) => {
      ouvrier.current?.terminate()
      ouvrier.current = null
      versTitre.current = document.activeElement === chercheur.current
      setTrouve(p[0] ?? null)
      retenir({ cle, trouve: p[0] ?? null })
      setCherche(false)
    }
    const secours = () => finir(proposer(reste, cat, options))
    try {
      const w = new Worker(new URL('../solveur.worker.ts', import.meta.url), { type: 'module' })
      ouvrier.current = w
      w.onmessage = (e: MessageEvent<Reponse>) => finir(e.data.resultat as Proposition[])
      w.onerror = secours
      w.postMessage({ numero: 0, inventaire: reste, cotes, options } satisfies Demande)
    } catch {
      secours()
    }
  }

  const second: Circuit | null = trouve?.circuit ?? null
  const connu = second ? trouver(favoris, second) : undefined
  const garde = connu && estA(connu, profil, profils) ? connu : undefined
  const coeur = useDeuxGestes(Boolean(garde))
  // Le même tracé une deuxième fois : le garder ou l'ouvrir, c'est le circuit de la fiche, dont les boutons sont plus bas.
  const jumeau = second !== null && signature(second) === signature(premier)
  return (
    <div className="deuxieme">
      {!trouve && (
        <button ref={chercheur} type="button" className="bouton" aria-disabled={cherche || undefined} onClick={chercher}>
          <Icone nom="rouler" />
          Un deuxième circuit avec le reste
        </button>
      )}
      <p className="note" role="status">
        {cherche ? 'On cherche avec les rails qui restent…' : trouve === null ? typo('Avec ce qui reste, je ne trouve pas de deuxième circuit.') : trouve ? typo('Voici un deuxième circuit, fait avec les rails qui restent.') : ''}
      </p>
      {trouve && second && (
        <div className="second">
          <div className="tapis">
            <Plan2D circuit={second} cat={cat} largeur={cotes.largeur} titre={`Plan du deuxième circuit : ${trouve.etiquette}`} vignette />
          </div>
          <h3 ref={titre} tabIndex={-1}>{typo(trouve.etiquette)}</h3>
          <p>
            {trouve.rails} rails, <PlaceAuSol circuit={second} cat={cat} largeur={cotes.largeur} /> au sol.
          </p>
          <p className="note">{typo('La place pour les deux côte à côte n’est pas vérifiée.')}</p>
          {jumeau ? (
            <p>{typo('C’est le même tracé : vos rails suffisent pour le monter deux fois.')}</p>
          ) : (
            <div className="actions">
              <button type="button" className="bouton" aria-pressed={Boolean(garde)} {...coeur.props} onClick={(e) => coeur.appuyer(e, () => basculerFavori(garde?.circuit ?? second))}>
                <Icone nom="coeur" />
                {garde ? (coeur.arme ? 'Oui, retirer le deuxième' : 'Ne plus garder le deuxième') : 'Garder le deuxième'}
              </button>
              <button ref={versLui} type="button" className="bouton" onClick={() => ouvrirDeuxieme({ premier: origine, adapte, trouve, reste: cle })}>
                Ouvrir le deuxième circuit
              </button>
            </div>
          )}
          <p className="plein" role="status">
            {marquage?.sens === 'plein' && marquage.id === second.id ? BOITE_PLEINE : ''}
          </p>
        </div>
      )}
    </div>
  )
}
