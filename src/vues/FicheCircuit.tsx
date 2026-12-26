import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { compter, emprise, piliersRequis, type Circuit } from '../domaine/circuit'
import { trouver } from '../domaine/montes'
import { catalogue, indexer } from '../domaine/pieces'
import { niveaux } from '../domaine/relief'
import { defautsDeMontage, manquantes, restantes } from '../domaine/validation'
import { versGestes } from '../domaine/atelier'
import { encoder } from '../domaine/partage'
import { brouillonEnCours, useMagasin } from '../etat/magasin'
import { cm } from './Idees'
import { Icone, type NomIcone } from './Icone'
import { Montage } from './Montage'
import { BoutonMonte, Fete, MarqueMonte } from './Monte'
import { DessinLoco } from './DessinLoco'
import { Partage, useLienCircuit } from './Partage'
import { Picto } from './Picto'
import { Legende, Plan2D } from './Plan2D'
import { typo } from './typo'
import { DansLaPiece } from './PlanPiece'

// three.js ne se charge qu'à la première vue en relief.
const Vue3D = lazy(() => import('./Vue3D').then((m) => ({ default: m.Vue3D })))

type Mode = 'plan' | 'ensemble' | 'locomotive'
/** `court` : le mot qui tient sous le dessin quand les trois boutons partagent la largeur d'un téléphone. */
const MODES: Array<{ id: Mode; nom: string; court: string; icone: NomIcone }> = [
  { id: 'plan', nom: 'Plan', court: 'Plan', icone: 'plan' },
  { id: 'ensemble', nom: 'En relief', court: 'Relief', icone: 'relief' },
  { id: 'locomotive', nom: 'Dans la locomotive', court: 'Locomotive', icone: 'locomotive' },
]

