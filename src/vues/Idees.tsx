import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { catalogue, indexer, totalVoie } from '../domaine/pieces'
import { proposer, type OptionsSolveur, type Proposition } from '../domaine/solveur'
import type { Espace } from '../domaine/validation'
import { useMagasin } from '../etat/magasin'
import type { Demande } from '../solveur.worker'
import { Plan2D } from './Plan2D'

export const DIFFICULTES = { 1: 'Facile', 2: 'Moyen', 3: 'Pour les grands' } as const

export function cm(mm: number): string {
  return `${Math.round(mm / 10)} cm`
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
          Indiquez les deux mesures, entre {CM_MIN} cm et {CM_MAX / 100} m. En attendant, les circuits ne sont pas limités.
        </p>
      )}
    </fieldset>
  )
}

export function Idees() {
  const { inventaire, cotes, espace, propositions, graine, definirPropositions, definirEspace, ouvrir, aller, favoris, basculerFavori } = useMagasin()
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const ouvrier = useRef<Worker | null>(null)
  const rails = totalVoie(inventaire, cat)

  const chercher = useCallback(
    (nouvelleGraine: number) => {
      const options: OptionsSolveur = {
        graine: nouvelleGraine,
        essais: 2500,
        nombre: 6,
        largeur: cotes.largeur,
        espace: espace ?? undefined,
        // Lu au moment de chercher : ce qui a déjà été montré ne revient pas.
        dejaVus: useMagasin.getState().dejaVus,
        recentes: useMagasin.getState().recentes,
      }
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
    [inventaire, cotes, espace, cat, definirPropositions],
  )

  useEffect(() => {
    if (propositions === null && rails > 0) chercher(graine)
  }, [propositions, rails, graine, chercher])
  useEffect(() => () => ouvrier.current?.terminate(), [])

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
              Vous avez fait le tour des circuits possibles avec cette caisse : en voici que vous avez déjà vus.
            </p>
          )}
          <ul className="idees">
            {propositions.map((p) => {
              const aime = favoris.some((f) => f.circuit.id === p.circuit.id)
              return (
                <li key={p.circuit.id} className="idee" data-signature={p.circuit.id} data-famille={p.famille}>
                  <button type="button" className="apercu" onClick={() => ouvrir(p.circuit)} aria-label={`Ouvrir le circuit ${p.etiquette}`}>
                    <Plan2D circuit={p.circuit} cat={cat} largeur={cotes.largeur} titre={`Plan du circuit ${p.etiquette}`} vignette />
                  </button>
                  <div className="resume">
                    <h2>{p.etiquette}</h2>
                    <p>
                      {p.rails} rails sur {rails}
                      {p.pieces > p.rails ? ` et ${p.pieces - p.rails} pilier${p.pieces - p.rails > 1 ? 's' : ''}` : ''}, {cm(p.emprise.largeur)} sur {cm(p.emprise.profondeur)}
                    </p>
                    <p className={`niveau n${p.difficulte}`}>{DIFFICULTES[p.difficulte]}</p>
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
        </>
      )}

      <div className="actions">
        <button type="button" className="bouton principal" disabled={propositions === null} onClick={() => definirPropositions(null, graine + 1)}>
          D’autres idées
        </button>
      </div>
    </section>
  )
}
