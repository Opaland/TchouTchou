import { useEffect, useMemo, useRef, useState } from 'react'
import { bilan, caisseAtelier, completer, possibilites, type Bilan, type Geste } from '../domaine/atelier'
import type { Circuit } from '../domaine/circuit'
import { catalogue, indexer } from '../domaine/pieces'
import { NOM_MAX } from '../domaine/sauvegarde'
import { useMagasin } from '../etat/magasin'
import { cm } from './Idees'
import { Icone } from './Icone'
import { Picto } from './Picto'
import { Plan2D } from './Plan2D'

/**
 * Dessin d'un geste. Les courbes sont vues comme depuis le train : la voie
 * part du bas et tourne du côté annoncé, une pointe montre le sens de marche.
 */
function DessinGeste({ geste }: { geste: Geste }) {
  const { piece, sens } = geste.element
  if (!piece.startsWith('courbe')) return <Picto id={piece} sens={sens} />
  const angle = ((piece === 'courbe-grande' ? 72 : 36) * Math.PI) / 180
  const rayon = 36
  const cx = piece === 'courbe-grande' ? 12 : 4
  const bas = 46
  const fin = { x: cx + rayon * Math.cos(angle), y: bas - rayon * Math.sin(angle) }
  const arc = `M${cx + rayon} ${bas}A${rayon} ${rayon} 0 0 0 ${fin.x.toFixed(1)} ${fin.y.toFixed(1)}`
  return (
    <svg className="picto" viewBox="0 0 64 48" aria-hidden="true">
      <g transform={sens === -1 ? 'translate(64 0) scale(-1 1)' : undefined} fill="none">
        <path d={arc} stroke="#a97f3f" strokeWidth={15} />
        <path d={arc} stroke="#e6c88f" strokeWidth={12} />
        <path
          d="M-6 5L0 -5L6 5Z"
          fill="#17251f"
          stroke="#17251f"
          strokeWidth={2}
          strokeLinejoin="round"
          transform={`translate(${fin.x.toFixed(1)} ${fin.y.toFixed(1)}) rotate(${-(angle * 180) / Math.PI})`}
        />
      </g>
    </svg>
  )
}

function phrase(etat: Bilan): string {
  switch (etat.etat) {
    case 'vide':
      return 'Touchez une pièce pour commencer.'
    case 'ferme':
      return 'La boucle est fermée !'
    case 'chevauche':
      return 'Ça se chevauche ici. Retirez la dernière pièce.'
    case 'impossible':
      return 'Une pièce ne tient pas à cette hauteur. Retirez-la.'
    case 'ouvert':
      if (etat.deTravers) return 'Presque ! Le bout arrive de travers.'
      return `Encore ${cm(etat.distance)} pour fermer la boucle.${etat.enHaut ? ' La voie est en haut.' : ''}`
  }
}

