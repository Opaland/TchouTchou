/** L'écran de jeu : la table en 3D, la mission en haut, les commandes en bas. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { VITESSES } from '../../domaine/conduite'
import type { Catalogue } from '../../domaine/circuit'
import { lirePreferences, ecrirePreferences } from '../../etat/preferences'
import { creerSon, type SonTrain } from '../../trois/son'
import { aiguillageBloque, avancer, bilan, gareSous, basculer, commander, creerPartie, etoiles, etoilesEnJeu, inverser, type Niveau, type Partie } from '../domaine/partie'
import { sensVoie, type SensVoie } from '../domaine/places'
import { recordGarde, type Etoiles as Records, type Joueur } from '../progression'
import { aiguillages } from '../domaine/reseau'
import { distanceJusqua, longueurDe } from '../domaine/trains'
import { AMBIANCES, DESSINS_AMBIANCES, garderAmbiance, lireAmbiance, NOMS_AMBIANCES } from '../ambiance'
import { creerSceneJeu, VUES, type OptionsScene, type SceneJeu, type Vue } from '../rendu/scene'
import { webglDisponible } from '../../babylon/socle'
import { Etoiles } from './Etoiles'
import { Forme } from './Forme'
import { Branche, Picto } from './Picto'
import { jouerChoc, jouerFete, preparerBruits } from './bruits'
import { typo } from '../../vues/typo'

interface Props {
  niveau: Niveau
  cat: Catalogue
  /** Le numéro affiché ; absent en jeu libre. */
  numero?: number
  /** Qui joue : ses étoiles sont gardées. Absent en jeu libre. */
  joueur?: { nom: string; dessin: string }
  /** Ses étoiles déjà gardées : une partie moins bonne rappelle qu'elles restent. Absent en jeu libre. */
  records?: Records
  /** À qui passer la main sur la carte de fin : le niveau repart, pour lui. */
  relais?: { autres: ReadonlyArray<{ id: Joueur; nom: string; dessin: string }>; passer: (j: Joueur) => void }
  gagne: (etoiles: number) => void
  suivant?: () => void
  retour: () => void
  /** En jeu libre : un second train qui roule tout seul, à ajouter ou retirer. La partie repart. */
  autreTrain?: { present: boolean; changer: () => void }
  /** En jeu libre : le circuit tel que sa fiche le montre. */
  fiche?: OptionsScene['fiche']
}

const NOMS_VUES: Record<Vue, string> = { table: 'Vue d’en haut', suivre: 'Suivre le train', cabine: 'Dans la cabine' }

interface Tableau {
  livres: number
  atteles: number
  bilan: ReturnType<typeof bilan>
  etoiles: number
  score: number
  choisi: string
  /** Rien n'a encore été touché : le jeu attend l'enfant. */
  attend: boolean
  /** Le bouton qui clignote : pour partir, à chaque niveau ; et pour s'arrêter, au premier. */
  lecon: 'partir' | 'arreter' | null
  trains: Array<{ id: string; nom: string; couleur: string; vitesse: number; cran: number; aBord: string[] }>
  quais: Record<string, number>
  aiguillages: Array<{ id: string; bloque: boolean; voie: number; voies: number; sens: SensVoie }>
}

/** Sans lire : « pars », puis « arrête-toi » quand une gare où il y a à faire approche. */
function lecon(p: Partie, choisi: string): Tableau['lecon'] {
  const moi = p.rames.find((r) => r.id === choisi)!
  if (p.gagnee) return null
  if (moi.cran <= 0 && moi.vitesse === 0) return 'partir'
  const utile = p.niveau.gares.some((g) => {
    if (!p.quais.some((v) => v.de === g.id) && !moi.aBord.some((v) => v.vers === g.id)) return false
    const d = distanceJusqua(p.reseau, p.aiguilles, moi, g.seg, g.s, 450)
    return d !== null && d > 60
  })
  return utile && moi.cran > 0 ? 'arreter' : null
}

