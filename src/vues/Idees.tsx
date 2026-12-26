import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { formesMontees, parForme } from '../domaine/montes'
import { catalogue, indexer, totalVoie } from '../domaine/pieces'
import { proposer, signature, type OptionsSolveur, type Proposition } from '../domaine/solveur'
import { orienter, type Espace } from '../domaine/validation'
import { useMagasin } from '../etat/magasin'
import type { Demande, Reponse } from '../solveur.worker'
import { BOITE_PLEINE, MarqueMonte } from './Monte'
import { Plan2D } from './Plan2D'
import { typo } from './typo'

export const DIFFICULTES = { 1: 'Facile', 2: 'Moyen', 3: 'Pour les grands' } as const

export function cm(mm: number): string {
  return `${Math.round(mm / 10)}\u00a0cm`
}

const CM_MIN = 30
const CM_MAX = 2000

/**
 * Place libre au sol. On garde le texte tel qu'il est tapé : un chiffre isolé
 * (« 2 » avant « 200 ») n'est pas encore une mesure, il ne doit pas être effacé.
 */
function EspaceLibre({ espace, definir }: { espace: Espace | null; definir: (e: Espace | null) => void }) {
  const [texte, setTexte] = useState({
    largeur: espace ? String(Math.round(espace.largeur / 10)) : '',
    profondeur: espace ? String(Math.round(espace.profondeur / 10)) : '',
  })
  const lire = (t: string) => {
    const v = Number(t.replace(',', '.'))
    return t.trim() !== '' && Number.isFinite(v) && v >= CM_MIN && v <= CM_MAX ? v * 10 : null
  }
  const changer = (cle: 'largeur' | 'profondeur', valeur: string) => {
    const suite = { ...texte, [cle]: valeur }
    setTexte(suite)
    const largeur = lire(suite.largeur)
    const profondeur = lire(suite.profondeur)
    // Tant que les deux mesures ne sont pas bonnes, aucune limite : c'est ce que dit la note.
    definir(largeur !== null && profondeur !== null ? { largeur, profondeur } : null)
  }
  const vide = texte.largeur.trim() === '' && texte.profondeur.trim() === ''
  const incomplet = !vide && (lire(texte.largeur) === null || lire(texte.profondeur) === null)
  return (
    <fieldset className="espace">
      <legend>Place libre au sol</legend>
      {(['largeur', 'profondeur'] as const).map((cle) => (
        <label key={cle}>
          {cle === 'largeur' ? 'Largeur' : 'Longueur'}
          <input type="text" inputMode="decimal" placeholder="sans limite" value={texte[cle]} onChange={(e) => changer(cle, e.target.value)} />
          <span>cm</span>
        </label>
      ))}
      {incomplet && (
        <p className="note" role="status">
          {typo(`Indiquez les deux mesures, entre ${CM_MIN} cm et ${CM_MAX / 100} m. En attendant, les circuits ne sont pas limités.`)}
        </p>
      )}
    </fieldset>
  )
}

/**
 * Le calcul tourne à part, dans un ouvrier gardé d'un appui au suivant : relancé
 * à chaque fois, il repartait à froid et mettait deux à trois fois plus de temps.
 */
let ouvrier: Worker | null = null
let numero = 0
/** Numéro de la demande dont on attend encore la réponse, ou 0. */
let enAttente = 0

function demander(demande: Omit<Demande, 'numero'>, finir: (p: Proposition[]) => void, secours: () => Proposition[]) {
  const mien = ++numero
  try {
    // Une demande encore en calcul n'intéresse plus personne : on l'arrête plutôt que d'attendre son tour.
    if (enAttente !== 0) {
      ouvrier?.terminate()
      ouvrier = null
    }
    ouvrier ??= new Worker(new URL('../solveur.worker.ts', import.meta.url), { type: 'module' })
    enAttente = mien
    ouvrier.onmessage = (e: MessageEvent<Reponse>) => {
      if (e.data.numero !== numero) return
      enAttente = 0
      finir(e.data.resultat)
    }
    ouvrier.onerror = () => {
      ouvrier?.terminate()
      ouvrier = null
      enAttente = 0
      if (mien === numero) finir(secours())
    }
    ouvrier.postMessage({ ...demande, numero: mien } satisfies Demande)
  } catch {
    enAttente = 0
    finir(secours())
  }
}

/** L'écran se ferme : un calcul encore en cours ne doit pas répondre plus tard, la caisse a pu changer. */
function abandonner() {
  if (enAttente === 0) return
  ouvrier?.terminate()
  ouvrier = null
  enAttente = 0
  numero++
}

/** L'avis de boîte pleine d'une carte : toujours là pour être annoncé, et amené à l'écran quand il parle. */
function AvisPlein({ dit }: { dit: boolean }) {
  const avis = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (dit) avis.current?.scrollIntoView({ block: 'nearest' })
  }, [dit])
  return (
    <p ref={avis} className="plein" role="status">
      {dit ? BOITE_PLEINE : ''}
    </p>
  )
}

