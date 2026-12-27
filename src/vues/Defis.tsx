import { useEffect, useMemo, useState } from 'react'
import { defis, type Defi } from '../domaine/defis'
import { catalogue, indexer } from '../domaine/pieces'
import { useMagasin } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import type { Demande, Reponse } from '../solveur.worker'
import { useCaisseDesAppuis } from './caisse'
import { BOIS, BORD_BOIS } from './couleurs'
import { Icone } from './Icone'
import { Picto } from './Picto'
import { typo } from './typo'

/** Le défi en image, pour qui ne lit pas encore : les pièces dont il parle, ou son nombre en grand. */
function Image({ cle }: { cle: string }) {
  if (cle === 'virages')
    return (
      <svg className="rond" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r="23" fill="none" stroke={BORD_BOIS} strokeWidth={14} />
        <circle cx="32" cy="32" r="23" fill="none" stroke={BOIS} strokeWidth={11} />
      </svg>
    )
  if (cle === 'deux-cotes') return <><Picto id="courbe-grande" sens={1} /><Picto id="courbe-grande" sens={-1} /></>
  if (cle === 'pont') return <><Picto id="rampe" sens={1} /><Picto id="rampe" sens={-1} /></>
  if (cle === 'dessous') return <><Picto id="rampe" sens={1} /><Picto id="tunnel" /></>
  if (cle.startsWith('tous-')) return <Icone nom="caisse" />
  if (cle.startsWith('long-')) return <span className="regle">{(Number(cle.slice(5)) / 100).toLocaleString('fr-FR')} m</span>
  return <><span className="nombre">{cle.split('-')[1]}</span><Picto id="droite-longue" /></>
}

/** Des règles du jeu pour inventer un circuit, toutes possibles avec les rails de la caisse. */
export function Defis() {
  const { cotes, montrerDefis, releverDefi, ouvrir, defisReussis } = useMagasin()
  useRetour(true, () => montrerDefis(false))
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const caisse = useCaisseDesAppuis(cat)
  const [liste, setListe] = useState<Defi[] | null>(null)
  useEffect(() => {
    const options = { essais: 1500, largeur: cotes.largeur }
    const secours = () => setListe(defis(caisse, cat, options))
    let w: Worker | null = null
    try {
      w = new Worker(new URL('../solveur.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (e: MessageEvent<Reponse>) => setListe(e.data.resultat as Defi[])
      w.onerror = secours
      w.postMessage({ numero: 0, inventaire: caisse, cotes, options: { ...options, graine: 1, nombre: 1 }, defis: true } satisfies Demande)
    } catch {
      secours()
    }
    return () => w?.terminate()
  }, [caisse, cotes, cat])

  const reussis = liste?.filter((d) => defisReussis.includes(d.cle)).length ?? 0
  return (
    <section className="page">
      <button type="button" className="retour" onClick={() => montrerDefis(false)}>
        <Icone nom="retour" />
        Retour
      </button>
      <h1>Les défis</h1>
      <p className="chapo" role="status">
        {liste === null
          ? 'Je cherche des défis pour tes rails…'
          : liste.length === 0
            ? typo('Pas de défi pour l’instant : il faut assez de rails pour fermer un circuit.')
            : reussis === 0
              ? 'Choisis un défi.'
              : typo(`${reussis} ${reussis > 1 ? 'défis réussis' : 'défi réussi'} sur ${liste.length}.${reussis === liste.length ? ' Bravo !' : ''}`)}
      </p>
      <ul className="defis">
        {liste?.map((d) => {
          const reussi = defisReussis.includes(d.cle)
          return (
            <li key={d.cle} className={reussi ? 'defi reussi' : 'defi'}>
              <button type="button" className="relever" onClick={() => releverDefi(d.cle)} aria-label={typo(`${d.titre}${reussi ? '. Réussi !' : ''} J’essaie`)}>
                <span className="image" aria-hidden="true">
                  <Image cle={d.cle} />
                </span>
                <span className="titre">{typo(d.titre)}</span>
                <span className="etat-defi">
                  <Icone nom={reussi ? 'etoile' : 'crayon'} />
                  {reussi ? 'Réussi !' : 'J’essaie'}
                </span>
              </button>
              {d.solution === null ? (
                <p className="sans-solution">{typo('Je n’ai pas trouvé. Et toi ?')}</p>
              ) : (
                <button type="button" className="bouton discret" onClick={() => d.solution && ouvrir({ ...d.solution, nom: d.titre })} aria-label={typo(`La solution : ${d.titre}`)}>
                  La solution
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** L'entrée des défis, la même dans « Idées » et dans « Mes circuits ». */
export function BoutonDefis({ court = false }: { court?: boolean }) {
  const montrerDefis = useMagasin((s) => s.montrerDefis)
  return (
    <button type="button" className="bouton" aria-label="Des défis" onClick={() => montrerDefis(true)}>
      <Icone nom="etoile" />
      {court ? 'Défis' : 'Des défis'}
    </button>
  )
}
