import { useEffect, useMemo, useState } from 'react'
import { aEcarter } from '../domaine/montes'
import { emprise } from '../domaine/circuit'
import type { Piece } from '../domaine/piece'
import { additionner, catalogue, indexer, longueurAffichee, type Cotes, type Inventaire } from '../domaine/pieces'
import { renfort, type Renfort } from '../domaine/renfort'
import { signature, type Proposition } from '../domaine/solveur'
import { useMagasin } from '../etat/magasin'
import type { Demande, Reponse } from '../solveur.worker'
import { Icone } from './Icone'
import { taille as direTaille } from './PlanPiece'
import { combien } from './JeVeux'
import { Picto } from './Picto'
import { Plan2D } from './Plan2D'
import { typo } from './typo'

/**
 * La caisse a presque tout donné : quelles pièces, deux au plus, ouvriraient de nouveaux
 * circuits, avec un exemple. Si rien n'y change, on ne dit rien.
 */
export function AvecDeuxDePlus({ inventaire, cotes, piece, apresAjout }: { inventaire: Inventaire; cotes: Cotes; piece: Piece | null; apresAjout: (pieces: string, exemple: Proposition) => void }) {
  const { ouvrir, ajouter } = useMagasin()
  const [trouve, setTrouve] = useState<Renfort | null | 'cherche'>('cherche')
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  useEffect(() => {
    const { dejaVus, recentes, favoris, ecartes, montesRetires } = useMagasin.getState()
    const options = { essais: 800, largeur: cotes.largeur, piece: piece ?? undefined, dejaVus: aEcarter(dejaVus, favoris, montesRetires), recentes, ecartes: ecartes.map(signature) }
    const secours = () => setTrouve(renfort(inventaire, cat, options))
    let w: Worker | null = null
    try {
      w = new Worker(new URL('../solveur.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (e: MessageEvent<Reponse>) => setTrouve(e.data.resultat as Renfort | null)
      w.onerror = secours
      w.postMessage({ numero: 0, inventaire, cotes, options: { ...options, graine: 1, nombre: 1 }, renfort: true } satisfies Demande)
    } catch {
      secours()
    }
    return () => w?.terminate()
  }, [inventaire, cotes, piece, cat])

  if (trouve === 'cherche') {
    const attente = 'Je cherche quelles pièces de plus ouvriraient de nouveaux circuits…'
    return (
      <>
        <p className="cache" role="status">
          {attente}
        </p>
        <p className="note-attente" aria-hidden="true">
          {attente}
        </p>
      </>
    )
  }
  if (!trouve) return null
  const pieces = Object.entries(trouve.ajout).map(([id, n]) => combien(id, n)).join(' et ')
  const { circuit, etiquette } = trouve.exemple
  const avec = additionner(inventaire, trouve.ajout)
  const taille = emprise(circuit, cat, cotes.largeur)
  // Deux droites ne diffèrent que par la longueur du trait : on l'écrit, comme dans « Mes rails ».
  const droites = Object.keys(trouve.ajout).flatMap((id) => {
    const p = cat.get(id)!
    const longueur = p.genre === 'droite' ? longueurAffichee(p) : null
    return longueur ? [{ id, nom: p.nom, longueur: typo(longueur) }] : []
  })
  return (
    <>
    {/* Le résultat arrive après coup : la zone, déjà là pendant la recherche, l'annonce. */}
    <p className="cache" role="status">
      {typo(`Avec ${pieces} de plus : ${trouve.nouveaux > 1 ? `au moins ${trouve.nouveaux} circuits nouveaux` : 'un circuit nouveau'}.`)}
    </p>
    <section className="renfort" data-carte={circuit.id} aria-labelledby="titre-renfort">
      {/* Le titre et les pièces d'abord : c'est une suggestion, pas une idée de plus. */}
      <div className="tete">
        <h2 id="titre-renfort">{typo(`Avec ${pieces} de plus`)}</h2>
        {/* Une image par pièce à trouver : de quoi la chercher sans lire. */}
        <div className="en-plus" aria-hidden="true">
          <span className="signe">+</span>
          {Object.entries(trouve.ajout).flatMap(([id, n]) => {
            const droite = droites.find((d) => d.id === id)
            return Array.from({ length: n }, (_, i) => (
              <span key={`${id}${i}`} className="trouvaille">
                <Picto id={id} />
                {droite && <span className="longueur">{droite.longueur}</span>}
              </span>
            ))
          })}
        </div>
        {/* Les images sont tues à la lecture vocale : les longueurs y sont dites une fois, avec le nom. */}
        {droites.length > 0 && <p className="cache">{droites.map((d) => typo(`${d.nom} : ${d.longueur}.`)).join(' ')}</p>}
      </div>
      {/* Le plan se touche, comme celui de toutes les cartes ; au clavier, « Voir ce circuit » suffit. */}
      <button type="button" className="apercu" tabIndex={-1} aria-hidden="true" onClick={() => ouvrir(circuit)}>
        <Plan2D circuit={circuit} cat={cat} largeur={cotes.largeur} titre={`Plan du circuit ${etiquette}`} vignette caisse={avec} />
      </button>
      <div className="resume">
        <p>{typo(trouve.nouveaux > 1 ? `Au moins ${trouve.nouveaux} circuits nouveaux. En voici un, de ${direTaille(taille.largeur, taille.profondeur)}.` : 'Ce circuit nouveau devient possible.')}</p>
        <div className="actions">
          <button type="button" className="bouton" onClick={() => ouvrir(circuit)}>
            <Icone nom="plan" />
            Voir ce circuit
          </button>
          <button
            type="button"
            className="bouton"
            onClick={() => {
              ajouter(trouve.ajout)
              apresAjout(pieces, trouve.exemple)
            }}
          >
            <Icone nom="caisse" />
            Je les ai : les ajouter
          </button>
        </div>
      </div>
    </section>
    </>
  )
}
