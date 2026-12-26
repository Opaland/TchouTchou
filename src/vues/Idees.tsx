import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { catalogue, indexer, totalVoie } from '../domaine/pieces'
import { diagnostiquer, proposer, type Cause, type OptionsSolveur, type Proposition } from '../domaine/solveur'
import type { Piece } from '../domaine/piece'
import { useMagasin } from '../etat/magasin'
import type { Demande } from '../solveur.worker'
import { Icone } from './Icone'
import { MaPiece } from './MaPiece'
import { Plan2D } from './Plan2D'
import { DansLaPiece, PlanPiece, resumePiece } from './PlanPiece'

export const DIFFICULTES = { 1: 'Facile', 2: 'Moyen', 3: 'Pour les grands' } as const

export function cm(mm: number): string {
  return `${Math.round(mm / 10)} cm`
}

const CAUSES: Record<Cause, string> = {
  caisse: 'Je n’ai pas trouvé de circuit avec ces pièces. Avec 8 grandes courbes, ou 16 petites, il y en a toujours un.',
  taille: 'Aucun circuit ne tient dans cette pièce, même vide : elle est trop petite. Agrandissez-la, ou effacez-la pour ne plus limiter les circuits.',
  meubles: 'Aucun circuit ne passe entre les meubles. Retirez ou déplacez un meuble.',
}

export function Idees() {
  const { inventaire, cotes, piece, propositions, graine, definirPropositions, definirPiece, ouvrir, aller, favoris, basculerFavori } = useMagasin()
  const [edition, setEdition] = useState(false)
  // Pourquoi rien ne tient, et pour quelle pièce on l'a cherché.
  const [cause, setCause] = useState<{ piece: Piece; cause: Cause } | null>(null)
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const ouvrier = useRef<Worker | null>(null)
  const rails = totalVoie(inventaire, cat)

  const chercher = useCallback(
    (nouvelleGraine: number) => {
      const options: OptionsSolveur = { graine: nouvelleGraine, essais: 2500, nombre: 6, largeur: cotes.largeur, piece: piece ?? undefined }
      const demande: Demande = { inventaire, cotes, options }
      const finir = (p: Proposition[]) => definirPropositions(p, nouvelleGraine)
      try {
        ouvrier.current?.terminate()
        const w = new Worker(new URL('../solveur.worker.ts', import.meta.url), { type: 'module' })
        ouvrier.current = w
        w.onmessage = (e: MessageEvent<Proposition[]>) => finir(e.data)
        w.onerror = () => finir(proposer(inventaire, cat, options))
        w.postMessage(demande)
      } catch {
        finir(proposer(inventaire, cat, options))
      }
    },
    [inventaire, cotes, piece, cat, definirPropositions],
  )

  // Tant qu'on dessine la pièce, on ne relance pas la recherche à chaque geste.
  useEffect(() => {
    if (propositions === null && rails > 0 && !edition) chercher(graine)
  }, [propositions, rails, graine, chercher, edition])
  useEffect(() => () => ouvrier.current?.terminate(), [])

  // Rien ne tient dans la pièce : on cherche quoi changer (la pièce, un meuble, ou la caisse).
  const sansIdee = propositions !== null && propositions.length === 0 && !edition
  useEffect(() => {
    if (!sansIdee || !piece) return
    const options: OptionsSolveur = { graine, essais: 800, nombre: 1, largeur: cotes.largeur, piece }
    const finir = (c: Cause) => setCause({ piece, cause: c })
    let w: Worker | null = null
    try {
      w = new Worker(new URL('../solveur.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (e: MessageEvent<Cause>) => finir(e.data)
      w.onerror = () => finir(diagnostiquer(inventaire, cat, options))
      w.postMessage({ inventaire, cotes, options, diagnostic: true } satisfies Demande)
    } catch {
      finir(diagnostiquer(inventaire, cat, options))
    }
    return () => w?.terminate()
  }, [sansIdee, piece, graine, cotes, inventaire, cat])

  if (edition) return <MaPiece fermer={() => setEdition(false)} />

  if (rails === 0) {
    return (
      <section className="page">
        <h1>Idées de circuits</h1>
        <p className="avis">La caisse est vide. Ajoutez vos rails pour recevoir des idées.</p>
        <button type="button" className="bouton principal" onClick={() => aller('rails')}>
          Remplir la caisse
        </button>
      </section>
    )
  }

  return (
    <section className="page">
      <h1>Idées de circuits</h1>
      <p className="chapo">Tous ces circuits se ferment avec les {rails} rails de votre caisse.</p>

      {piece ? (
        <div className="bloc-piece">
          <div className="vignette">
            <PlanPiece piece={piece} titre="Plan de ma pièce" />
          </div>
          <p>
            <strong>Ma pièce</strong>
            <br />
            {resumePiece(piece)}
          </p>
          <button type="button" className="bouton" onClick={() => setEdition(true)}>
            <Icone nom="plan" />
            Modifier ma pièce
          </button>
        </div>
      ) : (
        <div className="bloc-piece">
          <button type="button" className="bouton" onClick={() => setEdition(true)}>
            <Icone nom="plan" />
            Dessiner ma pièce
          </button>
          <p className="note">Pour ne recevoir que des circuits qui y tiennent, meubles compris.</p>
        </div>
      )}

      {propositions === null ? (
        <p className="avis" role="status">On essaie des centaines de circuits…</p>
      ) : propositions.length === 0 ? (
        <div className="avis" role="status">
          {!piece ? (
            <p>{CAUSES.caisse}</p>
          ) : (
            <>
              <p>{cause?.piece === piece ? CAUSES[cause.cause] : 'Aucun circuit ne tient dans cette pièce.'}</p>
              <div className="actions">
                <button type="button" className="bouton" onClick={() => setEdition(true)}>
                  Modifier ma pièce
                </button>
                <button type="button" className="bouton discret" onClick={() => definirPiece(null)}>
                  Effacer la pièce
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        <ul className="idees">
          {propositions.map((p) => {
            const aime = favoris.some((f) => f.circuit.id === p.circuit.id)
            return (
              <li key={p.circuit.id} className="idee">
                <button type="button" className="apercu" onClick={() => ouvrir(p.circuit)} aria-label={`Ouvrir le circuit ${p.etiquette}`}>
                  <Plan2D circuit={p.circuit} cat={cat} largeur={cotes.largeur} titre={`Plan du circuit ${p.etiquette}`} />
                </button>
                <div className="resume">
                  <h2>{p.etiquette}</h2>
                  <p>
                    {p.pieces} pièces, {cm(p.emprise.largeur)} sur {cm(p.emprise.profondeur)}
                  </p>
                  <p className={`niveau n${p.difficulte}`}>{DIFFICULTES[p.difficulte]}</p>
                  {piece && <DansLaPiece compact circuit={p.circuit} cat={cat} piece={piece} largeur={cotes.largeur} />}
                </div>
                <button
                  type="button"
                  className="coeur"
                  aria-pressed={aime}
                  aria-label={`${aime ? 'Ne plus garder' : 'Garder'} le circuit ${p.etiquette}`}
                  onClick={() => basculerFavori(p.circuit)}
                >
                  {aime ? 'Ne plus garder' : 'Garder'}
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <div className="actions">
        <button type="button" className="bouton principal" disabled={propositions === null} onClick={() => definirPropositions(null, graine + 1)}>
          D’autres idées
        </button>
      </div>
    </section>
  )
}
