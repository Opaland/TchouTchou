/** L'écran de jeu : la table en 3D, la mission en haut, les commandes en bas. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { VITESSES } from '../../domaine/conduite'
import type { Catalogue } from '../../domaine/circuit'
import { lirePreferences, ecrirePreferences } from '../../etat/preferences'
import { useJeuTranquille } from '../../etat/jeuTranquille'
import { appuisLents } from '../../etat/appuisLents'
import { useRefus } from '../../etat/refus'
import { midi, SILENCE } from '../../domaine/melodie'
import { delaiDappui } from '../../vues/appui'
import { MemoirePleine } from '../../vues/MemoirePleine'
import { creerSon, type SonTrain } from '../../trois/son'
import { aiguillageBloque, avancer, bilan, gareSous, basculer, commander, creerPartie, etoiles, etoilesEnJeu, inverser, type Niveau, type Partie } from '../domaine/partie'
import { aVenir } from '../domaine/annonces'
import { clochettesCroisees } from '../domaine/carillon'
import { avancerFete, creerFete, type Fete } from '../domaine/fete'
import { sensVoie, type SensVoie } from '../domaine/places'
import { recordGarde, type Etoiles as Records } from '../progression'
import { aiguillages } from '../domaine/reseau'
import { distanceJusqua, endroit, longueurDe, longueurVehicule } from '../domaine/trains'
import { AMBIANCES, DESSINS_AMBIANCES, direAmbiance, garderAmbiance, lireAmbiance, NOMS_AMBIANCES } from '../ambiance'
import { lireTheme } from '../theme'
import { creerSceneJeu, VUES, type OptionsScene, type SceneJeu, type Vue } from '../rendu/scene'
import { webglDisponible } from '../../babylon/socle'
import { CarteFin, type Relais } from './CarteFin'
import { Etoiles } from './Etoiles'
import { Forme } from './Forme'
import { creerGardeAiguillage, useGarde } from './garde'
import { Branche, Picto } from './Picto'
import { jouerChoc, jouerFete, preparerBruits } from './bruits'

interface Props {
  niveau: Niveau
  cat: Catalogue
  /** Le numéro affiché ; absent en jeu libre. */
  numero?: number
  /** Qui joue : ses étoiles sont gardées. Absent en jeu libre. */
  joueur?: { nom: string; dessin: string }
  /** Ses étoiles déjà gardées : une partie moins bonne rappelle qu'elles restent. Absent en jeu libre. */
  records?: Records
  /** À qui passer la main sur la carte de fin. Absent en jeu libre. */
  relais?: Relais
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
  /** Ce qui reste du temps qui vaut une étoile, de 1 à 0. */
  reste: number
  choisi: string
  /** Son train n'a encore jamais roulé : le jeu attend l'enfant. */
  attend: boolean
  /** Rien n'a encore été touché : le train qui roule tout seul attend aussi. */
  autreAttend: boolean
  /** Le bouton qui clignote : l'aiguillage que la consigne demande, puis partir ; et s'arrêter, au premier niveau. */
  lecon: 'aiguiller' | 'partir' | 'arreter' | null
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

/** Avant le départ : l'aiguillage de la consigne s'il n'est pas encore tourné, puis « Doucement ». */
function appelDuDepart(p: Partie): Tableau['lecon'] {
  const id = p.niveau.dAbord
  return id && p.aiguilles[id] === (p.niveau.aiguilles?.[id] ?? 0) ? 'aiguiller' : 'partir'
}

