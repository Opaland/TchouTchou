/** L'écran de jeu : la table en 3D, la mission en haut, les commandes en bas. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { VITESSES } from '../../domaine/conduite'
import type { Catalogue } from '../../domaine/circuit'
import { lirePreferences, ecrirePreferences } from '../../etat/preferences'
import { creerSon, type SonTrain } from '../../trois/son'
import { aiguillageBloque, avancer, basculer, commander, creerPartie, etoiles, inverser, type Niveau, type Partie } from '../domaine/partie'
import { aiguillages } from '../domaine/reseau'
import { distanceJusqua, longueurDe } from '../domaine/trains'
import { creerSceneJeu, VUES, webglDisponible, type SceneJeu, type Vue } from '../rendu/scene'
import { Forme } from './Forme'

interface Props {
  niveau: Niveau
  cat: Catalogue
  /** Le numéro affiché ; absent en jeu libre. */
  numero?: number
  gagne: (etoiles: number) => void
  suivant?: () => void
  retour: () => void
  /** En jeu libre : un second train qui roule tout seul, à ajouter ou retirer. La partie repart. */
  autreTrain?: { present: boolean; changer: () => void }
}

const NOMS_VUES: Record<Vue, string> = { table: 'Vue d’en haut', suivre: 'Suivre le train', cabine: 'Dans la cabine' }

interface Tableau {
  livres: number
  atteles: number
  temps: number
  etoiles: number
  choisi: string
  trains: Array<{ id: string; nom: string; couleur: string; vitesse: number; cran: number; aBord: string[] }>
  quais: Record<string, number>
  aiguillages: Array<{ id: string; bloque: boolean; voie: number; voies: number }>
}

function instantane(p: Partie, choisi: string): Tableau {
  return {
    livres: p.livres,
    atteles: p.atteles,
    temps: Math.floor(p.temps),
    etoiles: etoiles(p),
    choisi,
    trains: p.rames.filter((r) => r.pilote === 'joueur').map((r) => ({ id: r.id, nom: r.nom, couleur: r.couleur, vitesse: Math.round(r.vitesse), cran: r.cran, aBord: r.aBord.map((v) => v.vers) })),
    quais: Object.fromEntries(p.niveau.gares.map((g) => [g.id, p.quais.filter((v) => v.de === g.id).length])),
    aiguillages: aiguillages(p.reseau).map((a) => ({ id: a.id, bloque: aiguillageBloque(p, a.id), voie: p.aiguilles[a.id] ?? 0, voies: a.voies.length })),
  }
}

const premierTrain = (n: Niveau) => n.trains.find((t) => (t.pilote ?? 'joueur') === 'joueur')!.id

