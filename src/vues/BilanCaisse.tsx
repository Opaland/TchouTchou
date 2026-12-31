import { useEffect, useRef, useState } from 'react'
import type { Bilan } from '../domaine/bilan'
import type { Cotes, Inventaire } from '../domaine/pieces'
import type { Demande, Reponse } from '../solveur.worker'
import { useSansDoubleAppui } from './appui'
import { direBilan } from './direBilan'
import { Icone } from './Icone'
import { Picto } from './Picto'
import { typo } from './typo'
import '../styles/bilan-caisse.css'

type Etat = 'repos' | 'calcul' | 'arrete' | 'perime' | 'echec' | Bilan

const MOTS: Partial<Record<string, string>> = {
  calcul: 'Je compare des circuits… Cela peut prendre une minute, davantage sur un téléphone.',
  arrete: 'Calcul arrêté.',
  perime: 'La caisse a changé : le bilan est à refaire.',
  echec: 'Le bilan n’a pas pu se calculer sur cet appareil.',
}

/**
 * Le bilan de la caisse (issue 78), du côté des parents et seulement quand on le demande. Tout se calcule dans le
 * Worker : sans lui, on le dit, plutôt que de figer la page plusieurs secondes.
 */
export function BilanCaisse({ inventaire, cotes }: { inventaire: Inventaire; cotes: Cotes }) {
  const [etat, setEtat] = useState<Etat>('repos')
  const ouvrier = useRef<Worker | null>(null)
  const sansDouble = useSansDoubleAppui()
  const congedier = () => {
    ouvrier.current?.terminate()
    ouvrier.current = null
  }
  // La caisse ou les mesures changent, ou l'écran se ferme : le calcul en cours ne vaut plus rien.
  useEffect(() => () => {
    congedier()
    setEtat((e) => (e === 'calcul' || typeof e === 'object' ? 'perime' : e))
  }, [inventaire, cotes])

  const lancer = () => {
    congedier()
    setEtat('calcul')
    const echouer = () => {
      congedier()
      setEtat('echec')
    }
    try {
      const w = new Worker(new URL('../solveur.worker.ts', import.meta.url), { type: 'module' })
      ouvrier.current = w
      w.onmessage = (e: MessageEvent<Reponse>) => {
        congedier()
        setEtat(e.data.resultat as Bilan)
      }
      w.onerror = echouer
      w.postMessage({ numero: 0, inventaire, cotes, options: { essais: 1500, largeur: cotes.largeur, graine: 1, nombre: 6 }, bilan: true } satisfies Demande)
    } catch {
      echouer()
    }
  }
  const fait = typeof etat === 'object' ? etat : null
  const dit = fait && direBilan(fait)
  return (
    <section className="bilan-caisse" aria-labelledby="titre-bilan-caisse">
      <h2 id="titre-bilan-caisse">Le bilan de la caisse</h2>
      <p className="note">{typo('Pour les parents : ce qui est resté de côté dans les circuits essayés, et les rails qui en feraient entrer davantage.')}</p>
      <div className="actions">
        {/* Un seul bouton, qui change de mot : le focus du clavier ne se perd pas. */}
        <button type="button" className="bouton" onClick={(e) => sansDouble(e, () => {
          if (etat === 'calcul') {
            congedier()
            setEtat('arrete')
          } else if (fait) setEtat('repos')
          else lancer()
        })}>
          <Icone nom={etat === 'calcul' ? 'arret' : 'loupe'} />
          {etat === 'calcul' ? 'Arrêter le calcul' : fait ? 'Fermer le bilan' : 'Faire le bilan'}
        </button>
      </div>
      <p className={fait ? 'bilan-caisse-titre' : 'bilan-caisse-mot'} role="status">
        {dit ? dit.titre : typeof etat === 'string' ? typo(MOTS[etat] ?? '') : ''}
      </p>
      {fait && dit && (
        <>
          {fait.record > 0 && (
            <>
              <h3>Ce qui reste de côté</h3>
              {dit.dorment.length === 0 ? (
                <p>{typo('Rien : chaque sorte peut servir tout entière.')}</p>
              ) : (
                <ul className="bilan-caisse-liste">
                  {dit.dorment.map(({ id, phrase }) => (
                    <li key={id}>
                      <Picto id={id} />
                      <span>{phrase}</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          <h3>Ce qui bloque</h3>
          <p>{dit.bloque}</p>
          {dit.sansEffet && (
            <>
              <h3>Ce qui ne changerait rien</h3>
              <p>{dit.sansEffet}</p>
            </>
          )}
          <p className="note">
            {typo(`${fait.essayes > 0 ? `D’après ${fait.essayes} circuit${fait.essayes > 1 ? 's' : ''} de votre caisse, comparés` : 'Essais faits'} sans regarder la place qu’il y a chez vous : il en existe peut-être de meilleurs. Le tunnel et le décor ne sont pas comptés. Un rail prêté ou échangé fait très bien l’affaire.`)}
          </p>
        </>
      )}
    </section>
  )
}
