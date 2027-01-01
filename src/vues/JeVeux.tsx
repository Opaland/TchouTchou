import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import { borner, contient, demandables, maximum, pas, reduites, type Voulu } from '../domaine/demande'
import { PAIRES } from '../domaine/equivalences'
import { AIGUILLAGES, garagePossible } from '../domaine/garage'
import { catalogue, indexer, RANGEMENT, type Inventaire } from '../domaine/pieces'
import type { Explication } from '../domaine/solveur'
import { bornes, davantage, moins, TAILLE_MIN, tailleMax } from '../domaine/taille'
import { totalUtile } from '../domaine/couverture'
import { useJeuTranquille } from '../etat/jeuTranquille'
import { useMagasin } from '../etat/magasin'
import { Icone } from './Icone'
import { Picto } from './Picto'
import '../styles/idees-bas.css'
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

/**
 * « 1 tunnel et 2 piliers » : ce qui accompagne les rails d'un circuit, ou rien. Avec une `caisse` qui n'a ni tunnel ni
 * pilier, l'un ou l'autre fera l'affaire : on ne réclame pas un pilier à qui cherche aussi bien un tunnel (issue 921).
 */
export function direAvecLeRail(besoin: Inventaire, caisse?: Inventaire): string {
  if (caisse && auChoix(besoin, caisse)) {
    const n = besoin['pilier']!
    return n > 1 ? `${n}\u00a0tunnels ou piliers` : '1\u00a0tunnel ou 1\u00a0pilier'
  }
  return ['tunnel', 'pilier'].flatMap((id) => ((besoin[id] ?? 0) > 0 ? [combien(id, besoin[id]!)] : [])).join(' et ')
}

/** Le pont se pose sur un tunnel ou sur un pilier, et la caisse n'a ni l'un ni l'autre. */
export function auChoix(besoin: Inventaire, caisse: Inventaire): boolean {
  return (besoin['pilier'] ?? 0) > 0 && !besoin['tunnel'] && !caisse['pilier'] && !caisse['tunnel']
}

function toutAutoriser() {
  useMagasin.getState().definirVoulu({})
  useMagasin.getState().definirNeufs(false)
  useMagasin.getState().definirGrand(false)
  useMagasin.getState().definirGarage(false)
  useMagasin.getState().definirTaille(null)
  document.getElementById(OUVRIR)?.focus()
}

/** « Jamais montés » s'enlève depuis le message qui dit que tout est monté : le bouton s'en va, le focus reste ici. */
export function revoirLesMontes() {
  useMagasin.getState().definirNeufs(false)
  document.getElementById(OUVRIR)?.focus()
}

/** Ce que l'écran annonce une fois la recherche finie. La zone reste en place : sinon elle n'est pas lue. */
export function Bilan({ trouvees, demande, taille }: { trouvees: number | null; demande: Voulu; taille: number | null }) {
  const exige = Object.keys(demande).length > 0 || taille !== null
  const texte =
    trouvees === null ? '' : trouvees === 0 ? 'Rien ne convient.' : `${trouvees} idée${trouvees > 1 ? 's' : ''}${exige ? ' avec votre demande' : ''}.`
  return (
    <p id="bilan" className={exige ? 'bilan' : 'bilan discret-a-l-oeil'} role="status" tabIndex={-1}>
      {texte}
    </p>
  )
}

/**
 * La caisse ou les mesures ont changé, et la demande n'y tient plus : elle est ramenée à ce qui se peut, et on le dit.
 * Gardée telle quelle et seulement bornée à l'affichage, elle disparaissait sans un mot, puis revenait filtrer les
 * idées le jour où la pièce rentrait dans la caisse (issues 381 et 411). Caisse vide comprise.
 */
