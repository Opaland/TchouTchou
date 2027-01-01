import { useEffect, useMemo, useState } from 'react'
import { defis, type Defi } from '../domaine/defis'
import { catalogue, indexer } from '../domaine/pieces'
import { useJeuTranquille } from '../etat/jeuTranquille'
import { useMagasin } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import type { Demande, Reponse } from '../solveur.worker'
import { useCaisseDesAppuis } from './caisse'
import { CasseTete } from './CasseTete'
import { Icone } from './Icone'
import { Picto } from './Picto'
import { ImageDefi } from './ImageDefi'
import { typo } from './typo'

/** Des règles du jeu pour inventer un circuit, toutes possibles avec les rails de la caisse. */
export function Defis() {
  const { cotes, montrerDefis, releverDefi, ouvrir, defisReussis } = useMagasin()
  useRetour(true, () => montrerDefis(false))
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const caisse = useCaisseDesAppuis(cat)
  const [liste, setListe] = useState<Defi[] | null>(null)
  const [casseTete, setCasseTete] = useState(false)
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
  if (casseTete) return <CasseTete fermer={() => setCasseTete(false)} />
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
      {/* La collection : une étoile à remplir par défi. Avant la première, une rangée d'étoiles vides ne dirait rien. */}
      {liste !== null && reussis > 0 && (
        <p className="collection" aria-hidden="true">
          {liste.map((d, i) => (
            <span key={d.cle} className={i < reussis ? 'gagnee' : ''}>
              <Icone nom="etoile" />
            </span>
          ))}
        </p>
      )}
      <button type="button" className="bouton ouvrir-casse-tete" onClick={() => setCasseTete(true)}>
        <Picto id="courbe-grande" />
        Casse-tête
      </button>
      <ul className="defis">
        {liste?.map((d) => {
          const reussi = defisReussis.includes(d.cle)
          return (
            <li key={d.cle} data-carte={d.solution?.id} className={reussi ? 'defi reussi' : 'defi'}>
              <button type="button" className="relever" onClick={() => releverDefi(d.cle)} aria-label={typo(`${d.titre}${reussi ? '. Réussi !' : ''} J’essaie`)}>
                <span className="image" aria-hidden="true">
                  <ImageDefi cle={d.cle} />
                  {reussi && (
                    <span className="gagnee">
                      <Icone nom="etoile" />
                    </span>
                  )}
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
  if (useJeuTranquille()) return null
  return (
    <button type="button" className="bouton" aria-label="Des défis" onClick={() => montrerDefis(true)}>
      <Icone nom="etoile" />
      {court ? 'Défis' : 'Des défis'}
    </button>
  )
}
