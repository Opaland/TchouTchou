import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useJeu } from './jeu/etat'
import { dernierAjout, useMagasin, type Onglet } from './etat/magasin'
import { useSansJeu } from './etat/pause'
import { oublierPlace, rendrePlace, retenirPlace } from './etat/place'
import { rangerRecompenses, useJeuTranquille } from './etat/jeuTranquille'
import { accorder } from './etat/retour'
import { nommerEcran } from './etat/titre'
import { Atelier } from './vues/Atelier'
import { Collection } from './vues/Collection'
import { Croiser } from './vues/Croiser'
import { Defis } from './vues/Defis'
import { Icone, type NomIcone } from './vues/Icone'
import { Favoris } from './vues/Favoris'
import { FicheCircuit } from './vues/FicheCircuit'
import { Idees } from './vues/Idees'
import { Installer, PretSansReseau } from './vues/Installer'
import { Inventaire } from './vues/Inventaire'
import { Reves } from './vues/Reves'
import { MemoirePleine } from './vues/MemoirePleine'
import { Nouvelles } from './vues/Nouvelles'
import { Reglages } from './vues/Reglages'
import { SauvegardeAbimee } from './vues/SauvegardeAbimee'

// Le moteur de jeu ne s'exécute qu'à la première partie. Ses fichiers, eux, sont rangés d'avance avec le reste de
// l'application (`vite.config.ts`) : on peut jouer sans réseau, même sans y avoir jamais joué.
const Jeu = lazy(() => import('./jeu/vues/Jeu').then((m) => ({ default: m.Jeu })))

const ONGLETS: Array<{ id: Onglet; nom: string; couleur: string; icone: NomIcone }> = [
  { id: 'rails', nom: 'Mes rails', couleur: '#d63a2f', icone: 'caisse' },
  { id: 'idees', nom: 'Idées', couleur: '#2a5fb0', icone: 'idee' },
  { id: 'favoris', nom: 'Mes circuits', couleur: '#f2b632', icone: 'coeur' },
  { id: 'reglages', nom: 'Réglages', couleur: '#1f5f4a', icone: 'reglages' },
]

/** La liste d'où l'on ouvre une fiche : l'onglet, les défis, la collection ou les circuits de rêve. */
const laListe = (s: { onglet: Onglet; defis: boolean; collection: boolean; reves: boolean; croiser: boolean }) => (s.defis ? 'defis' : s.collection ? 'collection' : s.reves ? 'reves' : s.croiser ? 'croiser' : s.onglet)