export function DemandeAjustee({ demande }: { demande: Voulu }) {
  const { voulu, ajustement, ajusterVoulu, rendreVoulu, inventaire, cotes } = useMagasin()
  // La pièce est revenue pendant que l'avis est encore là (un « − » puis un « + » dans une autre fenêtre) : la demande aussi.
  const retrouvee = useMemo(() => {
    if (!ajustement || ajustement.apres !== voulu) return false
    return reduites(ajustement.avant, borner(ajustement.avant, inventaire, indexer(catalogue(cotes)))).length === 0
  }, [ajustement, voulu, inventaire, cotes])
  useEffect(() => {
    if (reduites(voulu, demande).length > 0) ajusterVoulu(demande)
    else if (retrouvee) rendreVoulu()
  }, [voulu, demande, ajusterVoulu, retrouvee, rendreVoulu])
  const change = reduites(ajustement?.avant ?? {}, ajustement?.apres ?? {}).filter(({ id }) => SORTES[id])
  const quoi = change.map(({ id, avant, reste }) => (reste > 0 ? `${combien(id, reste)} au lieu de ${avant}` : `sans ${SORTES[id]![0]}`)).join(', ')
  // Ce qui a baissé est encore dans la caisse : ce sont les mesures qui l'écartent.
  const parLesMesures = change.every(({ id, avant }) => maximum(inventaire, id) >= avant)
  const texte =
    quoi === '' ? ''
    : Object.keys(inventaire).length === 0 ? 'La caisse est vide : « Je veux… » ne demande plus rien.'
    : `J’ai ajusté « Je veux… » à vos ${parLesMesures ? 'mesures' : 'rails'} : ${quoi}.`
  // La zone reste en place : un lecteur d'écran n'annonce que ce qui change dedans.
  return (
    <div role="status" className={texte ? undefined : 'cache'}>
      {texte && <p className="avis demande-ajustee">{typo(texte)}</p>}
    </div>
  )
}

/** Un rayon du panneau, replié : ouvert d'office s'il porte déjà une demande. Son titre nomme chaque sorte demandée, sans les additionner. */
function Rayon({ nom, voulu, children }: { nom: string; voulu: Voulu; children: ReactNode }) {
  const [ouvert, setOuvert] = useState(Object.keys(voulu).length > 0)
  return (
    <details className="rayon" open={ouvert} onToggle={(e) => setOuvert(e.currentTarget.open)}>
      {/* Ouvert, les nombres sont dessous : le titre ne les répète pas (issue 884). */}
      <summary>{typo([nom, !ouvert && liste(voulu)].filter(Boolean).join(' : '))}</summary>
      <ul className="pieces" aria-label={nom}>
        {children}
      </ul>
    </details>
  )
}

/** « environ 30 rails, de 27 à 33 » : l'écart accepté se dit avec le nombre. `max` : ce que la caisse permet, voir `tailleMax`. */
function direTaille(taille: number, max: number): string {
  const [min, plus] = bornes(taille, max)
  return `environ ${taille} rails${min < plus ? `, de ${min}\u00a0à\u00a0${plus}` : ''}`
}

/** Va au bilan : la recherche y répond, et le clavier y reprend. */
export function allerAuBilan() {
  const bilan = document.getElementById('bilan')
  bilan?.scrollIntoView({ block: 'start' })
  bilan?.focus({ preventScroll: true })
}

/** Combien de rails, à peu près : deux gros boutons, qu'un enfant touche lui-même. Le mot dessous garde sa place, les boutons ne bougent pas. */
function Taille({ max }: { max: number }) {
  const { taille, definirTaille } = useMagasin()
  if (max < TAILLE_MIN && taille === null) return null
  const plus = davantage(taille, max)
  // Éteint, un bouton garde le focus : `aria-disabled`, et l'appui ne fait rien.
  const bouton = (eteint: boolean, n: number | null) => ({ type: 'button' as const, 'aria-disabled': eteint, onClick: () => !eteint && definirTaille(n) })
  return (
    <div className="taille-voulue" role="group" aria-labelledby="titre-taille">
      <p id="titre-taille">{typo('Combien de rails ?')}</p>
      <span className="compteur">
        <button {...bouton(taille === null, moins(taille))} aria-label="Un circuit plus petit">
          −
        </button>
        <output aria-label="Nombre de rails voulu">{taille ?? <span aria-label="Peu importe">?</span>}</output>
        <button {...bouton(plus === taille, plus)} aria-label="Un circuit plus grand">
          +
        </button>
      </span>
      <p className="note">{typo(taille === null ? 'Peu importe.' : `${direTaille(taille, max).replace(/^e/, 'E')}.`)}</p>
    </div>
  )
}

