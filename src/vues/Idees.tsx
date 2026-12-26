import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Catalogue } from '../domaine/circuit'
import { catalogue, indexer, totalVoie } from '../domaine/pieces'
import { diagnostiquer, proposer, type Cause, type OptionsSolveur, type Proposition } from '../domaine/solveur'
import type { Piece } from '../domaine/piece'
import { useMagasin } from '../etat/magasin'
import type { Demande } from '../solveur.worker'
import { BoutonInventer } from './BoutonInventer'
import { Icone } from './Icone'
import { MaPiece } from './MaPiece'
import { Plan2D } from './Plan2D'
import { DansLaPiece, PlanPiece, resumePiece, taille, usePose } from './PlanPiece'

export const DIFFICULTES = { 1: 'Facile', 2: 'Moyen', 3: 'Pour les grands' } as const

export function cm(mm: number): string {
  return `${Math.round(mm / 10)} cm`
}

const CAUSES: Record<Cause, string> = {
  caisse: 'Je n’ai pas trouvé de circuit avec ces pièces. Avec 8 grandes courbes, ou 16 petites, il y en a toujours un.',
  taille: 'Aucun circuit ne tient dans cette pièce, même vide : elle est trop petite. Agrandissez-la, ou effacez-la pour ne plus limiter les circuits.',
  meubles: 'Aucun circuit ne passe entre les meubles. Retirez ou déplacez un meuble.',
}

/** La carte d'une idée. Dans une pièce dessinée, elle donne la place que prend le circuit une fois posé. */
function Idee({ p, cat, piece, largeur }: { p: Proposition; cat: Catalogue; piece: Piece | null; largeur: number }) {
  const { favoris, basculerFavori, ouvrir } = useMagasin()
  const { place } = usePose(p.circuit, cat, piece, largeur)
  const aime = favoris.some((f) => f.circuit.id === p.circuit.id)
  return (
    <li className="idee">
      <button type="button" className="apercu" onClick={() => ouvrir(p.circuit)} aria-label={`Ouvrir le circuit ${p.etiquette}`}>
        <Plan2D circuit={p.circuit} cat={cat} largeur={largeur} titre={`Plan du circuit ${p.etiquette}`} />
      </button>
      <div className="resume">
        <h2>{p.etiquette}</h2>
        <p className="mesures-idee">
          {p.pieces} pièces, {place ? `${taille(place.largeur, place.profondeur)} une fois posé` : `${cm(p.emprise.largeur)} sur ${cm(p.emprise.profondeur)}`}
        </p>
        <p className={`niveau n${p.difficulte}`}>{DIFFICULTES[p.difficulte]}</p>
        {piece && <DansLaPiece compact circuit={p.circuit} cat={cat} piece={piece} largeur={largeur} />}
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
}

export function Idees() {
  const { inventaire, cotes, piece, pieceAvant, propositions, graine, definirPropositions, definirPiece, remettrePiece, aller } = useMagasin()
  const [edition, setEdition] = useState(false)
  const titre = useRef<HTMLHeadingElement>(null)
  const ouvrier = useRef<Worker | null>(null)
  const fermer = () => {
    setEdition(false)
    // On retrouve les idées par le haut, titre à l'écran, et le clavier y reprend.
    requestAnimationFrame(() => {
      window.scrollTo(0, 0)
      titre.current?.focus({ preventScroll: true })
    })
  }
  /** Ouvre « Ma pièce ». La recherche en cours vaut pour la pièce d'avant : on l'arrête, elle repartira au retour. */
  const editer = () => {
    ouvrier.current?.terminate()
    ouvrier.current = null
    setEdition(true)
  }
  // Pourquoi rien ne tient, et pour quelle pièce on l'a cherché.
  const [cause, setCause] = useState<{ piece: Piece; cause: Cause } | null>(null)
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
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

  if (edition) return <MaPiece fermer={fermer} />

  if (rails === 0) {
    return (
      <section className="page">
        <h1>Idées de circuits</h1>
        <p className="avis">La caisse est vide. Ajoutez vos rails pour recevoir des idées.</p>
        <div className="actions">
          <button type="button" className="bouton principal" onClick={() => aller('rails')}>
            Remplir la caisse
          </button>
          <BoutonInventer />
        </div>
      </section>
    )
  }

  // Rien ne tient : tant qu'on ne sait pas pourquoi, on cherche encore, sans phrase provisoire.
  const pourquoi: Cause | null = !sansIdee ? null : !piece ? 'caisse' : cause?.piece === piece ? cause.cause : null
  const cherche = propositions === null || (sansIdee && pourquoi === null)

  return (
    <section className="page">
      <h1 ref={titre} tabIndex={-1}>
        Idées de circuits
      </h1>
      <p className="chapo">Tous ces circuits se ferment avec les {rails} rails de votre caisse.</p>
      {/* En tête : on n'a pas à défiler toutes les idées pour inventer le sien. */}
      <div className="actions entree-atelier">
        <BoutonInventer />
      </div>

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
          {/* Quand rien ne tient, « Modifier ma pièce » est l'action du message : pas deux fois le même bouton. */}
          {!(pourquoi && pourquoi !== 'caisse') && (
            <button type="button" className="bouton" onClick={editer}>
              <Icone nom="plan" />
              Modifier ma pièce
            </button>
          )}
        </div>
      ) : (
        <div className="bloc-piece">
          <button type="button" className="bouton" onClick={editer}>
            <Icone nom="plan" />
            Dessiner ma pièce
          </button>
          {pieceAvant ? (
            <button type="button" className="bouton" onClick={remettrePiece}>
              Remettre la pièce effacée
            </button>
          ) : (
            <p className="note">Pour ne recevoir que des circuits qui y tiennent, meubles compris.</p>
          )}
        </div>
      )}

      {cherche ? (
        <div className="avis attente" role="status">
          <span className="va-et-vient" aria-hidden="true">
            <Icone nom="locomotive" />
          </span>
          <p>On essaie des centaines de circuits…</p>
        </div>
      ) : pourquoi ? (
        <div className="rien">
          <p className="avis" role="status">
            {CAUSES[pourquoi]}
          </p>
          {piece && (
            <div className="actions">
              {pourquoi === 'caisse' ? (
                <button type="button" className="bouton principal" onClick={() => aller('rails')}>
                  <Icone nom="caisse" />
                  Voir mes rails
                </button>
              ) : (
                <>
                  <button type="button" className="bouton principal" onClick={editer}>
                    <Icone nom="plan" />
                    Modifier ma pièce
                  </button>
                  <button type="button" className="bouton discret" onClick={() => definirPiece(null)}>
                    Effacer la pièce
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <ul className="idees">
          {(propositions ?? []).map((p) => (
            <Idee key={p.circuit.id} p={p} cat={cat} piece={piece} largeur={cotes.largeur} />
          ))}
        </ul>
      )}

      {/* Dans une pièce où rien ne tient, un autre tirage ne changerait rien : on ne le propose pas. */}
      {!(piece && sansIdee) && (
        <div className="actions">
          <button type="button" className="bouton principal" disabled={propositions === null} onClick={() => definirPropositions(null, graine + 1)}>
            D’autres idées
          </button>
        </div>
      )}
    </section>
  )
}