export function App() {
  const { onglet, ouvert, atelier, defis, collection, reves, croiser, pieceOuverte, aller } = useMagasin()
  const jeu = useJeu((s) => s.ouvert)
  const jouer = useJeu((s) => s.jouer)
  // « Chef de gare » en pause (issue 1078) : une partie ouverte se referme, même mise en pause depuis un autre onglet.
  const sansJeu = useSansJeu()
  useLayoutEffect(() => {
    if (sansJeu && jeu) useJeu.getState().quitter()
  }, [sansJeu, jeu])
  // Atelier ou circuit ouvert : un écran de travail, où le menu se range.
  const range = atelier || defis || collection || reves || croiser || ouvert !== null
  // « Jeu tranquille » : un défi ou la collection encore ouverts se referment avant d'être peints.
  const tranquille = useJeuTranquille()
  useLayoutEffect(() => {
    if (tranquille) rangerRecompenses()
  }, [tranquille, atelier, defis, collection])
  // Le bouton « retour » du téléphone : l'historique repart d'accord avec ce qui est ouvert.
  useEffect(accorder, [])
  // Des pièces ajoutées depuis la fiche : les idées sont cherchées de nouveau, et ce qui est entré dans la caisse se dit en haut
  // de la liste. On y revient donc par le haut : à la place de la carte, le message restait hors de l'écran (issue 494).
  const parLeHaut = useRef(false)
  // La place dans la liste se note au moment où l'on ouvre un circuit.
  useEffect(
    () =>
      useMagasin.subscribe((s, avant) => {
        if (s.ouvert && !avant.ouvert && !avant.atelier) retenirPlace(laListe(avant), s.ouvert.id)
        // Ouverts du bas de « Mes rails » : en refermant, on y retrouve le bouton (issue 894).
        for (const ecran of ['reves', 'croiser'] as const) if (s[ecran] && !avant[ecran]) retenirPlace(avant.onglet, `ecran-${ecran}`)
        parLeHaut.current = !s.ouvert && avant.ouvert !== null && laListe(s) === 'idees' && dernierAjout(s)?.fiche === avant.ouvert.id
      }),
    [],
  )
  // Le même circuit, retourné ou renommé, n'est pas un nouvel écran : la page reste où elle est.
  const ficheOuverte = ouvert?.id ?? null
  // Chaque écran s'ouvre par le haut, même si l'on vient du bas d'une liste ; seul le retour d'une fiche rend sa place à la liste.
  useEffect(() => {
    // De retour sur la planche, elle se replace elle-même sur la vignette ouverte.
    const planche = collection && ficheOuverte === null && !atelier && useMagasin.getState().vignette !== null
    const ajoute = parLeHaut.current
    parLeHaut.current = false
    if (ajoute) oublierPlace()
    const veille = ficheOuverte === null && !atelier && !planche ? rendrePlace(laListe({ onglet, defis, collection, reves, croiser })) : null
    // De retour sur un onglet : ce qui n'a pas servi ne servira plus.
    if (ficheOuverte === null && !atelier && !defis && !collection && !reves && !croiser) oublierPlace()
    if (!veille && !planche) window.scrollTo(0, 0)
    // La carte ne reprend pas le focus : il va au titre, juste au-dessus du message.
    if (ajoute) document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true })
    return veille ?? undefined
  }, [onglet, ficheOuverte, atelier, defis, collection, reves, croiser])
  useEffect(() => {
    nommerEcran(pieceOuverte && (ouvert || onglet === 'idees') ? 'Ma pièce' : atelier ? 'L’atelier' : ouvert ? ouvert.nom : defis ? 'Les défis' : collection ? 'Ma collection' : reves ? 'Circuits de rêve' : croiser ? 'Croiser deux trains' : ONGLETS.find((o) => o.id === onglet)?.nom)
  }, [onglet, ouvert, atelier, defis, collection, reves, croiser, pieceOuverte])
  // La hauteur du menu, qui grandit avec la taille du texte : ce qui se colle au-dessus de lui la suit.
  const menu = useRef<HTMLElement>(null)
  useEffect(() => {
    const nav = menu.current
    if (!nav) return
    const mesurer = () => {
      document.documentElement.style.setProperty('--menu', `${nav.offsetHeight}px`)
      // Texte très agrandi : le menu prend déjà le sixième de l'écran, rien d'autre ne s'y colle (issues 793 et 985).
      document.documentElement.toggleAttribute('data-menu-haut', nav.offsetHeight > window.innerHeight / 6)
    }
    mesurer()
    const veille = new ResizeObserver(mesurer)
    veille.observe(nav)
    window.addEventListener('resize', mesurer)
    return () => {
      veille.disconnect()
      window.removeEventListener('resize', mesurer)
    }
  }, [range, jeu])
  // En changeant d'écran, le bouton touché disparaît, et le focus avec lui : il va au titre du nouvel écran (issue 899).
  // Une fiche peut en ouvrir une autre : c'est aussi un nouvel écran.
  const travail = atelier ? 'atelier' : ouvert ? `fiche ${ouvert.id}` : defis ? 'defis' : collection ? 'collection' : reves ? 'reves' : croiser ? 'croiser' : ''
  const avant = useRef(travail)
  useEffect(() => {
    if (avant.current === travail) return
    avant.current = travail
    // Déjà placé : la liste a rendu le focus à la carte d'où l'on vient (`rendrePlace`), la planche à sa vignette.
    const la = document.activeElement
    if (la && la !== document.body && document.querySelector('main')?.contains(la)) return
    const h1 = document.querySelector<HTMLElement>('main h1')
    if (!h1) return
    h1.tabIndex = -1
    h1.focus({ preventScroll: true })
  }, [travail])
  // Un lien de circuit illisible : on le dit, au lieu d'ouvrir l'application sans un mot.
  const [lienAbime] = useState(() => /[#&]circuit=/.test(window.location.hash) && !ouvert)
  if (jeu && !sansJeu) {
    return (
      <div className="appli circuit-ouvert">
        <main>
          <Suspense fallback={<p className="avis" role="status">Le jeu arrive…</p>}>
            <Jeu circuit={jeu.circuit} origine={jeu.origine} />
          </Suspense>
        </main>
      </div>
    )
  }
  return (
    <div className={range ? 'appli circuit-ouvert' : 'appli'}>
      <main>
        <MemoirePleine />
        {!range && <Nouvelles />}
        {/* Sur les onglets seulement : pas au milieu d'un montage, et les Réglages le disent déjà. */}
        {!range && onglet !== 'reglages' && <SauvegardeAbimee />}
        {lienAbime && !ouvert && !atelier && (
          <div className="page lien-abime">
            <p className="avis alerte" role="alert">
              Ce lien de circuit est abîmé : il n’a pas pu être ouvert. Demandez qu’on vous le renvoie.
            </p>
          </div>
        )}
        {atelier ? (
          <Atelier />
        ) : ouvert ? (
          <FicheCircuit key={ouvert.id} circuit={ouvert} />
        ) : defis ? (
          <Defis />
        ) : collection ? (
          <Collection />
        ) : reves ? (
          <Reves />
        ) : croiser ? (
          <Croiser />
        ) : onglet === 'rails' ? (
          <Inventaire />
        ) : onglet === 'idees' ? (
          <Idees />
        ) : onglet === 'favoris' ? (
          <Favoris />
        ) : (
          <Reglages />
        )}
        {/* Les écrans du parent, et tout en bas : rien ne bouge sous le doigt quand la proposition arrive. */}
        {!range && (onglet === 'rails' || onglet === 'favoris') && <Installer key={onglet} />}
      </main>
      {/* Réglages le dit déjà, en toutes lettres. */}
      <PretSansReseau key={onglet} ici={!range && onglet !== 'reglages'} />
      {/*
        Le menu est un petit train : chaque onglet est un wagon. Il se range
        quand un circuit ou l'atelier est ouvert : il recouvrait les commandes du train, et un
        doigt qui le frôlait faisait perdre le montage en cours.
      */}
      {!range && <nav className="train" aria-label="Menu principal" ref={menu}
        // À très grand texte le train défile : le wagon choisi au clavier se montre en entier.
        onFocus={(e) => e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })}>
        {ONGLETS.map((o) => (
          <button
            key={o.id}
            type="button"
            className="wagon"
            style={{ '--teinte': o.couleur } as React.CSSProperties}
            aria-current={onglet === o.id ? 'page' : undefined}
            onClick={() => aller(o.id)}
          >
            <Icone nom={o.icone} />
            <span className="nom-wagon">{o.nom}</span>
          </button>
        ))}
        {!sansJeu && (
          <button type="button" className="wagon" style={{ '--teinte': '#8a4fbf' } as React.CSSProperties} onClick={() => jouer()}>
            <Icone nom="locomotive" />
            <span className="nom-wagon">Jouer</span>
          </button>
        )}
      </nav>}
    </div>
  )
}