/** « Je veux… » : la demande en une phrase, et le panneau pour la changer. `demande` est déjà bornée à la caisse. */
/** `children` : ce qui partage la ligne du bouton, « Inventer un circuit ». */
export function JeVeux({ inventaire, cat, demande, children }: { inventaire: Inventaire; cat: Catalogue; demande: Voulu; children?: ReactNode }) {
  const { reglerVoulu, oublierAjustement } = useMagasin()
  const [ouvert, setOuvert] = useState(false)
  /** Le panneau se referme : si la demande y a changé, l'avis d'ajustement a fait son temps. */
  const fermer = () => {
    const { ajustement, voulu } = useMagasin.getState()
    if (ajustement && ajustement.apres !== voulu) oublierAjustement()
    setOuvert(false)
  }
  const sortes = demandables(inventaire, cat)
  const max = tailleMax(totalUtile(inventaire, cat))
  const posee = Object.keys(demande).length > 0
  const { neufs, definirNeufs, grand, definirGrand, taille, garage, definirGarage } = useMagasin()
  const peutGarer = garagePossible(inventaire)
  const avecGarage = garage && peutGarer
  const tranquille = useJeuTranquille()
  // Rien de monté encore : la question ne se pose pas.
  const desMontes = useMagasin((s) => s.favoris.some((f) => f.monte))
  const sujet = grand ? `le plus grand circuit possible${neufs ? ', jamais monté' : ''}` : taille !== null ? `un circuit ${neufs ? 'jamais monté ' : ''}d’${direTaille(taille, max)}` : neufs && 'un circuit jamais monté'
  const phrase = [sujet, avecGarage && 'une voie de garage', posee && `au moins : ${liste(demande)}`].filter(Boolean).join(', avec ')

  const voirLesIdees = () => {
    fermer()
    useMagasin.getState().finirReglage()
    // Une fois le panneau refermé, le bilan est à sa place : on y va, et le clavier y reprend.
    requestAnimationFrame(allerAuBilan)
  }

  const regler = (id: string, n: number) => {
    const suite = { ...demande }
    if (n > 0) suite[id] = n
    else delete suite[id]
    reglerVoulu(suite)
  }

  // « Tout autoriser » sur la ligne de ce qu'il défait : dans la rangée du dessous, il poussait « Inventer » et le train plus bas.
  // Panneau ouvert, elle est sous les compteurs : au-dessus, le premier choix les faisait descendre sous le doigt (issue 442).
  const laDemande = (posee || neufs || grand || avecGarage || taille !== null) && (
    <div className="demande-posee">
      {posee && (
        <span className="demande-dessins" aria-hidden="true">
          {Object.keys(demande).map((id) => (
            <Picto key={id} id={id} />
          ))}
        </span>
      )}
      <p>{typo(`Je veux ${phrase}.`)}</p>
      <button type="button" className="bouton" onClick={toutAutoriser}>
        <Icone nom="retirer" />
        Tout autoriser
      </button>
    </div>
  )

  return (
    <div className="je-veux">
      {!ouvert && laDemande}
      <div className="actions">
        <button id={OUVRIR} type="button" className="bouton" aria-expanded={ouvert} aria-controls="panneau-je-veux" aria-label={ouvert ? 'Fermer « Je veux… »' : undefined} onClick={() => (ouvert ? fermer() : setOuvert(true))}>
          {/* Les deux mots dans la même case : le bouton garde sa largeur, ses voisins ne bougent pas (issue 382). */}
          <span className="je-veux-mots">
            <span aria-hidden={ouvert || undefined}>Je veux…</span>
            {ouvert && <span>Fermer</span>}
          </span>
        </button>
        {children}
      </div>
      {ouvert && (
        <div id="panneau-je-veux" className="panneau">
          <label className="case">
            <input type="checkbox" checked={grand} onChange={(e) => definirGrand(e.currentTarget.checked)} />
            Le plus grand circuit possible
          </label>
          <Taille max={max} />
          {/* Sans aiguillage, la question ne se pose pas : le panneau reste tenu dans un écran. */}
          {AIGUILLAGES.some((id) => (inventaire[id] ?? 0) > 0) && (
            <>
              <label className="case">
                <input type="checkbox" checked={avecGarage} disabled={!peutGarer} onChange={(e) => definirGarage(e.currentTarget.checked)} />
                Avec une voie de garage
              </label>
              {!peutGarer && <p className="note">{typo('Il faut aussi une rampe, une droite et un pilier (ou un tunnel).')}</p>}
            </>
          )}
          {((desMontes && !tranquille) || neufs) && (
            <label className="case">
              <input type="checkbox" checked={neufs} onChange={(e) => definirNeufs(e.currentTarget.checked)} />
              Seulement des circuits jamais montés
            </label>
          )}
          <p className="note">{typo('Chaque idée contiendra au moins ce que vous choisissez. Le reste de la caisse reste permis.')}</p>
          {RANGEMENT.map((rayon) => {
            const ids = rayon.pieces.filter((id) => sortes.includes(id))
            if (ids.length === 0) return null
            const voulu = Object.fromEntries(ids.flatMap((id) => (demande[id] ? [[id, demande[id]]] : [])))
            return (
              <Rayon key={rayon.nom} nom={rayon.nom} voulu={voulu}>
                {ids.map((id) => {
                  const nom = cat.get(id)?.nom ?? id
                  const q = demande[id] ?? 0
                  const max = maximum(inventaire, id)
                  // Les mini-droites et les Y ne se posent qu'à deux : l'autre sorte viendra aussi, on la nomme.
                  const autre = PAIRES.find((p) => p.includes(id))?.find((x) => x !== id)
                  // Éteint, un bouton garde le focus : `aria-disabled`, et l'appui ne fait rien.
                  const bouton = (eteint: boolean, n: number) => ({ type: 'button' as const, 'aria-disabled': eteint, onClick: () => !eteint && regler(id, n) })
                  return (
                    <li key={id} className="piece" data-sorte={id}>
                      <Picto id={id} />
                      <span className="nom">
                        {nom}
                        <small>{typo(`${inventaire[id]} dans la caisse${autre ? `. Se pose toujours avec : ${SORTES[autre]![0]}` : ''}`)}</small>
                      </span>
                      <span className="compteur">
                        <button {...bouton(q === 0, q - pas(id))} aria-label={`En vouloir moins : ${nom}`}>
                          −
                        </button>
                        <output aria-label={`Nombre voulu : ${nom}`}>{q}</output>
                        <button {...bouton(q >= max, q + pas(id))} aria-label={`En vouloir davantage : ${nom}`}>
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
          {laDemande}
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
export function Contient({ circuit, cat, demande, garage = false }: { circuit: Circuit; cat: Catalogue; demande: Voulu; garage?: boolean }) {
  if (Object.keys(demande).length === 0 && !garage) return null
  return (
    <p className="contient">
      {garage && <span className="mot-dessine">Voie de garage ✓</span>}
      {Object.entries(demande).map(([id, n]) => (
        <span key={id} className="mot-dessine">
          <Picto id={id} />
          {`${combien(id, contient(circuit, cat, id, n))} ✓`}
        </span>
      ))}
    </p>
  )
}

/** Aucun circuit ne respecte la demande : le plus proche qu'on sache faire, en ne disant que ce qui change. */
/** `grand` : un très grand circuit, lui, porterait toute la demande. */
export function RienAvecDemande({ demande, proche, dansLaPiece, grand = false }: { demande: Voulu; proche: Voulu; dansLaPiece: boolean; grand?: boolean }) {
  const { definirVoulu, definirGrand } = useMagasin()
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
            (trouve ? `Le plus proche que j’aie trouvé : ${obtenu}.` : 'Je n’arrive à placer aucune des pièces demandées.') +
            // Le conseil ne vaut que si c'est bien un tunnel qui manque de place.
            ((proche['tunnel'] ?? 0) < (demande['tunnel'] ?? 0) ? ' Un tunnel se pose sur une droite au sol, à l’écart des autres voies.' : '') +
            (grand ? ' Un très grand circuit, lui, a tout ce que vous demandez.' : ''),
        )}
      </p>
      <div className="actions">
        {grand && (
          <button
            type="button"
            className="bouton principal"
            onClick={() => {
              definirGrand(true)
              allerAuBilan()
            }}
          >
            Chercher un très grand circuit
          </button>
        )}
        {trouve && (
          <button
            type="button"
            className={grand ? 'bouton' : 'bouton principal'}
            onClick={() => {
              definirVoulu(proche)
              allerAuBilan()
            }}
          >
            {typo(`Chercher ${chercher}`)}
          </button>
        )}
        <button type="button" className={trouve || grand ? 'bouton' : 'bouton principal'} onClick={toutAutoriser}>
          Tout autoriser
        </button>
      </div>
    </div>
  )
}

/**
 * Aucun circuit trouvé du nombre de rails demandé : le plus proche qu'on ait trouvé. La recherche n'essaie pas tout : on
 * ne dit pas que c'est impossible, et `encore` en lance une autre. `utiles` : les rails de la caisse.
 */
export function RienDeCetteTaille({ taille, utiles, proche, exige, dansLaPiece, encore }: { taille: number; utiles: number; proche: number | undefined; exige: boolean; dansLaPiece: boolean; encore: () => void }) {
  const definirTaille = useMagasin((s) => s.definirTaille)
  const max = tailleMax(utiles)
  const bloc = useRef<HTMLDivElement>(null)
  // La réponse arrive après l'appui sur « Voir les idées » : on l'amène en entier au-dessus du menu, sauf si la personne est ailleurs.
  useEffect(() => {
    if (document.activeElement?.id === 'bilan') bloc.current?.scrollIntoView({ block: 'nearest' })
  }, [])
  return (
    <div className="rien" ref={bloc}>
      <p className="avis">
        {typo(
          `Avec vos rails, je n’ai pas trouvé de circuit d’${direTaille(taille, max)}${exige ? ', avec tout ce que vous demandez' : ''}${dansLaPiece ? ', qui tienne dans cette pièce' : ''}.` +
            (proche === undefined ? '' : ` Le plus proche que j’aie trouvé : ${proche} rails.`),
        )}
      </p>
      <div className="actions">
        {proche !== undefined && (
          <button
            type="button"
            className="bouton principal"
            onClick={() => {
              definirTaille(proche)
              allerAuBilan()
            }}
          >
            {typo(`Chercher environ ${proche} rails`)}
          </button>
        )}
        {/* Plus de rails que la caisse n'en a : chercher encore n'y ferait rien. */}
        {bornes(taille)[0] <= max && (
          <button
            type="button"
            className="bouton"
            onClick={() => {
              encore()
              allerAuBilan()
            }}
          >
            Chercher encore
          </button>
        )}
        <button type="button" className={proche === undefined ? 'bouton principal' : 'bouton'} onClick={toutAutoriser}>
          Tout autoriser
        </button>
      </div>
    </div>
  )
}

export type { Explication }