function instantane(p: Partie, choisi: string): Tableau {
  return {
    attend: !p.commencee,
    lecon: !p.commencee ? 'partir' : p.niveau.id === 'depart' ? lecon(p, choisi) : null,
    livres: p.livres,
    atteles: p.atteles,
    bilan: bilan(p),
    etoiles: etoiles(p),
    score: etoilesEnJeu(p),
    choisi,
    trains: p.rames.filter((r) => r.pilote === 'joueur').map((r) => ({ id: r.id, nom: r.nom, couleur: r.couleur, vitesse: Math.round(r.vitesse), cran: r.cran, aBord: r.aBord.map((v) => v.vers) })),
    quais: Object.fromEntries(p.niveau.gares.map((g) => [g.id, p.quais.filter((v) => v.de === g.id).length])),
    aiguillages: aiguillages(p.reseau).map((a) => ({ id: a.id, bloque: aiguillageBloque(p, a.id), voie: p.aiguilles[a.id] ?? 0, voies: a.voies.length, sens: sensVoie(p.reseau, a, p.aiguilles[a.id] ?? 0) })),
  }
}

/** Des phrases courtes : un enfant qui déchiffre doit pouvoir les lire. */
function lignes({ boums, temps, limite, sansChoc, aTemps }: Tableau['bilan']): Array<[reussie: boolean, texte: string]> {
  const s = (n: number) => `${n}\u00a0s`
  return [
    [true, 'Mission réussie'],
    [sansChoc, sansChoc ? 'Aucun « Boum ! »' : `${boums} « Boum ! » : il en faut zéro`],
    [aTemps, aTemps ? `${s(temps)} : dans les ${s(limite)}` : `${s(temps)} : il fallait ${s(limite)}`],
  ]
}

const ENCORE = 'Appuie encore pour tout recommencer.'

/** Le bouton que la carte de fin met sous la touche Entrée : une fois, à son arrivée. */
const viser = (b: HTMLButtonElement | null) => b?.focus({ preventScroll: true })

const premierTrain = (n: Niveau) => n.trains.find((t) => (t.pilote ?? 'joueur') === 'joueur')!.id