export function FicheCircuit({ circuit }: { circuit: Circuit }) {
  const { cotes, inventaire, favoris, basculerFavori, ouvrir, marquage, piece, ouvrirAtelier, brouillon, brouillonAvant, dejaGarde, montage, monter, enMontage, noterMontage } = useMagasin()
  // Un circuit déjà en cours dans l'atelier : on demande avant de le remplacer.
  const enCours = brouillonEnCours(brouillon)
  const [demande, setDemande] = useState(false)
  // C'est déjà ce circuit-ci qu'on retouche : on y retourne.
  const dejaLui = enCours?.origine === encoder({ ...circuit, elements: versGestes(circuit.elements) })
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const { qr } = useLienCircuit(circuit)
  const [mode, setMode] = useState<Mode>('plan')
  // Le guide commencé pour ce circuit, s'il n'est pas fini : on propose de le reprendre.
  const reprise = enMontage && enMontage.etape > 0 && enMontage.etape < circuit.elements.length && enMontage.code === encoder(circuit) ? enMontage : null
  // Le même circuit venu d'un autre tirage ou d'un lien est déjà gardé : on ne le range pas deux fois.
  const garde = useMemo(() => trouver(favoris, circuit), [favoris, circuit])
  const aime = Boolean(garde)
  const monte = garde?.monte
  // Tant que la fête est là, la marque du haut garde la place qu'elle avait : rien ne bouge sous le doigt.
  const ici = marquage?.id === circuit.id ? marquage : null
  const placeMarque = ici ? Boolean(trouver(ici.avant, circuit)?.monte) : Boolean(monte)

  const infos = useMemo(() => {
    const besoin = compter(circuit)
    const piliers = piliersRequis(circuit, cat)
    if (piliers > 0) besoin['pilier'] = piliers
    return {
      besoin,
      total: Object.values(besoin).reduce((s, q) => s + q, 0),
      taille: emprise(circuit, cat, cotes.largeur),
      manque: manquantes(circuit, cat, inventaire),
      reste: restantes(circuit, cat, inventaire),
      presents: new Set<string>(niveaux(circuit, cat)),
      // Ce qui empêche de monter le circuit, quelle que soit la caisse.
      defauts: defautsDeMontage(circuit, cat, cotes.largeur),
    }
  }, [circuit, cat, cotes.largeur, inventaire])

  const liste = (inv: Record<string, number>) => (
    <ul className="liste-pieces">
      {Object.entries(inv).map(([id, q]) => (
        <li key={id}>
          <Picto id={id} />
          <strong>{q}</strong> {cat.get(id)?.nom ?? id}
        </li>
      ))}
    </ul>
  )
  // Sans caisse saisie (lien reçu d'un proche), on ne sait pas ce qui manque : on ne l'affirme pas.
  const caisseConnue = Object.keys(inventaire).length > 0
  const manque = caisseConnue && Object.keys(infos.manque).length > 0
  // Un circuit qui ne se referme plus (les mesures ont changé depuis) ne se guide pas : le bouton retour,
  // l'avance ou un bandeau resté là ne doivent pas rouvrir son guide.
  const bloque = infos.defauts.length > 0
  useEffect(() => {
    if (montage && bloque) monter(false)
  }, [montage, bloque, monter])
  if (montage && !bloque) return <Montage circuit={circuit} fermer={() => monter(false)} />

  return (
    <section className="page fiche">
      <button type="button" className="retour" onClick={() => ouvrir(null)}>
        <Icone nom="retour" />
        Retour aux circuits
      </button>
      <h1>{typo(circuit.nom)}</h1>
      <p className="chapo">
        {typo(`${circuit.elements.length} rails${infos.besoin['pilier'] ? ` et ${infos.besoin['pilier']} pilier${infos.besoin['pilier'] > 1 ? 's' : ''}` : ''}`)}, {cm(infos.taille.largeur)} sur {cm(infos.taille.profondeur)} au sol.
      </p>
      {/* Le circuit inventé dans l'atelier avait la forme de celui-ci : on n'en a pas rangé un second, et on le dit. */}
      {dejaGarde === circuit.id && (
        <p className="note" role="status">
          {typo('Vous aviez déjà gardé ce circuit : le voici, avec son nom et ses dates. Il n’a pas été rangé une seconde fois.')}
        </p>
      )}
      {placeMarque &&
        (monte ? (
          <MarqueMonte monte={monte} />
        ) : (
          <p className="marque-monte cachee" aria-hidden="true">
            <Icone nom="drapeau" />
            &nbsp;
          </p>
        ))}

      {infos.defauts.length > 0 && (
        <div className="avis alerte" role="status">
          <strong>Ce circuit ne se monte pas tel quel.</strong>
          <ul>
            {infos.defauts.map((d) => (
              <li key={d.code}>{d.detail}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="modes" role="group" aria-label="Façon de voir le circuit">
        {MODES.map((m) => (
          <button key={m.id} type="button" aria-pressed={mode === m.id} aria-label={m.nom} onClick={() => setMode(m.id)}>
            <Icone nom={m.icone} />
            <span className="nom-long">{m.nom}</span>
            <span className="nom-court">{m.court}</span>
          </button>
        ))}
      </div>

      <div className="tapis">
        {mode === 'plan' ? (
          <Plan2D circuit={circuit} cat={cat} largeur={cotes.largeur} titre={`Plan du circuit ${circuit.nom}`} />
        ) : (
          <Suspense fallback={<p className="avis">On pose les rails…</p>}>
            <Vue3D circuit={circuit} cat={cat} largeur={cotes.largeur} vue={mode} />
          </Suspense>
        )}
      </div>
      {mode !== 'plan' && (
        // À l'impression, la vue 3D ne sort pas : on imprime toujours le plan.
        <div className="tapis pour-impression">
          <Plan2D circuit={circuit} cat={cat} largeur={cotes.largeur} titre={`Plan du circuit ${circuit.nom}`} />
        </div>
      )}
      <Legende presents={infos.presents} />
      {piece && <DansLaPiece circuit={circuit} cat={cat} piece={piece} largeur={cotes.largeur} />}

      {/* L'action principale juste sous le plan : elle ne se cherche plus deux écrans plus bas, après les listes. */}
      <div className="actions">
        {infos.defauts.length === 0 && (
          <button
            type="button"
            className="bouton principal"
            // Un nouveau montage commence : la fête du précédent est finie (`monter` l'efface).
            onClick={() => monter(true)}
          >
            <Icone nom="monter" />
            {reprise ? typo(`Reprendre le montage : pièce ${reprise.etape + 1} sur ${circuit.elements.length}`) : 'Monter ce circuit'}
          </button>
        )}
        {reprise && infos.defauts.length === 0 && (
          <button
            type="button"
            className="bouton discret"
            onClick={() => {
              noterMontage(circuit, null)
              monter(true)
            }}
          >
            Recommencer au début
          </button>
        )}
        <BoutonMonte circuit={circuit} monte={monte} />
      </div>
      <Fete circuit={circuit} />

      {manque && (
        <div className="avis alerte" role="status">
          <h2>Il manque des pièces dans la caisse</h2>
          {liste(infos.manque)}
        </div>
      )}

      <h2>Les pièces à sortir</h2>
      {liste(infos.besoin)}

      {caisseConnue && !manque && Object.keys(infos.reste).length > 0 && (
        // Sur la feuille imprimée, seul compte ce qu'il faut sortir : le reste de la caisse n'y va pas.
        <div className="reste">
          <h2>Ce qui reste dans la caisse</h2>
          {liste(infos.reste)}
        </div>
      )}

      <div className="actions">
        <button type="button" className="bouton" aria-pressed={aime} onClick={() => basculerFavori(garde?.circuit ?? circuit)}>
          <Icone nom="coeur" />
          {aime ? 'Ne plus garder ce circuit' : 'Garder ce circuit'}
        </button>
        <button type="button" className="bouton" onClick={() => (dejaLui ? ouvrirAtelier() : enCours ? setDemande(true) : ouvrirAtelier(circuit))}>
          <Icone nom="crayon" />
          Modifier ce circuit
        </button>
      </div>
      {demande && enCours && (
        <div className="avis demande" role="alert">
          <p>
            Un circuit est déjà en cours dans l’atelier ({enCours.elements.length} {enCours.elements.length > 1 ? 'pièces' : 'pièce'}).
          </p>
          {brouillonAvant && (
            // Une seule place « de côté » : celui qui s'y trouve céderait la sienne, on le dit avant.
            <p>
              Le remplacer fera oublier le circuit mis de côté ({brouillonAvant.elements.length} {brouillonAvant.elements.length > 1 ? 'pièces' : 'pièce'}).
            </p>
          )}
          <div className="actions">
            <button type="button" className="bouton principal" onClick={() => ouvrirAtelier()}>
              Continuer le mien
            </button>
            <button type="button" className="bouton" onClick={() => ouvrirAtelier(circuit)}>
              Le remplacer par celui-ci
            </button>
          </div>
        </div>
      )}
      <div className="actions">
        <button type="button" className="bouton" onClick={() => window.print()}>
          Imprimer le plan et la liste des pièces
        </button>
      </div>
      <Partage circuit={circuit} />
      {/* La feuille imprimée est signée, et ramène au circuit : on la retrouve sur le frigo, on vise le code. */}
      <footer className="pied-impression">
        {qr && <div className="qr" role="img" aria-label="QR code du circuit" dangerouslySetInnerHTML={{ __html: qr }} />}
        <p>
          <span className="enseigne">
            <DessinLoco modele="electrique" visage />
            <span>TchouTchou</span>
          </span>
          {typo('Pour revoir ce circuit et le monter pièce par pièce, visez ce code avec un téléphone.')}
        </p>
      </footer>
    </section>
  )
}
