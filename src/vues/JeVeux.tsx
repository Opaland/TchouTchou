import { useState, type ReactNode } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { contient, demandables, maximum, pas, type Voulu } from '../domaine/demande'
import { RANGEMENT, type Inventaire } from '../domaine/pieces'
import type { Cause } from '../domaine/solveur'
import { useMagasin } from '../etat/magasin'
import { Picto } from './Picto'
import { typo } from './typo'

/** Le nom de chaque sorte dans une phrase : « 1 tunnel », « 5 tunnels ». */
const SORTES: Record<string, [string, string]> = {
  'droite-240': ['très grande droite', 'très grandes droites'],
  'droite-longue': ['droite longue', 'droites longues'],
  'droite-courte': ['droite courte', 'droites courtes'],
  'droite-108': ['petite droite', 'petites droites'],
  'droite-72': ['très petite droite', 'très petites droites'],
  'droite-54-trous': ['mini-droite à deux creux', 'mini-droites à deux creux'],
  'droite-54-tenons': ['mini-droite à deux boutons', 'mini-droites à deux boutons'],
  'courbe-grande': ['grande courbe', 'grandes courbes'],
  'courbe-petite': ['petite courbe', 'petites courbes'],
  rampe: ['rampe de pont', 'rampes de pont'],
  'pont-arcs': ['petit pont à arcs', 'petits ponts à arcs'],
  tunnel: ['tunnel', 'tunnels'],
  'aiguillage-gauche': ['aiguillage à gauche', 'aiguillages à gauche'],
  'aiguillage-droit': ['aiguillage à droite', 'aiguillages à droite'],
  pilier: ['pilier', 'piliers'],
  'grand-pont': ['grand pont', 'grands ponts'],
  'aiguillage-y': ['Y à un bouton', 'Y à un bouton'],
  'aiguillage-y-boutons': ['Y à deux boutons', 'Y à deux boutons'],
  'plaque-tournante': ['plaque tournante', 'plaques tournantes'],
  'passage-a-niveau': ['passage à niveau', 'passages à niveau'],
  'clochette-brio': ['rail à clochette', 'rails à clochette'],
}

export function combien(id: string, n: number): string {
  const [un, plusieurs] = SORTES[id] ?? [id, id]
  return `${n}\u00a0${n > 1 ? plusieurs : un}`
}

const liste = (voulu: Voulu) => Object.entries(voulu).map(([id, n]) => combien(id, n)).join(', ')

/** Le bouton qui ouvre le panneau reste toujours là : le focus y revient quand un bouton s'en va. */
const OUVRIR = 'bouton-je-veux'
function toutAutoriser() {
  useMagasin.getState().definirVoulu({})
  useMagasin.getState().definirNeufs(false)
  useMagasin.getState().definirGrand(false)
  document.getElementById(OUVRIR)?.focus()
}

/** « Jamais montés » s'enlève depuis le message qui dit que tout est monté : le bouton s'en va, le focus reste ici. */
export function revoirLesMontes() {
  useMagasin.getState().definirNeufs(false)
  document.getElementById(OUVRIR)?.focus()
}

/** Ce que l'écran annonce une fois la recherche finie. La zone reste en place : sinon elle n'est pas lue. */
export function Bilan({ trouvees, demande }: { trouvees: number | null; demande: Voulu }) {
  const exige = Object.keys(demande).length > 0
  const texte =
    trouvees === null ? '' : trouvees === 0 ? 'Rien ne convient.' : `${trouvees} idée${trouvees > 1 ? 's' : ''}${exige ? ' avec votre demande' : ''}.`
  return (
    <p id="bilan" className={exige ? 'bilan' : 'bilan discret-a-l-oeil'} role="status" tabIndex={-1}>
      {texte}
    </p>
  )
}