function instantane(p: Partie, choisi: string): Tableau {
  return {
    attend: !p.enRoute,
    autreAttend: !p.commencee,
    lecon: !p.enRoute ? appelDuDepart(p) : p.niveau.id === 'depart' ? lecon(p, choisi) : null,
    livres: p.livres,
    atteles: p.atteles,
    bilan: bilan(p),
    etoiles: etoiles(p),
    score: etoilesEnJeu(p),
    reste: Math.max(0, 1 - p.temps / p.niveau.temps),
    choisi,
    trains: p.rames.filter((r) => r.pilote === 'joueur').map((r) => ({ id: r.id, nom: r.nom, couleur: r.couleur, vitesse: Math.round(r.vitesse), cran: r.cran, aBord: r.aBord.map((v) => v.vers) })),
    quais: Object.fromEntries(p.niveau.gares.map((g) => [g.id, p.quais.filter((v) => v.de === g.id).length])),
    aiguillages: aiguillages(p.reseau).map((a) => ({ id: a.id, bloque: aiguillageBloque(p, a.id), voie: p.aiguilles[a.id] ?? 0, voies: a.voies.length, sens: sensVoie(p.reseau, a, p.aiguilles[a.id] ?? 0) })),
  }
}

const TROP_TARD = 'L’étoile du temps est partie. Continue, la mission compte !'
const NON_GARDE = 'L’appareil n’enregistre plus : appelle un grand.'
const ENCORE = 'Appuie encore pour tout recommencer.'

/** Où est la locomotive le long du circuit de la famille. */
const placeDeLoco = (p: Partie, r: Partie['rames'][number]) => {
  const i = Math.max(0, r.vehicules.indexOf('locomotive'))
  return endroit(p.reseau, r, r.vehicules.slice(0, i).reduce((s, v) => s + longueurVehicule(r, v), longueurVehicule(r, r.vehicules[i]!) / 2))
}

const premierTrain = (n: Niveau) => n.trains.find((t) => (t.pilote ?? 'joueur') === 'joueur')!.id