export function PartieEcran({ niveau, cat, numero, gagne, suivant, retour, autreTrain }: Props) {
  const toile = useRef<HTMLCanvasElement>(null)
  const partie = useRef<Partie | null>(null)
  const scene = useRef<SceneJeu | null>(null)
  const son = useRef<SonTrain | null>(null)
  const choisi = useRef(premierTrain(niveau))
  const [essai, setEssai] = useState(0)
  const [tableau, setTableau] = useState<Tableau>(() => instantane(creerPartie(niveau, cat), premierTrain(niveau)))
  const [vue, setVue] = useState<Vue>('table')
  const [message, setMessage] = useState('')
  const [avecSon, setAvecSon] = useState(() => lirePreferences().son)
  const [panne, setPanne] = useState(() => !webglDisponible())
  const gagneRef = useRef(gagne)
  useEffect(() => {
    gagneRef.current = gagne
  }, [gagne])

  const rafraichir = useCallback(() => {
    if (partie.current) setTableau(instantane(partie.current, choisi.current))
  }, [])

  const bascule = useCallback(
    (id: string) => {
      const p = partie.current
      if (!p || p.gagnee) return
      if (!basculer(p, id)) setMessage('Un train est dessus : attends qu’il soit passé.')
      rafraichir()
    },
    [rafraichir],
  )

  useEffect(() => {
    if (panne || !toile.current) return
    const p = creerPartie(niveau, cat)
    partie.current = p
    choisi.current = premierTrain(niveau)
    let depuis = 1
    let dessin: SceneJeu
    try {
      dessin = creerSceneJeu(toile.current, () => partie.current!, cat, {
        calme: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        aiguillage: bascule,
        image: (dt) => {
          avancer(p, dt)
          const moi = p.rames.find((r) => r.id === choisi.current)
          son.current?.definirVitesse(moi ? moi.vitesse / VITESSES.vite : 0)
          let change = false
          for (const e of p.evenements.splice(0)) {
            change = true
            if (e.genre === 'boum') setMessage('Boum ! Change de sens pour repartir.')
            if (e.genre === 'attele') setMessage('Le wagon est accroché !')
            if (e.genre === 'butoir') setMessage('Fin de la voie. Change de sens.')
            if (e.genre === 'monte') {
              setMessage(`${e.combien} ${e.combien > 1 ? 'voyageurs montent' : 'voyageur monte'} !`)
              son.current?.monter(e.combien)
            }
            if (e.genre === 'arrive') {
              setMessage(`${e.combien} ${e.combien > 1 ? 'voyageurs sont arrivés' : 'voyageur est arrivé'} !`)
              son.current?.tinter()
            }
            if (e.genre === 'gagne') gagneRef.current(etoiles(p))
          }
          depuis += dt
          if (change || depuis > 0.15) {
            depuis = 0
            setTableau(instantane(p, choisi.current))
          }
        },
      })
    } catch {
      queueMicrotask(() => setPanne(true))
      return
    }
    scene.current = dessin
    dessin.choisir(choisi.current)
    // Les parcours de test lisent l'état par là, sans rien coûter à chaque image.
    const c = toile.current
    Object.assign(c, {
      // `devant` : à combien du milieu du premier train se trouve chaque gare, en suivant les aiguillages.
      devant: () => {
        const moi = p.rames.find((r) => r.id === choisi.current)!
        return Object.fromEntries(p.niveau.gares.map((g) => [g.id, distanceJusqua(p.reseau, p.aiguilles, moi, g.seg, g.s, 9000)]).map(([id, d]) => [id, d === null ? null : (d as number) + longueurDe(moi) / 2]))
      },
      sonde: () => ({ ...dessin.sonde(), livres: p.livres, gagnee: p.gagnee, temps: p.temps, aiguilles: p.aiguilles, rames: p.rames.map((r) => ({ id: r.id, vitesse: r.vitesse, cran: r.cran, chemin: r.chemin.map((t) => t.seg) })) }),
    })
    return () => {
      dessin.detruire()
      scene.current = null
    }
  }, [niveau, cat, essai, panne, bascule])

  // Le son : seulement après un appui, le navigateur ne l'autorise pas avant.
  const reveiller = useCallback(() => {
    if (!avecSon || document.hidden) return
    son.current ??= creerSon(lirePreferences().modele)
    son.current?.definirPause(false)
  }, [avecSon])
  useEffect(() => {
    if (navigator.userActivation?.hasBeenActive) reveiller()
    const veille = () => son.current?.definirPause(document.hidden)
    document.addEventListener('visibilitychange', veille)
    return () => {
      document.removeEventListener('visibilitychange', veille)
      son.current?.fermer()
      son.current = null
    }
  }, [reveiller])

  const conduire = useCallback(
    (cran: -1 | 1 | 3) => {
      const p = partie.current
      if (!p) return
      reveiller()
      commander(p, choisi.current, cran)
      setMessage('')
      rafraichir()
    },
    [rafraichir, reveiller],
  )
  const changerDeSens = useCallback(() => {
    const p = partie.current
    if (!p) return
    if (!inverser(p, choisi.current)) setMessage('Arrête d’abord le train.')
    else setMessage('Le train repart dans l’autre sens.')
    rafraichir()
  }, [rafraichir])
  const prendre = useCallback(
    (id: string) => {
      choisi.current = id
      scene.current?.choisir(id)
      rafraichir()
    },
    [rafraichir],
  )
  const changerDeVue = useCallback(() => {
    const v = VUES[(VUES.indexOf(vue) + 1) % VUES.length]!
    scene.current?.definirVue(v)
    setVue(v)
  }, [vue])
  const klaxonner = useCallback(() => {
    reveiller()
    son.current?.avertir()
  }, [reveiller])
  const recommencer = () => {
    setEssai((e) => e + 1)
    setVue('table')
    setMessage('')
  }
  const basculerSon = () => {
    ecrirePreferences({ ...lirePreferences(), son: !avecSon })
    setAvecSon(!avecSon)
    if (avecSon) {
      son.current?.fermer()
      son.current = null
    }
  }

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      // Sur un bouton, Entrée et Espace restent les siens.
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const k = e.key.toLowerCase()
      const moi = partie.current?.rames.find((r) => r.id === choisi.current)
      if (k === 'arrowup') conduire(moi && moi.cran > 0 ? 3 : 1)
      else if (k === 'arrowdown') conduire(-1)
      else if (k === 'r') changerDeSens()
      else if (k === 'c') changerDeVue()
      else if (k === 'k') klaxonner()
      else if (/^[1-9]$/.test(k)) {
        const a = partie.current && aiguillages(partie.current.reseau)[Number(k) - 1]
        if (a) bascule(a.id)
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [conduire, changerDeSens, changerDeVue, klaxonner, bascule])

  const moi = tableau.trains.find((t) => t.id === tableau.choisi) ?? tableau.trains[0]!
  const gare = (id: string) => niveau.gares.find((g) => g.id === id)!
  const fini = tableau.etoiles > 0

  if (panne) {
    return (
      <section className="page">
        <p className="avis">Cet appareil ne sait pas afficher la 3D : le jeu ne peut pas démarrer.</p>
        <button type="button" className="bouton" onClick={retour}>Retour</button>
      </section>
    )
  }

  return (
    <div className="jeu-partie" onPointerDownCapture={reveiller}>
      <div className="jeu-scene">
      <canvas ref={toile} className="jeu-toile" role="img" aria-label="La table de rails en trois dimensions" />
      <header className="jeu-haut">
        <button type="button" className="jeu-rond" aria-label="Retour" onClick={retour}>←</button>
        <div className="jeu-mission">
          <h1>{numero ? `${numero}. ${niveau.nom}` : niveau.nom}</h1>
          <p>{niveau.consigne}</p>
        </div>
        <div className="jeu-compte">
          <strong data-testid="livres">{tableau.livres}/{niveau.voyageurs.length}</strong>
          <span>arrivés</span>
          {(niveau.aAtteler ?? 0) > 0 && <span>wagon {tableau.atteles}/{niveau.aAtteler}</span>}
        </div>
      </header>
      <ul className="jeu-gares" aria-label="Les gares et ceux qui attendent">
        {niveau.gares.map((g) => (
          <li key={g.id}>
            <Forme forme={g.forme} couleur={g.couleur} />
            <span>{g.nom}</span>
            {(tableau.quais[g.id] ?? 0) > 0 && <b aria-label={`${tableau.quais[g.id]} attendent`}>{tableau.quais[g.id]}</b>}
          </li>
        ))}
      </ul>
      <div className="jeu-outils">
        <button type="button" className="jeu-rond" aria-label={`Changer de vue (${NOMS_VUES[vue]})`} onClick={changerDeVue}>👁</button>
        <button type="button" className="jeu-rond" aria-pressed={avecSon} aria-label="Son" onClick={basculerSon}>{avecSon ? '🔊' : '🔇'}</button>
        <button type="button" className="jeu-rond" aria-label="Recommencer" onClick={recommencer}>↺</button>
        {autreTrain && (
          <button type="button" className="jeu-rond" aria-pressed={autreTrain.present} aria-label="Un train qui roule tout seul" onClick={autreTrain.changer}>🚂</button>
        )}
      </div>
      <p className="jeu-message" role="status">{message}</p>
      </div>
      <footer className="jeu-bas">
        {tableau.aiguillages.length > 0 && (
          <div className="jeu-aiguillages" role="group" aria-label="Aiguillages">
            {tableau.aiguillages.map((a, i) => (
              <button key={a.id} type="button" disabled={a.bloque} onClick={() => bascule(a.id)} aria-label={`Aiguillage ${i + 1} : voie ${a.voie + 1} sur ${a.voies}${a.bloque ? ', occupé' : ''}`}>
                ⑂{i + 1}<small>{a.voie + 1}</small>
              </button>
            ))}
          </div>
        )}
        {tableau.trains.length > 1 && (
          <div className="jeu-trains" role="group" aria-label="Choisir le train">
            {tableau.trains.map((t) => (
              <button key={t.id} type="button" aria-pressed={t.id === tableau.choisi} style={{ '--teinte': t.couleur } as React.CSSProperties} onClick={() => prendre(t.id)}>
                {t.nom}
              </button>
            ))}
          </div>
        )}
        <div className="jeu-abord" aria-label={`À bord : ${moi.aBord.length}`}>
          {moi.aBord.map((v, i) => <Forme key={i} forme={gare(v).forme} couleur={gare(v).couleur} />)}
        </div>
        <div className="jeu-commandes" role="group" aria-label="Conduire le train">
          <button type="button" className="stop" aria-pressed={moi.cran < 0} onClick={() => conduire(-1)}>Arrêt</button>
          <button type="button" aria-pressed={moi.cran === 1} onClick={() => conduire(1)}>Doucement</button>
          <button type="button" aria-pressed={moi.cran === 3} onClick={() => conduire(3)}>Vite</button>
          <button type="button" className="sens" disabled={moi.vitesse > 0} onClick={changerDeSens}>Changer de sens</button>
          <button type="button" className="klaxon" aria-label="Klaxon" onClick={klaxonner}>📣</button>
        </div>
      </footer>
      {fini && (
        <div className="jeu-voile" role="dialog" aria-modal="true" aria-labelledby="jeu-bravo">
          <div className="jeu-bravo">
            <h2 id="jeu-bravo">Bravo !</h2>
            <p className="jeu-etoiles" aria-label={`${tableau.etoiles} étoiles sur 3`}>{'★'.repeat(tableau.etoiles)}<span>{'★'.repeat(3 - tableau.etoiles)}</span></p>
            <p>{tableau.temps} s</p>
            {suivant && <button type="button" className="bouton principal" autoFocus onClick={suivant}>Niveau suivant</button>}
            <button type="button" className="bouton" onClick={recommencer}>Rejouer</button>
            <button type="button" className="bouton" onClick={retour}>Retour</button>
          </div>
        </div>
      )}
    </div>
  )
}