/** Un rayon du panneau, replié : ouvert d'office s'il porte déjà une demande. */
function Rayon({ nom, voulus, children }: { nom: string; voulus: number; children: ReactNode }) {
  const [ouvert, setOuvert] = useState(voulus > 0)
  return (
    <details className="rayon" open={ouvert} onToggle={(e) => setOuvert(e.currentTarget.open)}>
      <summary>{voulus > 0 ? typo(`${nom} : ${voulus} demandé${voulus > 1 ? 's' : ''}`) : nom}</summary>
      <ul className="pieces" aria-label={nom}>
        {children}
      </ul>
    </details>
  )
}

/** « Je veux… » : la demande en une phrase, et le panneau pour la changer. `demande` est déjà bornée à la caisse. */
/** `children` : ce qui partage la ligne du bouton, « Inventer un circuit ». */
export function JeVeux({ inventaire, cat, demande, children }: { inventaire: Inventaire; cat: Catalogue; demande: Voulu; children?: ReactNode }) {
  const definirVoulu = useMagasin((s) => s.definirVoulu)
  const [ouvert, setOuvert] = useState(false)
  const sortes = demandables(inventaire, cat)
  const posee = Object.keys(demande).length > 0
  const { neufs, definirNeufs, grand, definirGrand } = useMagasin()
  // Rien de monté encore : la question ne se pose pas.
  const desMontes = useMagasin((s) => s.favoris.some((f) => f.monte))
  const sujet = grand ? `le plus grand circuit possible${neufs ? ', jamais monté' : ''}` : neufs && 'un circuit jamais monté'
  const phrase = [sujet, posee && `au moins : ${liste(demande)}`].filter(Boolean).join(', avec ')

  const voirLesIdees = () => {
    setOuvert(false)
    // Une fois le panneau refermé, le bilan est à sa place : on y va, et le clavier y reprend.
    requestAnimationFrame(() => {
      const bilan = document.getElementById('bilan')
      bilan?.scrollIntoView({ block: 'start' })
      bilan?.focus({ preventScroll: true })
    })
  }

  const regler = (id: string, n: number) => {
    const suite = { ...demande }
    if (n > 0) suite[id] = n
    else delete suite[id]
    definirVoulu(suite)
  }

  return (
    <div className="je-veux">
      {/* « Tout autoriser » sur la ligne de ce qu'il défait : dans la rangée du dessous, il poussait « Inventer » et le train plus bas. */}
      {(posee || neufs || grand) && (
        <div className="demande-posee">
          <p>{typo(`Je veux ${phrase}.`)}</p>
          <button type="button" className="bouton" onClick={toutAutoriser}>
            Tout autoriser
          </button>
        </div>
      )}
      <div className="actions">
        <button id={OUVRIR} type="button" className="bouton" aria-expanded={ouvert} aria-controls="panneau-je-veux" onClick={() => setOuvert(!ouvert)}>
          {ouvert ? 'Fermer « Je veux… »' : 'Je veux…'}
        </button>
        {children}
      </div>
      {ouvert && (
        <div id="panneau-je-veux" className="panneau">
          <label className="case">
            <input type="checkbox" checked={grand} onChange={(e) => definirGrand(e.currentTarget.checked)} />
            Le plus grand circuit possible
          </label>
          {(desMontes || neufs) && (
            <label className="case">
              <input type="checkbox" checked={neufs} onChange={(e) => definirNeufs(e.currentTarget.checked)} />
              Seulement des circuits jamais montés
            </label>
          )}
          <p className="note">{typo('Chaque idée contiendra au moins ce que vous choisissez. Le reste de la caisse reste permis.')}</p>
          {RANGEMENT.map((rayon) => {
            const ids = rayon.pieces.filter((id) => sortes.includes(id))
            if (ids.length === 0) return null
            const voulus = ids.reduce((s, id) => s + (demande[id] ?? 0), 0)
            return (
              <Rayon key={rayon.nom} nom={rayon.nom} voulus={voulus}>
                {ids.map((id) => {
                  const nom = cat.get(id)?.nom ?? id
                  const q = demande[id] ?? 0
                  const max = maximum(inventaire, id)
                  // Éteint, un bouton garde le focus : `aria-disabled`, et l'appui ne fait rien.
                  const bouton = (eteint: boolean, n: number) => ({ type: 'button' as const, 'aria-disabled': eteint, onClick: () => !eteint && regler(id, n) })
                  return (
                    <li key={id} className="piece" data-sorte={id}>
                      <Picto id={id} />
                      <span className="nom">
                        {nom}
                        <small>{`${inventaire[id]} dans la caisse`}</small>
                      </span>
                      <span className="compteur">
                        <button {...bouton(q === 0, q - pas(id))} aria-label={`En vouloir une de moins : ${nom}`}>
                          −
                        </button>
                        <output aria-label={`Nombre voulu : ${nom}`}>{q}</output>
                        <button {...bouton(q >= max, q + pas(id))} aria-label={`En vouloir une de plus : ${nom}`}>
                          +
                        </button>
                      </span>
                      <button {...bouton(q >= max, max)} className="bouton toutes" aria-label={`Tout utiliser : ${nom}`}>
                        Tout utiliser
                      </button>
                    </li>
                  )
                })}
              </Rayon>
            )
          })}
          <div className="actions">
            <button type="button" className="bouton principal" onClick={voirLesIdees}>
              Voir les idées
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Sur une carte d'idée : ce qui était demandé, et combien le circuit en a. */
export function Contient({ circuit, cat, demande }: { circuit: Circuit; cat: Catalogue; demande: Voulu }) {
  if (Object.keys(demande).length === 0) return null
  return (
    <p className="contient">
      {Object.entries(demande).map(([id, n]) => (
        <span key={id}>{`${combien(id, contient(circuit, cat, id, n))} ✓`}</span>
      ))}
    </p>
  )
}

/** Aucun circuit ne respecte la demande : le plus proche qu'on sache faire, en ne disant que ce qui change. */
export function RienAvecDemande({ demande, proche, dansLaPiece }: { demande: Voulu; proche: Voulu; dansLaPiece: boolean }) {
  const definirVoulu = useMagasin((s) => s.definirVoulu)
  const trouve = Object.keys(proche).length > 0
  const lieu = dansLaPiece ? ' dans cette pièce' : ''
  const changes = Object.entries(demande).filter(([id, n]) => (proche[id] ?? 0) < n)
  const obtenu = changes.map(([id, n]) => `${combien(id, proche[id] ?? 0)} au lieu de ${n}`).join(', ')
  const avec = changes.filter(([id]) => proche[id]).map(([id]) => combien(id, proche[id]!))
  const sans = changes.filter(([id]) => !proche[id]).map(([id]) => `sans ${SORTES[id]?.[0] ?? id}`)
  const chercher = avec.length > 0 ? [`avec ${avec.join(', ')}`, ...sans].join(', ') : sans.join(', ')
  return (
    <div className="rien">
      <p className="avis">
        {typo(
          `Avec vos rails, je n’ai pas trouvé de circuit${lieu} avec tout ce que vous demandez. ` +
            (trouve ? `Le plus proche : ${obtenu}.` : 'Je n’arrive à placer aucune des pièces demandées.') +
            // Le conseil ne vaut que si c'est bien un tunnel qui manque de place.
            ((proche['tunnel'] ?? 0) < (demande['tunnel'] ?? 0) ? ' Un tunnel se pose sur une droite au sol, à l’écart des autres voies.' : ''),
        )}
      </p>
      <div className="actions">
        {trouve && (
          <button
            type="button"
            className="bouton principal"
            onClick={() => {
              definirVoulu(proche)
              document.getElementById(OUVRIR)?.focus()
            }}
          >
            {typo(`Chercher ${chercher}`)}
          </button>
        )}
        <button type="button" className={trouve ? 'bouton' : 'bouton principal'} onClick={toutAutoriser}>
          Tout autoriser
        </button>
      </div>
    </div>
  )
}

export type Explication = { cause: Cause; proche: Voulu }