export function PartieEcran({ niveau, cat, numero, joueur, records, relais, gagne, suivant, retour, autreTrain, fiche }: Props) {
  const tranquille = useJeuTranquille()
  const toile = useRef<HTMLCanvasElement>(null)
  const partie = useRef<Partie | null>(null)
  const scene = useRef<SceneJeu | null>(null)
  const son = useRef<SonTrain | null>(null)
  const choisi = useRef(premierTrain(niveau))
  const [essai, setEssai] = useState(0)
  const [tableau, setTableau] = useState<Tableau>(() => instantane(creerPartie(niveau, cat), premierTrain(niveau)))
  const [vue, setVue] = useState<Vue>('table')
  const [message, setMessage] = useState('')
  /** Pour qui ne voit pas la table : la gare et l'aiguillage qui viennent. */
  const [annonce, setAnnonce] = useState('')
  const [choc, setChoc] = useState(false)
  const [aConfirmer, setAConfirmer] = useState(false)
  /** L'instant où « Recommencer » a été armé : avec « Appuis lents », deux touches rapprochées ne le confirment pas. */
  const arme = useRef(-Infinity)
  const [dureeFete, setDureeFete] = useState(0)
  /** Le klaxon vient de sonner : son bouton s'allume, même le son coupé. */
  const [sonne, setSonne] = useState(0)
  /** La carte graphique a lâché l'image : la partie attend qu'elle revienne. */
  const [perdue, setPerdue] = useState(false)
  const imagePerdue = useRef(false)
  const [unAppui] = useState(creerGardeAiguillage)
  const fini = tableau.etoiles > 0
  // « Rejouer » ou un animal touchés deux fois : le second appui ne doit pas lancer la partie qui s'ouvre dessous.
  // Et la carte de fin vient sous le doigt qui appuyait sur « Arrêt » : cet appui-là n'est pas pour elle.
  const garde = useGarde(`${essai}-${fini}`)
  const titre = useRef<HTMLHeadingElement>(null)
  const racine = useRef<HTMLDivElement>(null)
  // Ses étoiles ou un réglage n'ont pas pu être gardés : une phrase le dit une fois, quand la place est libre ;
  // l'encadré pour les parents attend la fin de la partie, ou le menu.
  const refuse = useRefus((e) => e.refuse && !e.lu)
  const [averti, setAverti] = useState(false)
  const avertir = refuse && !averti && !message && !fini
  useEffect(() => {
    if (!avertir) return
    const t = setTimeout(() => setAverti(true), 8000)
    return () => clearTimeout(t)
  }, [avertir])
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
      // Une main lente a besoin de plus de temps pour le second appui.
    }, appuisLents() ? 6000 : 3000)
    return () => clearTimeout(t)
  }, [aConfirmer])
  useEffect(() => {
    if (!sonne) return
    const t = setTimeout(() => setSonne(0), 700)
    return () => clearTimeout(t)
  }, [sonne])
  const [avecSon, setAvecSon] = useState(() => lirePreferences().son)
  const [panne, setPanne] = useState(() => !webglDisponible())
  const [ambiance, setAmbiance] = useState(lireAmbiance)
  /** Le temps choisi, même si l'appareil refuse de le garder : « Recommencer » ne le change pas. */
  const ambianceRef = useRef(ambiance)
  const gagneRef = useRef(gagne)
  useEffect(() => {
    gagneRef.current = gagne
  }, [gagne])

  /** Une étoile à perdre au temps : pas en jeu libre, ni avec « Jeu tranquille ». */
  const chrono = Boolean(joueur) && !tranquille
  const chronoRef = useRef(chrono)
  useEffect(() => {
    chronoRef.current = chrono
  }, [chrono])
  const sonPermis = useRef(avecSon)
  useEffect(() => {
    sonPermis.current = avecSon
  }, [avecSon])

  const rafraichir = useCallback(() => {
    if (partie.current) setTableau(instantane(partie.current, choisi.current))
  }, [])

  const bascule = useCallback(
    /** `doigt` : d'où vient l'appui, sur la table ou sur le bouton du bas ; absent au clavier, où chaque appui compte. */
    (id: string, doigt?: { ou: string; instant: number }) => {
      const p = partie.current
      if (!p || p.gagnee) return
      const issue = unAppui(id, doigt, () => basculer(p, id))
      if (issue === 'ignore') return
      if (issue === 'refuse') setMessage('Un train est dessus : attends qu’il soit passé.')
      rafraichir()
    },
    [rafraichir, unAppui],
  )

  useEffect(() => {
    if (panne || !toile.current) return
    const p = creerPartie(niveau, cat)
    partie.current = p
    choisi.current = premierTrain(niveau)
    let depuis = 1
    let roulait = false
    let aLHeure = true
    let dites = new Set(aVenir(p, p.rames.find((r) => r.id === choisi.current)!).map((a) => a.cle))
    /** Les clochettes de la fiche tintent au passage de sa locomotive. */
    let passees = 0
    let ici = placeDeLoco(p, p.rames.find((r) => r.id === choisi.current)!)
    const carillonner = (moi: Partie['rames'][number]) => {
      const { melodie, clochettes } = fiche!.monde
      const avant = ici
      ici = placeDeLoco(p, moi)
      if (!melodie || avant.seg !== ici.seg) return
      for (const i of clochettesCroisees(avant.s, ici.s, p.reseau.segments.get(ici.seg)!.longueur, clochettes)) {
        if (melodie[i] === SILENCE) continue
        passees++
        son.current?.clochette(midi(melodie[i]!))
      }
    }
    let dessin: SceneJeu
    let fete: Fete | null = null
    /** Le dernier train qui a amené quelqu'un : c'est lui qu'on fête. */
    let vainqueur = ''
    const calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    try {
      dessin = creerSceneJeu(toile.current, () => partie.current!, cat, {
        calme,
        fige: !lirePreferences().secousses,
        fumee: lirePreferences().fumee,
        aiguillage: (id) => {
          if (!garde.ignore()) bascule(id, { ou: 'table', instant: performance.now() })
        },
        entendre: (voix) => son.current?.paysage(voix),
        ambiance: ambianceRef.current,
        fiche,
        image: (dt) => {
          if (imagePerdue.current) return
          avancer(p, dt)
          if (fete) {
            const avant = fete.temps
            avancerFete(fete, dt)
            son.current?.definirVitesse(Math.min(1, Math.abs(fete.vue.rames.find((r) => r.id === fete!.heros)!.vitesse) / VITESSES.vite))
            // Un coup de klaxon, et le tour d'honneur part.
            if (fete.distance > 0 && avant < 1 && fete.temps >= 1) son.current?.avertir()
            return
          }
          const moi = p.rames.find((r) => r.id === choisi.current)
          son.current?.definirVitesse(moi ? moi.vitesse / VITESSES.vite : 0)
          // Arrêté loin de toute gare : le dire, sinon rien ne se passe et on ne sait pas pourquoi.
          const arrete = Boolean(moi && roulait && moi.vitesse === 0 && moi.cran < 0 && !gareSous(p, moi))
          roulait = Boolean(moi && moi.vitesse > 0)
          if (arrete) setMessage('Pas de gare ici : arrête-toi à côté d’une gare.')
          if (moi && fiche) carillonner(moi)
          if (aLHeure && p.temps > niveau.temps) {
            aLHeure = false
            if (chronoRef.current && !p.gagnee) setMessage(TROP_TARD)
          }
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
              vainqueur = e.rame
              setMessage(`${e.combien} ${e.combien > 1 ? 'voyageurs sont arrivés' : 'voyageur est arrivé'} !`)
              son.current?.tinter()
            }
            if (e.genre === 'gagne') {
              // Les étoiles d'abord : elles sont gardées, quoi que fasse la fête.
              gagneRef.current(etoiles(p))
              if (sonPermis.current) jouerFete()
              fete = creerFete(p, vainqueur || choisi.current, calme || !lirePreferences().secousses)
              dessin.feter(fete)
              setDureeFete(fete.duree)
            }
          }
          depuis += dt
          if (change || depuis > 0.15) {
            depuis = 0
            setTableau(instantane(p, choisi.current))
            const vient = moi ? aVenir(p, moi) : []
            const neuves = vient.filter((a) => !dites.has(a.cle))
            dites = new Set(vient.map((a) => a.cle))
            if (neuves.length > 0) setAnnonce(neuves.map((a) => a.texte).join(' '))
            else if (vient.length === 0) setAnnonce('')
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
    // L'appareil reprend parfois la mémoire de l'image ; le moteur la redessine dès qu'elle lui est rendue.
    const guetter = (oui: boolean) => () => {
      imagePerdue.current = oui
      setPerdue(oui)
      if (oui) son.current?.definirVitesse(0)
    }
    const [lachee, rendue] = [guetter(true), guetter(false)]
    c.addEventListener('webglcontextlost', lachee)
    c.addEventListener('webglcontextrestored', rendue)
    Object.assign(c, {
      scruter: () => dessin.scruter(),
      // `devant` : à combien du milieu du premier train se trouve chaque gare, en suivant les aiguillages.
      devant: () => {
        const moi = p.rames.find((r) => r.id === choisi.current)!
        return Object.fromEntries(p.niveau.gares.map((g) => [g.id, distanceJusqua(p.reseau, p.aiguilles, moi, g.seg, g.s, 9000)]).map(([id, d]) => [id, d === null ? null : (d as number) + longueurDe(moi) / 2]))
      },
      sonde: () => ({ ...dessin.sonde(), rails: p.niveau.reseau.segments.reduce((n, s) => n + s.elements.length, 0), livres: p.livres, clochettes: passees, cri: son.current?.sonde().cri ?? '', gagnee: p.gagnee, temps: p.temps, commencee: p.commencee, aiguilles: p.aiguilles, rames: p.rames.map((r) => ({ id: r.id, vitesse: r.vitesse, cran: r.cran, chemin: r.chemin.map((t) => t.seg) })) }),
    })
    return () => {
      c.removeEventListener('webglcontextlost', lachee)
      c.removeEventListener('webglcontextrestored', rendue)
      dessin.detruire()
      scene.current = null
    }
  }, [niveau, cat, essai, panne, bascule, fiche, garde])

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
      setMessage('Demi-tour ! Touche « Doucement ».')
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
    ambianceRef.current = a
    setAmbiance(a)
    setMessage(direAmbiance(a, lireTheme()))
  }, [ambiance])
  const klaxonner = useCallback(() => {
    setAConfirmer(false)
    reveiller()
    setSonne((n) => n + 1)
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
  /** Le rang de l'aiguillage qui clignote ; -1 : aucun. */
  const appele = tableau.lecon === 'aiguiller' ? tableau.aiguillages.findIndex((a) => a.id === niveau.dAbord) : -1
  const record = records && fini ? recordGarde(records, niveau.id, tableau.etoiles) : null
  // À l'arrivée, et quand « Rejouer » retire la carte de fin : au clavier, on repart du titre.
  useEffect(() => {
    if (!fini) titre.current?.focus()
  }, [fini])
  // Texte très agrandi, la partie dépasse de l'écran : elle s'ouvre sur « À toi ! » et le bouton qui clignote, ensemble.
  useEffect(() => {
    const p = racine.current
    if (fini || !p || p.scrollHeight <= p.clientHeight) return
    for (const quoi of ['.jeu-message', '.jeu-commandes .appel']) p.querySelector(quoi)?.scrollIntoView({ block: 'nearest' })
  }, [fini, essai])

  if (panne) {
    return (
      <section className="page">
        <p className="avis">Cet appareil ne sait pas afficher la 3D : le jeu ne peut pas démarrer.</p>
        <button type="button" className="bouton" onClick={retour}>Retour</button>
      </section>
    )
  }

  return (
    <div ref={racine} className={['jeu-partie', tableau.aiguillages.length > 0 && 'aiguillee', fini && 'finie'].filter(Boolean).join(' ')} {...garde.props} onPointerDownCapture={(e) => {
      garde.props.onPointerDownCapture(e)
      reveiller()
    }}>
      {fini && <MemoirePleine />}
      <header className="jeu-haut" inert={fini}>
        <button type="button" className="jeu-rond" aria-label="Retour" onClick={retour}>←</button>
        <div className="jeu-mission">
          <h1 ref={titre} tabIndex={-1}>{numero ? `${numero}. ${niveau.nom}` : niveau.nom}</h1>
          <p>
            {niveau.consigne}
            {/* Absente de la fiche, elle pourrait passer pour une erreur. */}
            {fiche && <span className="jeu-ajoutee"> La gare {niveau.gares[1]!.nom} est ajoutée pour jouer.</span>}
          </p>
        </div>
        <div className="jeu-compte">
          <strong data-testid="livres">{tableau.livres}/{niveau.voyageurs.length}</strong>
          <span>arrivés</span>
          {(niveau.aAtteler ?? 0) > 0 && <span>wagon {tableau.atteles}/{niveau.aAtteler}</span>}
          {joueur && (
            <span className={chrono ? 'jeu-joueur chrono' : 'jeu-joueur'} style={{ '--reste': tableau.reste } as React.CSSProperties}>
              <b role="img" aria-label={`Joueur : ${joueur.nom}`}>{joueur.dessin}</b>
              {!tranquille && <Etoiles n={tableau.score} label="Score" />}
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
        <button type="button" className="jeu-rond" aria-label={`Changer de vue (${NOMS_VUES[vue]})`} aria-keyshortcuts="c" title="Changer de vue (touche C)" onClick={changerDeVue}><Picto nom="vue" /></button>
        <button type="button" className="jeu-rond" aria-pressed={avecSon} aria-label="Son" onClick={basculerSon}><Picto nom={avecSon ? 'son' : 'muet'} /></button>
        {/* Dans la rangée des outils, pas sur la table : il y cacherait un aiguillage. */}
        <button type="button" className="jeu-rond jeu-temps" aria-label={`Changer le temps (${NOMS_AMBIANCES[ambiance]})`} aria-keyshortcuts="m" title="Changer le temps (touche M)" onClick={changerDAmbiance}>
          {ambiance === 'brouillard' ? <Picto nom="brouillard" /> : <span aria-hidden="true">{DESSINS_AMBIANCES[ambiance]}</span>}
        </button>
        {/* Un doigt qui traîne n'efface pas la partie : il faut appuyer deux fois. */}
        <button type="button" className={aConfirmer ? 'jeu-rond sur' : 'jeu-rond'} data-arme={aConfirmer || undefined} aria-label="Recommencer" onClick={(e) => {
          if (aConfirmer) {
            if (e.timeStamp - arme.current >= delaiDappui(0)) recommencer()
          } else {
            arme.current = e.timeStamp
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
        <canvas ref={toile} className={perdue ? 'jeu-toile perdue' : 'jeu-toile'} role="img" aria-label="La table de rails en trois dimensions" />
        {perdue && <p className="jeu-perdue" role="alert">L’image s’est arrêtée. Elle revient toute seule ; sinon, touche la flèche en haut et rouvre la partie.</p>}
        {/* Rien ne bouge avant le premier geste : son animal et la flèche du bouton qui clignote le disent sans lire. */}
        <p className="jeu-message" role="status">{!perdue && (message || (avertir && NON_GARDE) || (tableau.attend && <span className="jeu-a-toi">{joueur && <span aria-hidden="true">{joueur.dessin}</span>}{tableau.lecon === 'aiguiller' ? <b aria-hidden="true">{appele + 1}</b> : <Picto nom="doucement" />}À toi !{autreTrain?.present && tableau.autreAttend && ' L’autre train part avec toi.'}</span>))}</p>
        <p className="jeu-annonce" aria-live="polite">{annonce}</p>
      </div>
      <footer className="jeu-bas" inert={fini}>
        {/* Si la place manque, ce bloc défile : les commandes de conduite, elles, restent à l’écran. */}
        <div className="jeu-reglages">
        {tableau.aiguillages.length > 0 && (
          <div className="jeu-aiguillages" role="group" aria-label="Aiguillages">
            {tableau.aiguillages.map((a, i) => (
              <button key={a.id} type="button" className={i === appele ? 'appel' : undefined} aria-disabled={a.bloque} aria-keyshortcuts={i < 9 ? String(i + 1) : undefined} title={i < 9 ? `Aiguillage ${i + 1} (touche ${i + 1})` : undefined} onClick={(e) => bascule(a.id, e.detail > 0 ? { ou: 'bouton', instant: e.timeStamp } : undefined)} aria-label={`Aiguillage ${i + 1} : voie ${a.voie + 1} sur ${a.voies}${a.bloque ? ', occupé' : ''}`}>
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
          <button type="button" className={tableau.lecon === 'arreter' ? 'stop appel' : 'stop'} aria-pressed={moi.cran < 0} aria-keyshortcuts="ArrowDown" title="Arrêt (flèche vers le bas)" onClick={() => conduire(-1)}><Picto nom="arret" />Arrêt</button>
          <button type="button" className={tableau.lecon === 'partir' ? 'appel' : undefined} aria-pressed={moi.cran === 1} aria-keyshortcuts="ArrowUp" title="Doucement (flèche vers le haut)" onClick={() => conduire(1)}><Picto nom="doucement" />Doucement</button>
          <button type="button" aria-pressed={moi.cran === 3} aria-keyshortcuts="ArrowUp" title="Vite (flèche vers le haut, deux fois)" onClick={() => conduire(3)}><Picto nom="vite" />Vite</button>
          <button type="button" className={choc ? 'sens appel' : 'sens'} aria-label="Changer de sens" aria-keyshortcuts="r" title="Demi-tour (touche R)" disabled={moi.vitesse > 0} onClick={changerDeSens}><Picto nom="sens" />Demi-tour</button>
          <button type="button" className={sonne ? 'klaxon sonne' : 'klaxon'} aria-label="Klaxon" aria-keyshortcuts="k" title="Klaxon (touche K)" onClick={klaxonner}><Picto nom="klaxon" />Klaxon</button>
        </div>
      </footer>
      {fini && (
        <CarteFin joueur={joueur} etoiles={tableau.etoiles} record={record} bilan={tableau.bilan} relais={relais} duree={dureeFete} suivant={suivant} rejouer={recommencer} retour={retour} />
      )}
    </div>
  )
}
