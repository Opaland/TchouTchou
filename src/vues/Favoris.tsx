import { Fragment, memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { nombreDeRails, type Catalogue, type Circuit } from '../domaine/circuit'
import { reprise, type Avancement } from '../domaine/montage'
import { compteur, etalage, ranger, titreDePile } from '../domaine/montes'
import { catalogue, indexer, totalVoie, type Inventaire } from '../domaine/pieces'
import { tunnelsVoulus } from '../domaine/demande'
import { aSortir, manquantes } from '../domaine/validation'
import type { Favori } from '../domaine/sauvegarde'
import { useJeuTranquille } from '../etat/jeuTranquille'
import { useMagasin } from '../etat/magasin'
import { QuiJoue } from './Profils'
import { estA } from '../domaine/profils'
import { Icone } from './Icone'
import { MarqueMonte } from './Monte'
import { NomCircuit } from './NomCircuit'
import { BoutonInventer } from './BoutonInventer'
import { BoutonDefis } from './Defis'
import { useSansDoubleAppui } from './appui'
import { Coeur } from './Coeur'
import { useCaisseDesAppuis } from './caisse'
import { useTunnelsALaMain } from './Decorer'
import { AccesInstaller } from './Installer'
import { direAvecLeRail } from './JeVeux'
import { PlaceAuSol } from './PlanPiece'
import { Plan2D } from './Plan2D'
import { typo } from './typo'

/** Au-delà, une pile ne se voit plus d'un coup d'œil : des raccourcis mènent à chacune. */
const BEAUCOUP = 10

interface Carte {
  favori: Favori
  retire: boolean
  cat: Catalogue
  largeur: number
  caisse: Inventaire
  /** La famille a saisi ses rails : sans eux, on ne sait pas ce qui manque. */
  connue: boolean
  /** Les tunnels à montrer sur un circuit : ceux que « Je veux… » demande, un sinon. */
  tunnels: number
  montage: Avancement | null
  /** Son cœur vient d'être touché. */
  toucher: (circuit: Circuit) => void
}

/** La carte d'un circuit gardé. Mémorisée : avec deux cents circuits, un cœur touché redessinait tous les plans. */
const Carte = memo(function Carte({ favori: { circuit, monte }, retire, cat, largeur, caisse, connue, tunnels, montage, toucher }: Carte) {
  const { ouvrir } = useMagasin.getState()
  // Montage en route avec des rails échangés : la carte montre et compte ceux-là, comme sa fiche.
  const adapte = useMemo(() => reprise(montage, circuit)?.elements, [montage, circuit])
  const suivi = useMemo(() => (adapte ? { ...circuit, elements: adapte } : circuit), [circuit, adapte])
  // Les mêmes appuis que sur sa fiche : la carte ne compte pas moins de pièces qu'elle.
  const aLaMain = useTunnelsALaMain(circuit, suivi, cat, largeur)
  const appuis = direAvecLeRail(aSortir(suivi, cat, caisse, tunnels, aLaMain), caisse)
  // Gardé avec une autre caisse, peut-être : on le dit ici, sans attendre l'ouverture de la fiche (issue 918).
  const manque = useMemo(() => (connue ? Object.values(manquantes(suivi, cat, caisse)).reduce((s, q) => s + q, 0) : 0), [connue, suivi, cat, caisse])
  return (
    <li data-carte={circuit.id} className={retire ? 'idee retire' : 'idee'}>
      <button type="button" className="apercu" onClick={() => ouvrir(circuit)} aria-label={`Ouvrir le circuit ${circuit.nom}`}>
        <Plan2D circuit={suivi} origine={circuit} cat={cat} largeur={largeur} titre={`Plan du circuit ${circuit.nom}`} vignette />
      </button>
      <div className="resume">
        <h3>{typo(circuit.nom)}</h3>
        {/* Deux circuits de même nom se distinguent par leur taille au sol. */}
        <p>
          {typo(`${nombreDeRails(suivi.elements)} rails${appuis ? ` et ${appuis}` : ''}`)}, <PlaceAuSol circuit={suivi} origine={circuit} cat={cat} largeur={largeur} />
        </p>
        {manque > 0 && <p className="manque-caisse">{typo(`Il manque ${manque} ${manque > 1 ? 'pièces' : 'pièce'} dans la caisse`)}</p>}
        {monte && <MarqueMonte monte={monte} />}
      </div>
      <Coeur nom={circuit.nom} garde={!retire} basculer={() => toucher(circuit)} />
      <NomCircuit circuit={circuit} retire={retire} />
    </li>
  )
})

export function Favoris() {
  const { favoris, oublies, laches, profil, profils, ecartes, cotes, montage, ouvrir, aller, basculerEcart, montrerCollection } = useMagasin()
  const tranquille = useJeuTranquille()
  const [dit, setDit] = useState('')
  const resume = useRef<HTMLElement>(null)
  // Venu de l'écran que les écartés ont vidé : la liste promise s'ouvre d'elle-même.
  // Au retour d'une fiche, elle est comme on l'avait laissée.
  const [deplie, setDeplie] = useState(() => useMagasin.getState().ecartesDeplies || useMagasin.getState().propositions?.length === 0)
  const sansDoubleAppui = useSansDoubleAppui()
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const caisse = useCaisseDesAppuis(cat)
  const connue = totalVoie(useMagasin((s) => s.inventaire), cat) > 0
  const tunnels = tunnelsVoulus(useMagasin((s) => s.inventaire), useMagasin((s) => s.voulu))
  // Un circuit qu'on vient de ne plus garder reste à sa place, prêt à être repris : rien ne remonte sous le doigt.
  // Avec des profils (issue 17), la boîte de celui qui joue ; celle de « Tout le monde » les a toutes.
  const etales = useMemo(() => etalage(favoris, oublies).filter((f) => estA(f, profil, profils) || laches.includes(f.circuit.id)), [favoris, oublies, laches, profil, profils])
  const piles = useMemo(() => ranger(etales), [etales])
  const retires = useMemo(() => {
    const partis = new Set(oublies.map((o) => o.favori))
    return new Set(etales.filter((f) => partis.has(f) || !estA(f, profil, profils)))
  }, [etales, oublies, profil, profils])
  const gardes = etales.filter((f) => !retires.has(f))

  const collection = !tranquille && (
    <button type="button" className="bouton" onClick={() => montrerCollection(true)}>
      <Icone nom="collection" />
      Ma collection
    </button>
  )

  // « 1 retiré » peut faire passer un titre à la ligne, au-dessus : la carte touchée reste sous le doigt.
  const touchee = useRef<{ carte: Element; haut: number } | null>(null)
  const toucher = useCallback((circuit: Circuit) => {
    const carte = document.querySelector(`[data-carte="${CSS.escape(circuit.id)}"]`)
    touchee.current = carte && { carte, haut: carte.getBoundingClientRect().top }
    useMagasin.getState().basculerFavori(circuit)
  }, [])
  useLayoutEffect(() => {
    const t = touchee.current
    touchee.current = null
    if (t?.carte.isConnected) window.scrollBy(0, t.carte.getBoundingClientRect().top - t.haut)
  }, [oublies, laches])

  // « Jeu tranquille » : une seule liste, sans compte ni ce qui reste à monter.
  const lesPiles = tranquille ? [{ cle: 'gardes', nom: 'Gardés', contenu: etales, titre: 'Circuits gardés' }] : [
    { cle: 'preferes', nom: 'Tes préférés', contenu: piles.preferes },
    { cle: 'a-monter', nom: 'À monter', contenu: piles.aMonter },
    { cle: 'montes', nom: 'Déjà montés', contenu: piles.montes },
  ]
    .filter((p) => p.contenu.length > 0)
    .map((p) => {
      const partis = p.contenu.filter((f) => retires.has(f)).length
      return { ...p, titre: titreDePile(p.nom, p.contenu.length - partis, partis) }
    })
  const versPile = (cle: string) => {
    const titre = document.getElementById(`pile-${cle}`)
    titre?.focus({ preventScroll: true })
    titre?.scrollIntoView({ block: 'start' })
  }

  return (
    <section className="page ecran-favoris">
      <h1>Mes circuits</h1>
      <AccesInstaller />
      <QuiJoue />
      {etales.length === 0 ? (
        <>
          <p className="avis">{typo('Aucun circuit gardé pour l’instant. Touche « Garder » sur un circuit qui te plaît, ou invente le tien.')}</p>
          <div className="actions">
            <button type="button" className="bouton principal" onClick={() => aller('idees')}>
              Voir les idées
            </button>
            <BoutonInventer />
            <BoutonDefis />
            {collection}
          </div>
        </>
      ) : (
        <>
          {!tranquille && (
            <p className="chapo bilan-montes">
              <Icone nom="drapeau" />
              {typo(compteur(gardes, retires.size))}
            </p>
          )}
          {/* En tête de liste : on n'a pas à défiler tous ses circuits pour en inventer un autre. */}
          <div className="actions entree-atelier">
            <BoutonInventer />
            <BoutonDefis />
            {collection}
          </div>
          {/* Boîte pleine : « Déjà montés » était à des dizaines d'écrans plus bas. */}
          {lesPiles.length > 1 && etales.length > BEAUCOUP && (
            <nav className="vers-piles" aria-label="Aller à">
              {lesPiles.map((p) => (
                <button key={p.cle} type="button" className="bouton" onClick={() => versPile(p.cle)}>
                  {p.nom}
                </button>
              ))}
            </nav>
          )}
          {lesPiles.map((p) => (
            <Fragment key={p.cle}>
              <h2 id={`pile-${p.cle}`} className="titre-pile" tabIndex={-1}>
                {p.titre}
              </h2>
              <ul className="idees" aria-label={p.titre}>
                {p.contenu.map((f) => (
                  <Carte key={f.circuit.id} favori={f} retire={retires.has(f)} cat={cat} largeur={cotes.largeur} caisse={caisse} connue={connue} tunnels={tunnels} montage={montage} toucher={toucher} />
                ))}
              </ul>
            </Fragment>
          ))}
        </>
      )}
      {(ecartes.length > 0 || dit) && (
        <details className="ecartes" open={deplie} onToggle={(e) => {
          setDeplie(e.currentTarget.open)
          useMagasin.setState({ ecartesDeplies: e.currentTarget.open })
        }}>
          <summary ref={resume}>{typo(`Circuits écartés (${ecartes.length})`)}</summary>
          {ecartes.length > 0 && <p className="note">{typo('Ils ne sont plus proposés dans « Idées ».')}</p>}
          <p className="note" role="status">
            {dit}
          </p>
          <ul>
            {/* Deux cents plans repliés ralentiraient la page pour rien. */}
            {deplie && ecartes.map((c) => (
              <li key={c.id} data-carte={c.id}>
                <button type="button" className="apercu" onClick={() => ouvrir(c)} aria-label={`Ouvrir le circuit ${c.nom}`}>
                  <Plan2D circuit={c} cat={cat} largeur={cotes.largeur} titre={`Plan du circuit ${c.nom}`} vignette />
                </button>
                <strong>{typo(c.nom)}</strong>
                <button
                  type="button"
                  className="bouton"
                  aria-label={`Proposer de nouveau : ${c.nom}`}
                  onClick={(e) =>
                    sansDoubleAppui(e, () => {
                      basculerEcart(c)
                      setDit(typo(`« ${c.nom} » peut de nouveau être proposé.`))
                      resume.current?.focus({ preventScroll: true })
                    })
                  }
                >
                  Proposer de nouveau
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