/** L'atelier : on pose les rails un par un, et la boucle se dessine en direct. */
export function Atelier() {
  const { cotes, inventaire, brouillon, brouillonAvant, ouvert, poser, retirer, effacerBrouillon, reprendreBrouillon, nommerBrouillon, garderBrouillon, fermerAtelier } =
    useMagasin()
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const elements = useMemo(() => brouillon?.elements ?? [], [brouillon])
  const caisse = useMemo(() => caisseAtelier(inventaire, cat), [inventaire, cat])
  const choix = useMemo(() => possibilites(elements, caisse.inventaire, cat, caisse.illimitee), [elements, caisse, cat])
  const etat = useMemo(() => bilan(elements, cat, cotes.largeur), [elements, cat, cotes.largeur])
  // Ce que « Finir tout seul » a répondu ; s'efface au geste suivant.
  const [reponse, setReponse] = useState<{ texte: string; echec: boolean } | null>(null)
  const [cherche, setCherche] = useState(false)
  const minuterie = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(minuterie.current), [])

  // Boucle fermée : la palette laisse la place au nom ; au clavier, on arrive sur « Garder ».
  const garder = useRef<HTMLButtonElement>(null)
  const etaitFerme = useRef(etat.etat === 'ferme')
  useEffect(() => {
    const ferme = etat.etat === 'ferme'
    if (ferme && !etaitFerme.current) garder.current?.focus({ preventScroll: true })
    etaitFerme.current = ferme
  }, [etat.etat])

  const circuit: Circuit = useMemo(() => ({ id: 'atelier', nom: 'atelier', elements }), [elements])
  const n = elements.length
  const ferme = etat.etat === 'ferme'

  const agir = (geste: () => void) => {
    setReponse(null)
    geste()
  }
  const finir = () => {
    setReponse(null)
    setCherche(true)
    // Le temps de peindre « Je cherche… » avant de lancer le calcul.
    minuterie.current = window.setTimeout(() => {
      const suite = completer(elements, caisse.inventaire, cat, { largeur: cotes.largeur })
      setCherche(false)
      if (suite && suite.length > 0) {
        poser(suite)
        setReponse({ texte: `J’ai ajouté ${suite.length} ${suite.length > 1 ? 'pièces' : 'pièce'}.`, echec: false })
      } else if (!suite) {
        setReponse({
          texte: n === 0 ? 'Je n’y arrive pas : il manque des courbes dans la caisse.' : 'Je n’y arrive pas d’ici : retirez une ou deux pièces.',
          echec: true,
        })
      }
    }, 30)
  }

  return (
    <section className="page atelier">
      <div className="entete">
        <button type="button" className="retour" onClick={fermerAtelier}>
          <Icone nom="retour" />
          {ouvert ? 'Retour au circuit' : 'Sortir de l’atelier'}
        </button>
        <h1>L’atelier</h1>
      </div>

      <p className={`avis etat ${ferme ? 'bravo' : etat.etat === 'chevauche' || etat.etat === 'impossible' || reponse?.echec ? 'alerte' : ''}`} role="status" data-etat={etat.etat}>
        <strong>{cherche ? 'Je cherche…' : phrase(etat)}</strong>
        {reponse && !cherche && <span> {reponse.texte}</span>}
        {n > 0 && !cherche && !reponse && (
          <span className="compte">
            {' '}
            {n} {n > 1 ? 'pièces posées' : 'pièce posée'}.
          </span>
        )}
      </p>

      <div className="tapis">
        <Plan2D
          circuit={circuit}
          cat={cat}
          largeur={cotes.largeur}
          titre={`Plan du circuit en construction, ${n} ${n > 1 ? 'pièces' : 'pièce'}`}
          etape={n > 0 && !ferme ? n - 1 : undefined}
          atelier={{ ici: etat.etat === 'chevauche' ? etat.ou : undefined }}
        />
      </div>

      {ferme ? (
        <form
          className="garder"
          onSubmit={(e) => {
            e.preventDefault()
            garderBrouillon()
          }}
        >
          <label>
            <span>Son nom</span>
            <input
              type="text"
              value={brouillon?.nom ?? ''}
              maxLength={NOM_MAX}
              placeholder="Mon circuit"
              autoComplete="off"
              enterKeyHint="done"
              onChange={(e) => nommerBrouillon(e.target.value)}
            />
          </label>
          <button type="submit" className="bouton principal" ref={garder}>
            <Icone nom="coeur" />
            Garder ce circuit
          </button>
        </form>
      ) : (
        <div className="palette" role="group" aria-label="Pièces à poser">
          {choix.map((c) => (
            <button
              key={c.geste.cle}
              type="button"
              className="geste"
              // Éteint sans `disabled` : au clavier, le bouton qu'on vient d'épuiser garde le focus.
              aria-disabled={!c.possible || cherche}
              aria-label={`${c.geste.nom}${c.reste === null ? '' : `, il en reste ${c.reste}`}${c.raison ? `. ${c.raison}` : ''}`}
              onClick={() => {
                if (c.possible && !cherche) agir(() => poser([c.element]))
              }}
            >
              <DessinGeste geste={c.geste} />
              {c.reste !== null && (
                <span className="reste" aria-hidden="true">
                  {c.reste}
                </span>
              )}
              <span className="quoi">{c.raison ?? c.geste.court}</span>
            </button>
          ))}
        </div>
      )}

      {caisse.illimitee && !ferme && <p className="note">La caisse n’est pas remplie : toutes les pièces sont permises.</p>}

      <div className="actions outils">
        <button type="button" className="bouton" disabled={n === 0 || cherche} onClick={() => agir(retirer)}>
          <Icone nom="retirer" />
          Retirer la dernière pièce
        </button>
        {!ferme && (
          <button type="button" className="bouton" disabled={cherche} onClick={finir}>
            <Icone nom="baguette" />
            Finir tout seul
          </button>
        )}
        <button type="button" className="bouton discret" disabled={n === 0 || cherche} onClick={() => agir(effacerBrouillon)}>
          <Icone nom="poubelle" />
          Tout effacer
        </button>
      </div>
      {brouillonAvant && (
        <p className="avis annulation" role="status">
          Le circuit d’avant est mis de côté.
          <button type="button" className="bouton" onClick={() => agir(reprendreBrouillon)}>
            Le reprendre
          </button>
        </p>
      )}
    </section>
  )
}