export function Idees() {
  const { inventaire, cotes, espace, propositions, graine, definirPropositions, definirEspace, ouvrir, aller, favoris, basculerFavori, marquage } = useMagasin()
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  // Une idée déjà gardée ou déjà montée se reconnaît à sa forme, même sortie d'un nouveau tirage ou venue d'un lien.
  const gardes = useMemo(() => parForme(favoris), [favoris])
  // Ce qui est déjà monté passe après ce qui reste à découvrir.
  const idees = useMemo(() => {
    const avecGarde = (propositions ?? []).map((p) => ({ p, garde: gardes.get(signature(p.circuit)) }))
    return [...avecGarde.filter((i) => !i.garde?.monte), ...avecGarde.filter((i) => i.garde?.monte)]
  }, [propositions, gardes])
  const rails = totalVoie(inventaire, cat)
  // Tout le lot a déjà été montré : le bouton ne promet plus « d'autres » idées.
  const toutVu = propositions !== null && propositions.length > 0 && propositions.every((p) => p.dejaVue)

  const chercher = useCallback(
    (nouvelleGraine: number) => {
      const options: OptionsSolveur = {
        graine: nouvelleGraine,
        essais: 2500,
        nombre: 6,
        largeur: cotes.largeur,
        espace: espace ?? undefined,
        // Lu au moment de chercher : ce qui a déjà été montré ne revient pas, et
        // les circuits déjà montés sont ceux qui attendent le plus longtemps.
        dejaVus: [...useMagasin.getState().dejaVus, ...formesMontees(useMagasin.getState().favoris)],
        recentes: useMagasin.getState().recentes,
      }
      demander(
        { inventaire, cotes, options },
        (p) => definirPropositions(p, nouvelleGraine),
        () => proposer(inventaire, cat, options),
      )
    },
    [inventaire, cotes, espace, cat, definirPropositions],
  )

  useEffect(() => {
    if (propositions === null && rails > 0) chercher(graine)
  }, [propositions, rails, graine, chercher])

  useEffect(() => abandonner, [])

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
      <p className="chapo">{typo(`Des circuits fermés, faits avec une partie des ${rails} rails de votre caisse.`)}</p>

      <EspaceLibre espace={espace} definir={definirEspace} />

      {propositions === null ? (
        <p className="avis" role="status">On essaie des centaines de circuits…</p>
      ) : propositions.length === 0 ? (
        <p className="avis" role="status">
          {espace
            ? 'Aucun circuit ne tient dans cette place. Agrandissez-la ou effacez les deux mesures.'
            : 'Je n’ai pas trouvé de circuit avec ces pièces. Avec 8 grandes courbes, ou 16 petites, il y en a toujours un.'}
        </p>
      ) : (
        <>
          {propositions.some((p) => p.dejaVue) && (
            <p className="note" role="status">
              {typo(
                toutVu
                  ? 'Pas d’idée nouvelle pour l’instant avec cette caisse : ces circuits ont déjà été montrés. Ajoutez des rails pour en voir d’autres.'
                  : 'Il reste peu d’idées nouvelles avec cette caisse : les circuits marqués « Déjà vu » reviennent.',
              )}
            </p>
          )}
          <ul className="idees">
            {idees.map(({ p, garde }) => {
              const aime = Boolean(garde)
              const monte = garde?.monte
              // Dans une place saisie, les mesures se lisent dans le même sens qu'elle.
              const sol = orienter(p.emprise, espace)
              return (
                <li key={p.circuit.id} className="idee" data-signature={p.circuit.id} data-famille={p.famille}>
                  <button type="button" className="apercu" onClick={() => ouvrir(p.circuit)} aria-label={`Ouvrir le circuit ${p.etiquette}`}>
                    <Plan2D circuit={p.circuit} cat={cat} largeur={cotes.largeur} titre={`Plan du circuit ${p.etiquette}`} vignette />
                  </button>
                  <div className="resume">
                    <h2>{typo(p.etiquette)}</h2>
                    <p>
                      {typo(`${p.rails} rails sur ${rails}${p.pieces > p.rails ? ` et ${p.pieces - p.rails} pilier${p.pieces - p.rails > 1 ? 's' : ''}` : ''}`)}, {cm(sol.largeur)} sur {cm(sol.profondeur)}
                    </p>
                    <p className={`niveau n${p.difficulte}`}>{DIFFICULTES[p.difficulte]}</p>
                    {monte ? <MarqueMonte monte={monte} court /> : p.dejaVue ? <span className="marque">Déjà vu</span> : null}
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
                  {/* La boîte est pleine : « Garder » le dit ici, près de la carte touchée, au lieu de ne rien faire. */}
                  <AvisPlein dit={marquage?.sens === 'plein' && marquage.id === p.circuit.id} />
                </li>
              )
            })}
          </ul>
        </>
      )}

      <div className="actions">
        <button type="button" className="bouton principal" disabled={propositions === null} onClick={() => definirPropositions(null, graine + 1)}>
          {toutVu ? 'Revoir les idées' : 'D’autres idées'}
        </button>
      </div>
    </section>
  )
}