export function PartieEcran({ niveau, cat, numero, joueur, records, relais, gagne, suivant, retour, autreTrain, fiche }: Props) {
  const toile = useRef<HTMLCanvasElement>(null)
  const partie = useRef<Partie | null>(null)
  const scene = useRef<SceneJeu | null>(null)
  const son = useRef<SonTrain | null>(null)
  const choisi = useRef(premierTrain(niveau))
  const [essai, setEssai] = useState(0)
  const [tableau, setTableau] = useState<Tableau>(() => instantane(creerPartie(niveau, cat), premierTrain(niveau)))
  const [vue, setVue] = useState<Vue>('table')
  const [message, setMessage] = useState('')
  const [choc, setChoc] = useState(false)
  const [aConfirmer, setAConfirmer] = useState(false)
  const titre = useRef<HTMLHeadingElement>(null)
  useEffect(() => titre.current?.focus(), [])
  // Un message dit ce qui vient d'arriver, puis laisse la table libre.
  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => setMessage(''), 6000)
    return () => clearTimeout(t)
  }, [message])
  useEffect(() => {
    if (!aConfirmer) return
    const t = setTimeout(() => {
      setAConfirmer(false)
      setMessage((m) => (m === ENCORE ? '' : m))
    }, 3000)
    return () => clearTimeout(t)
  }, [aConfirmer])
  const [avecSon, setAvecSon] = useState(() => lirePreferences().son)
  const [panne, setPanne] = useState(() => !webglDisponible())
  const [ambiance, setAmbiance] = useState(lireAmbiance)
  const gagneRef = useRef(gagne)
  useEffect(() => {
    gagneRef.current = gagne
  }, [gagne])

  const sonPermis = useRef(avecSon)
  useEffect(() => {
    sonPermis.current = avecSon
  }, [avecSon])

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
    let roulait = false
    let dessin: SceneJeu
    try {
      dessin = creerSceneJeu(toile.current, () => partie.current!, cat, {
        calme: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        fumee: lirePreferences().fumee,
        aiguillage: bascule,
        ambiance: lireAmbiance(),
        fiche,
        image: (dt) => {
          avancer(p, dt)
          const moi = p.rames.find((r) => r.id === choisi.current)
          son.current?.definirVitesse(moi && !p.gagnee ? moi.vitesse / VITESSES.vite : 0)
          // Arrêté loin de toute gare : le dire, sinon rien ne se passe et on ne sait pas pourquoi.
          const arrete = Boolean(moi && roulait && moi.vitesse === 0 && moi.cran < 0 && !gareSous(p, moi))
          roulait = Boolean(moi && moi.vitesse > 0)
          if (arrete) setMessage('Pas de gare ici : arrête-toi à côté d’une gare.')
          let change = false
          for (const e of p.evenements.splice(0)) {
            change = true
            if (e.genre === 'boum') {
              setMessage(niveau.id === 'libre' ? '💥 Boum ! Demi-tour, puis Doucement.' : '💥 Boum ! Change de sens.')
              setChoc(true)
              if (sonPermis.current) jouerChoc()
            }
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
            if (e.genre === 'gagne') {
              gagneRef.current(etoiles(p))
              if (sonPermis.current) jouerFete()
            }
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
      scruter: () => dessin.scruter(),
      // `devant` : à combien du milieu du premier train se trouve chaque gare, en suivant les aiguillages.
      devant: () => {
        const moi = p.rames.find((r) => r.id === choisi.current)!
        return Object.fromEntries(p.niveau.gares.map((g) => [g.id, distanceJusqua(p.reseau, p.aiguilles, moi, g.seg, g.s, 9000)]).map(([id, d]) => [id, d === null ? null : (d as number) + longueurDe(moi) / 2]))
      },
      sonde: () => ({ ...dessin.sonde(), rails: p.niveau.reseau.segments.reduce((n, s) => n + s.elements.length, 0), livres: p.livres, gagnee: p.gagnee, temps: p.temps, commencee: p.commencee, aiguilles: p.aiguilles, rames: p.rames.map((r) => ({ id: r.id, vitesse: r.vitesse, cran: r.cran, chemin: r.chemin.map((t) => t.seg) })) }),
    })
    return () => {
      dessin.detruire()
      scene.current = null
    }
  }, [niveau, cat, essai, panne, bascule, fiche])

  // Le son : seulement après un appui, le navigateur ne l'autorise pas avant.
  const reveiller = useCallback(() => {
    if (!avecSon || document.hidden) return
    preparerBruits()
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
      setAConfirmer(false)
      setMessage('')
      setChoc(false)
      rafraichir()
    },
    [rafraichir, reveiller],
  )
  const changerDeSens = useCallback(() => {
    const p = partie.current
    if (!p) return
    if (!inverser(p, choisi.current)) setMessage('Arrête d’abord le train.')
    else {
      setMessage('Le train repart dans l’autre sens.')
      setChoc(false)
    }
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
  const changerDAmbiance = useCallback(() => {
    const a = AMBIANCES[(AMBIANCES.indexOf(ambiance) + 1) % AMBIANCES.length]!
    garderAmbiance(a)
    scene.current?.definirAmbiance(a)
    setAmbiance(a)
  }, [ambiance])
  const klaxonner = useCallback(() => {
    setAConfirmer(false)
    reveiller()
    son.current?.avertir()
  }, [reveiller])
  const recommencer = () => {
    setChoc(false)
    setAConfirmer(false)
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
      if (e.ctrlKey || e.metaKey || e.altKey || partie.current?.gagnee) return
      const k = e.key.toLowerCase()
      const moi = partie.current?.rames.find((r) => r.id === choisi.current)
      if (k === 'arrowup') conduire(moi && moi.cran > 0 ? 3 : 1)
      else if (k === 'arrowdown') conduire(-1)
      else if (k === 'r') changerDeSens()
      else if (k === 'c') changerDeVue()
      else if (k === 'k') klaxonner()
      else if (k === 'm') changerDAmbiance()
      else if (/^[1-9]$/.test(k)) {
        const a = partie.current && aiguillages(partie.current.reseau)[Number(k) - 1]
        if (a) bascule(a.id)
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [conduire, changerDeSens, changerDeVue, changerDAmbiance, klaxonner, bascule])

  const moi = tableau.trains.find((t) => t.id === tableau.choisi) ?? tableau.trains[0]!
  const gare = (id: string) => niveau.gares.find((g) => g.id === id)!
  const fini = tableau.etoiles > 0
  const record = records && fini ? recordGarde(records, niveau.id, tableau.etoiles) : null
  const autres = relais?.autres ?? []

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
      <header className="jeu-haut" inert={fini}>
        <button type="button" className="jeu-rond" aria-label="Retour" onClick={retour}>←</button>
        <div className="jeu-mission">
          <h1 ref={titre} tabIndex={-1}>{numero ? `${numero}. ${niveau.nom}` : niveau.nom}</h1>
          <p>{niveau.consigne}</p>
        </div>
        <div className="jeu-compte">
          <strong data-testid="livres">{tableau.livres}/{niveau.voyageurs.length}</strong>
          <span>arrivés</span>
          {(niveau.aAtteler ?? 0) > 0 && <span>wagon {tableau.atteles}/{niveau.aAtteler}</span>}
          {joueur && (
            <span className="jeu-joueur">
              <b role="img" aria-label={`Joueur : ${joueur.nom}`}>{joueur.dessin}</b>
              <Etoiles n={tableau.score} label="Score" />
            </span>
          )}
        </div>
      </header>
      <div className="jeu-bandeau" inert={fini}>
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
        <button type="button" className="jeu-rond" aria-label={`Changer de vue (${NOMS_VUES[vue]})`} onClick={changerDeVue}><Picto nom="vue" /></button>
        <button type="button" className="jeu-rond" aria-pressed={avecSon} aria-label="Son" onClick={basculerSon}><Picto nom={avecSon ? 'son' : 'muet'} /></button>
        {/* Dans la rangée des outils, pas sur la table : il y cacherait un aiguillage. */}
        <button type="button" className="jeu-rond jeu-temps" aria-label={`Changer le temps (${NOMS_AMBIANCES[ambiance]})`} onClick={changerDAmbiance}>
          <span aria-hidden="true">{DESSINS_AMBIANCES[ambiance]}</span>
        </button>
        {/* Un doigt qui traîne n'efface pas la partie : il faut appuyer deux fois. */}
        <button type="button" className={aConfirmer ? 'jeu-rond sur' : 'jeu-rond'} aria-label="Recommencer" onClick={() => {
          if (aConfirmer) recommencer()
          else {
            setAConfirmer(true)
            setMessage(ENCORE)
          }
        }}><Picto nom="encore" /></button>
        {autreTrain && (
          <button type="button" className="jeu-rond" aria-pressed={autreTrain.present} aria-label="Un train qui roule tout seul" onClick={autreTrain.changer}><Picto nom="train" /></button>
        )}
      </div>
      </div>
      <div className="jeu-scene" inert={fini}>
        <canvas ref={toile} className="jeu-toile" role="img" aria-label="La table de rails en trois dimensions" />
        {/* Rien ne bouge avant le premier geste : son animal et la flèche du bouton qui clignote le disent sans lire. */}
        <p className="jeu-message" role="status">{message || (tableau.attend && <span className="jeu-a-toi">{joueur && <span aria-hidden="true">{joueur.dessin}</span>}<Picto nom="doucement" />À toi !</span>)}</p>
      </div>
      <footer className="jeu-bas" inert={fini}>
        {/* Si la place manque, ce bloc défile : les commandes de conduite, elles, restent à l’écran. */}
        <div className="jeu-reglages">
        {tableau.aiguillages.length > 0 && (
          <div className="jeu-aiguillages" role="group" aria-label="Aiguillages">
            {tableau.aiguillages.map((a, i) => (
              <button key={a.id} type="button" aria-disabled={a.bloque} onClick={() => bascule(a.id)} aria-label={`Aiguillage ${i + 1} : voie ${a.voie + 1} sur ${a.voies}${a.bloque ? ', occupé' : ''}`}>
                <b>{i + 1}</b>
                <Branche sens={a.sens} />
              </button>
            ))}
          </div>
        )}
        {tableau.trains.length > 1 && (
          <div className="jeu-trains" role="group" aria-label="Choisir le train">
            {tableau.trains.map((t, i) => (
              <button key={t.id} type="button" aria-pressed={t.id === tableau.choisi} style={{ '--teinte': t.couleur } as React.CSSProperties} onClick={() => prendre(t.id)}>
                <b className="jeu-lettre" aria-hidden="true">{'AB'[i]}</b> {t.nom}
              </button>
            ))}
          </div>
        )}
        <div className="jeu-abord" aria-label={`À bord : ${moi.aBord.length}`}>
          {moi.aBord.map((v, i) => <Forme key={i} forme={gare(v).forme} couleur={gare(v).couleur} />)}
        </div>
        </div>
        <div className="jeu-commandes" role="group" aria-label="Conduire le train">
          <button type="button" className={tableau.lecon === 'arreter' ? 'stop appel' : 'stop'} aria-pressed={moi.cran < 0} onClick={() => conduire(-1)}><Picto nom="arret" />Arrêt</button>
          <button type="button" className={tableau.lecon === 'partir' ? 'appel' : undefined} aria-pressed={moi.cran === 1} onClick={() => conduire(1)}><Picto nom="doucement" />Doucement</button>
          <button type="button" aria-pressed={moi.cran === 3} onClick={() => conduire(3)}><Picto nom="vite" />Vite</button>
          <button type="button" className={choc ? 'sens appel' : 'sens'} aria-label="Changer de sens" disabled={moi.vitesse > 0} onClick={changerDeSens}><Picto nom="sens" />Demi-tour</button>
          <button type="button" className="klaxon" aria-label="Klaxon" onClick={klaxonner}><Picto nom="klaxon" />Klaxon</button>
        </div>
      </footer>
      {fini && (
        <div className="jeu-voile" role="dialog" aria-modal="true" aria-labelledby="jeu-bravo">
          <div className="jeu-confettis" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}</div>
          <div className="jeu-bravo">
            <div className="jeu-vainqueur">
              {joueur && <span role="img" aria-label={joueur.nom}>{joueur.dessin}</span>}
              <h2 id="jeu-bravo">Bravo !</h2>
            </div>
            <p className="jeu-etoiles" aria-label={`${tableau.etoiles} étoiles sur 3`}>{'★'.repeat(tableau.etoiles)}<span>{'☆'.repeat(3 - tableau.etoiles)}</span></p>
            {record && <p className="jeu-record"><span aria-hidden="true">🏆 Ton record : </span><Etoiles n={record} label="Ton record" /></p>}
            {/* Une ligne par étoile : ce qui l'a donnée, ou ce qu'il fallait faire. */}
            <ul className="jeu-bilan">
              {lignes(tableau.bilan).map(([reussie, texte]) => (
                <li key={texte}>
                  <span className="jeu-etoiles" role="img" aria-label={reussie ? 'Étoile gagnée' : 'Étoile manquée'}>{reussie ? '★' : <span>☆</span>}</span>
                  {typo(texte)}
                </li>
              ))}
            </ul>
            {/* Collés au bas de la carte : à texte agrandi, le bilan défile dessous, eux restent sous le doigt. */}
            <div className="jeu-suite">
              {suivant && <button type="button" className="bouton principal" ref={viser} onClick={suivant}>Niveau suivant</button>}
              {/* Sans lire : la même flèche que « Rejouer », et l'animal de celui qui prend la main. */}
              {autres.length > 0 && (
                <div className="jeu-relais" role="group" aria-label="À qui le tour ?">
                  {autres.map((j) => (
                    <button key={j.id} type="button" className="bouton" aria-label={`Au tour de ${j.nom}`} onClick={() => relais!.passer(j.id)}>
                      <span aria-hidden="true">{j.dessin}</span>
                      <Picto nom="encore" />
                    </button>
                  ))}
                </div>
              )}
              <button type="button" className="bouton" ref={suivant ? undefined : viser} onClick={recommencer}>{autres.length > 0 && <Picto nom="encore" />}Rejouer</button>
              <button type="button" className="bouton" onClick={retour}>Retour</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
