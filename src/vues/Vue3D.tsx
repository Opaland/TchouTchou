import { useCaisseDesAppuis } from './caisse'
import { ATTENTE_SOL, consigneRA, type EtatRA } from '../domaine/ra'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useRetour } from '../etat/retour'
import { emprise, type Catalogue, type Circuit } from '../domaine/circuit'
import { GRAND_CIRCUIT, type Regard } from '../domaine/relief'
import type { Allure, Cran } from '../domaine/conduite'
import { locomotive, LOCOMOTIVES, type ModeleLoco } from '../domaine/locomotives'
import { DessinLoco } from './DessinLoco'
import { useRobe } from './robe'
import { JeuDeLaGare } from './JeuDeLaGare'
import { MiniCarte } from './MiniCarte'
import { Partition } from './Partition'
import { justePasse } from '../domaine/gare'
import { AIRS, midi, retenir } from '../domaine/melodie'
import { Pupitre } from './Pupitre'
import { useMagasin } from '../etat/magasin'
import { ecrirePreferences, lirePreferences, MES_AIRS, type PreferencesTrain } from '../etat/preferences'
import { Icone, type NomIcone } from './Icone'
import { tunnelsVoulus } from '../domaine/demande'
import { encoder } from '../domaine/partage'
import { ecouterAppuis, useDeuxGestes } from './appui'
import { typo } from './typo'
import { useNoteTouchee } from './NoteTouchee'
import { allureGardee, garderAllure } from './allureGardee'
import { vueDouceActive } from '../domaine/vue-douce'
import '../styles/vue-douce.css'
import '../styles/relief.css'
import { useDecors } from './Decorer'
import { creerScene, rendreLaCarte, webglDisponible, type EtatGare, type Reprise, type Scene3D, type Vue } from '../trois/scene'
import { creerSon, type SonTrain } from '../trois/son'

interface Props {
  circuit: Circuit
  /** Le circuit sous lequel les décors sont gardés, quand des rails ont été échangés. */
  origine?: Circuit
  cat: Catalogue
  largeur: number
  vue: Vue
  /** En plein écran, les boutons de la fiche sont cachés : la scène offre le sien. */
  changerVue?: (vue: Vue) => void
  /** L'angle choisi dans la nouvelle vue, le temps de comparer les deux ; repris à l'ouverture, rendu à la fermeture. */
  regard?: { current: Regard | null }
}

const ALLURES: { id: Allure; nom: string; court: string; icone: NomIcone }[] = [
  { id: 'arret', nom: 'Arrêter le train', court: 'Arrêt', icone: 'arret' },
  { id: 'doucement', nom: 'Rouler doucement', court: 'Doucement', icone: 'doucement' },
  { id: 'vite', nom: 'Rouler vite', court: 'Vite', icone: 'vite' },
]

/** iPhone et iPad : l'appareil photo sait afficher un modèle 3D dans la pièce. */
function apercuIphone(): boolean {
  return document.createElement('a').relList.supports('ar')
}

function mouvementsReduits(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}


/** Après une arrivée en gare, le temps pendant lequel un nouvel appui sur « Gare » est ignoré, en millisecondes. */
const REPIT = 2000

/** Le cran de la manette qui fait ce que font les trois boutons. */
const cranDe = (a: Allure): Cran => (a === 'arret' ? -1 : a === 'doucement' ? 1 : 3)

/**
 * Le dernier circuit regardé rouler : passer par le plan défait la scène, et le train repartait de zéro en oubliant
 * qu'on l'envoyait à la gare. Un seul, le temps de la visite.
 */
let souvenir: { circuit: string; reprise: Reprise; versLaGare: boolean; insiste: boolean } | null = null

/** Un téléphone tenu couché : large, très bas, et qu'on touche du doigt. Ni un écran d'ordinateur bas, ni la moitié d'un écran partagé ne sont concernés. */
const COUCHE = '(min-aspect-ratio: 3/2) and (max-height: 30rem) and (pointer: coarse)'
const estCouche = () => window.matchMedia(COUCHE).matches
const suivreCouche = (prevenir: () => void) => {
  const guet = window.matchMedia(COUCHE)
  guet.addEventListener('change', prevenir)
  return () => guet.removeEventListener('change', prevenir)
}

export function Vue3D({ circuit, origine = circuit, cat, largeur, vue, changerVue, regard }: Props) {
  /** Les trains comptés dans « Mes rails » : le train qui roule en est fait. */
  const materiel = useMagasin((s) => s.materiel)
  // Le paysage a toujours son tunnel ; il en a davantage quand « Je veux… » en demande.
  const tunnels = useMagasin((s) => Math.max(1, tunnelsVoulus(s.inventaire, s.voulu)))
  const caisse = useCaisseDesAppuis(cat)
  const decors = useDecors(origine)
  const hote = useRef<HTMLDivElement>(null)
  const toile = useRef<HTMLCanvasElement | null>(null)
  const surface = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene3D | null>(null)
  /** La même scène, pour ce qui se dessine à côté d'elle. */
  const [scenePrete, setScenePrete] = useState<Scene3D | null>(null)
  const son = useRef<SonTrain | null>(null)
  // Ce que la voie a de sonore : ses fichiers ne sont demandés que si elle le porte.
  const clochette = circuit.elements.some((e) => cat.get(e.piece)?.habit === 'clochette')
  const passage = decors.some((d) => d.genre === 'passage') || circuit.elements.some((e) => cat.get(e.piece)?.habit === 'passage')
  // Vu en entier, un grand circuit paraît minuscule : on peut alors s'approcher du train.
  const [dePres, setDePres] = useState(false)
  const etendue = emprise(circuit, cat, largeur)
  const grandCircuit = Math.max(etendue.largeur, etendue.profondeur) >= GRAND_CIRCUIT
  const peutSApprocher = vue === 'ensemble' && grandCircuit
  const enVue = useRef(true)
  /** La moitié de la scène au moins est à l'écran : c'est elle qu'on regarde. */
  const regardee = useRef(true)
  const boutonLoco = useRef<HTMLButtonElement>(null)
  const rangeeDuChoix = useRef<HTMLDivElement>(null)
  const [possible] = useState(webglDisponible)
  // L'allure se garde à part : l'autre vue en relief a pu la changer entre-temps.
  const [gardee] = useState(() => allureGardee(encoder(circuit)))
  // Arrêté là-bas, le train n'est plus en route pour la gare.
  const [ancien] = useState(() => (souvenir?.circuit === encoder(circuit) ? (gardee?.allure === 'arret' ? { ...souvenir, versLaGare: false } : souvenir) : null))
  const [allure, setAllure] = useState<Allure>(() => gardee?.allure ?? (mouvementsReduits() ? 'arret' : 'doucement'))
  const [prefs, setPrefs] = useState<PreferencesTrain>(lirePreferences)
  const robe = useRobe()
  // Le poste de conduite reprend là où en sont les trois boutons, et leur rend la main de même.
  const [cran, setCran] = useState<Cran>(() => gardee?.cran ?? cranDe(mouvementsReduits() ? 'arret' : 'doucement'))
  const auPupitre = vue === 'locomotive' && prefs.pupitre
  // Contre le mal des transports. Sans choix de la famille, « moins d'animations » sur l'appareil l'allume.
  const douce = vueDouceActive(prefs.vueDouce, mouvementsReduits())
  const { note, montrer: montrerNote } = useNoteTouchee()
  const [choix, setChoix] = useState(false)
  const [partition, setPartition] = useState(false)
  const [panne, setPanne] = useState(false)
  const [casque, setCasque] = useState(false)
  const [plein, setPlein] = useState(false)
  /** La scène a pris l'écran parce que le téléphone est couché, sans qu'on touche le bouton. */
  const pleinDeLuiMeme = useRef(false)
  // Train en route, un doigt qui frôle le bouton ne referme pas le plein écran : il faut deux appuis.
  const reduction = useDeuxGestes(plein && !(casque && vue === 'locomotive') && allure !== 'arret')
  // Glisser le téléphone dans le casque frôle souvent ce bouton-là : même prudence.
  const sortieCasque = useDeuxGestes(casque && vue === 'locomotive' && allure !== 'arret')
  const [arAndroid, setArAndroid] = useState(false)
  const [iphone] = useState(apercuIphone)
  const [dansLaPiece, setDansLaPiece] = useState(false)
  const [etatRA, setEtatRA] = useState<EtatRA>('ouvre')
  const [message, setMessage] = useState('')
  const [solIntrouvable, setSolIntrouvable] = useState(false)
  useEffect(() => {
    if (!dansLaPiece || etatRA !== 'cherche') return
    const minuteur = window.setTimeout(() => setSolIntrouvable(true), ATTENTE_SOL)
    return () => {
      window.clearTimeout(minuteur)
      setSolIntrouvable(false)
    }
  }, [dansLaPiece, etatRA])
  /** Sans cela, l'appui sur « Quitter » poserait aussi le circuit : la caméra reçoit les appuis sur l'écran. */
  const sortieRA = useCallback((bouton: HTMLButtonElement | null) => {
    bouton?.addEventListener('beforexrselect', (e) => e.preventDefault())
  }, [])
  const [touche, setTouche] = useState(false)
  // Le jeu de la gare : voyageurs à bord, tours bouclés. `null` quand le circuit n'a pas d'arrêt en gare.
  const [gare, setGare] = useState<EtatGare | null>(null)
  // « Va à la gare » : le train y roule tout seul et s'y arrête.
  const [versLaGare, setVersLaGare] = useState(ancien?.versLaGare ?? false)
  // Il y était déjà : il fait un tour entier avant d'y revenir, et on le dit.
  const [tourEntier, setTourEntier] = useState(false)
  // « Arrêt » juste avant la gare : le train glisse jusqu'au quai, et « Gare » reste allumé le temps qu'il y soit.
  const [glisse, setGlisse] = useState(false)
  const enGlisse = useRef(false)
  /** A-t-on appuyé sur « Gare » pendant la glisse ? Le doigt qui insiste a alors droit au même répit qu'à une arrivée. */
  const insiste = useRef(ancien?.insiste ?? false)
  // On entend monter les voyageurs : dans la locomotive, le quai est déjà derrière soi.
  const montes = gare?.montes ?? 0
  useEffect(() => {
    if (montes > 0) son.current?.monter(montes)
  }, [montes])

  useEffect(() => {
    let vivant = true
    navigator.xr
      ?.isSessionSupported('immersive-ar')
      .then((oui) => vivant && setArAndroid(oui))
      .catch(() => undefined)
    return () => {
      vivant = false
    }
  }, [])

  /** Déjà en route, ou à peine arrivé : un petit doigt appuie plusieurs fois, l'appui de trop ne doit rien défaire. */
  const enRoute = useRef(ancien?.versLaGare ?? false)
  /** Ce que l'enfant a demandé, à retrouver en revenant sur la vue. */
  const demande = useRef({ versLaGare })
  useEffect(() => {
    demande.current = { versLaGare }
    garderAllure(encoder(circuit), allure, cran)
  }, [circuit, allure, cran, versLaGare])
  const arriveeA = useRef(-Infinity)
  const partirPourLaGare = () => {
    // Il y glisse déjà : appuyer sur ce qui s'allume ne doit pas lui faire refaire un tour.
    if (enGlisse.current) insiste.current = true
    if (enRoute.current || enGlisse.current || performance.now() - arriveeA.current < REPIT) return
    enRoute.current = true
    const la = scene.current?.sonde()
    setTourEntier(Boolean(la?.gare && la.vitesse < 1 && justePasse(la.gare.ecart)))
    son.current?.definirArretDemande(false)
    setVersLaGare(true)
    setAllure((a) => (a === 'arret' ? 'doucement' : a))
  }

  useEffect(() => {
    if (!possible || !hote.current) return
    // Un canevas neuf par scène : celui d'avant a rendu son contexte WebGL pour de bon.
    const c = document.createElement('canvas')
    c.setAttribute('role', 'img')
    // Toucher la gare y envoie le train ; un doigt qui a glissé a fait tourner la vue, il n'a rien touché.
    c.addEventListener('pointerdown', () => {
      setTouche(true)
      setChoix(false)
    })
    ecouterAppuis(c, (x, y) => {
      const touche = scene.current?.toucher(x, y)
      if (touche === 'gare') partirPourLaGare()
      else if (touche) {
        scene.current?.reagir(touche)
        son.current?.paysage(touche)
        if (mouvementsReduits()) montrerNote(x, y)
      }
    })
    hote.current.append(c)
    toile.current = c
    try {
      scene.current = creerScene(c, circuit, cat, largeur, { calme: mouvementsReduits(), materiel, tunnels, caisse, decors, origine, robe, animations: lirePreferences(), reprise: souvenir?.circuit === encoder(circuit) ? souvenir.reprise : undefined, regard: regard?.current })
    } catch {
      // Le navigateur annonce WebGL mais refuse de créer la scène.
      rendreLaCarte(c)
      c.remove()
      toile.current = null
      queueMicrotask(() => setPanne(true))
      return
    }
    setScenePrete(scene.current)
    scene.current.ecouterVitesse((ratio) => son.current?.definirVitesse(ratio))
    scene.current.ecouterSonores((quoi, duree) => (quoi === 'clochette' ? son.current?.clochetteDuRail() : son.current?.sonnette(duree)))
    scene.current.ecouterGare(setGare)
    scene.current.ecouterClochettes('son', (_, note) => son.current?.clochette(midi(note)))
    scene.current.ecouterPassage(() => son.current?.tinter())
    scene.current.ecouterArrivee((etape) => {
      if (etape === 'freine') return son.current?.definirArretDemande(true)
      enRoute.current = false
      arriveeA.current = performance.now()
      setVersLaGare(false)
      setAllure('arret')
      setCran(-1)
    })
    scene.current.ecouterGlisse((etape) => {
      enGlisse.current = etape === 'glisse'
      setGlisse(enGlisse.current)
      // Sans appui pendant la glisse, « Gare » répond tout de suite, comme après tout arrêt au frein.
      if (etape === 'arrive' && insiste.current) arriveeA.current = performance.now()
      if (etape !== 'glisse') insiste.current = false
    })
    // Les parcours de test lisent l'état de la scène par là, sans rien coûter à chaque image.
    Object.assign(c, { sonde: () => scene.current?.sonde(), sondeSon: () => son.current?.sonde() ?? null })
    return () => {
      if (scene.current) souvenir = { circuit: encoder(circuit), reprise: scene.current.reprise(), ...demande.current, insiste: insiste.current }
      if (regard && scene.current) regard.current = scene.current.regard()
      scene.current?.detruire()
      scene.current = null
      toile.current = null
      c.remove()
    }
  }, [possible, circuit, cat, largeur, materiel, tunnels, caisse, decors, origine, regard, montrerNote, robe])

  useEffect(() => {
    scene.current?.definirVue(vue)
    if (toile.current) {
      toile.current.dataset.vue = vue
      // Depuis la locomotive, glisser ne tourne rien : le doigt fait défiler la page, sinon la scène
      // retient l'enfant et ce qui est sous elle ne se trouve plus. En relief, il tourne autour du circuit.
      toile.current.style.touchAction = vue === 'locomotive' && !plein ? 'pan-y' : 'none'
      toile.current.setAttribute('aria-label', vue === 'locomotive' ? 'Le circuit vu depuis la locomotive' : 'Le circuit en trois dimensions')
    }
  }, [vue, plein, circuit, cat, largeur, materiel, tunnels, caisse, decors, origine])
  useEffect(() => scene.current?.definirDouce(douce), [douce, circuit, cat, largeur, materiel, tunnels, caisse, decors, origine])
  useEffect(() => scene.current?.definirAllure(allure), [allure, circuit, cat, largeur, materiel, tunnels, caisse, decors, origine])
  useEffect(() => scene.current?.definirManette(auPupitre ? cran : null), [auPupitre, cran, circuit, cat, largeur, materiel, tunnels, caisse, decors, origine])
  // Laissé mort sur son élan, un train ne repart pas tout seul quand on revient aux trois boutons.
  useEffect(() => {
    if (!auPupitre && cran === 0 && (scene.current?.sonde().vitesse ?? 0) < 1) queueMicrotask(() => setAllure('arret'))
  }, [auPupitre, cran])
  useEffect(() => scene.current?.definirDestination(versLaGare), [versLaGare, circuit, cat, largeur, materiel, tunnels, caisse, decors, origine])
  useEffect(() => scene.current?.definirDePres(dePres && grandCircuit), [dePres, grandCircuit, circuit, cat, largeur, materiel, tunnels, caisse, decors, origine])
  useEffect(() => scene.current?.definirModele(prefs.modele), [prefs.modele, circuit, cat, largeur, materiel, tunnels, caisse, decors, origine])
  useEffect(() => scene.current?.definirNuit(prefs.nuit), [prefs.nuit, circuit, cat, largeur, materiel, tunnels, caisse, decors, origine])
  useEffect(() => scene.current?.definirMelodie(prefs.melodie), [prefs.melodie, circuit, cat, largeur, materiel, tunnels, caisse, decors, origine])
  useEffect(() => scene.current?.definirCasque(casque && vue === 'locomotive'), [casque, vue, circuit, cat, largeur, materiel, tunnels, caisse, decors, origine])

  const ambiance = prefs.volumes.ambiance !== 'coupe'
  useEffect(() => son.current?.definirAmbiance(ambiance, prefs.nuit), [ambiance, prefs.nuit])

  // Le train s'entend dès qu'on le regarde : on est arrivé ici par un appui, le navigateur
  // laisse donc partir le son. Il s'arrête quand on quitte la vue, et se tait quand l'onglet passe derrière.
  // Sans image 3D, il n'y a ni train à entendre, ni bouton pour le faire taire : pas de son (issue 966).
  useEffect(() => {
    if (!possible || panne) return
    const depart = lirePreferences()
    if (depart.son && navigator.userActivation?.hasBeenActive) son.current ??= creerSon(depart.modele, { ambiance: depart.volumes.ambiance !== 'coupe', nuit: depart.nuit, clochette: false, passage: false })
    const veille = () => son.current?.definirPause(document.hidden || !enVue.current)
    document.addEventListener('visibilitychange', veille)
    // Une scène sortie de l'écran (on a fait défiler la page) se tait : on n'entend pas un train qu'on ne voit pas.
    const guet = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((vus) => {
      const vu = vus[vus.length - 1]
      enVue.current = vu?.isIntersecting ?? true
      regardee.current = (vu?.intersectionRatio ?? 1) >= 0.5
      veille()
    }, { threshold: [0, 0.5] })
    if (surface.current) guet?.observe(surface.current)
    return () => {
      guet?.disconnect()
      document.removeEventListener('visibilitychange', veille)
      son.current?.fermer()
      son.current = null
    }
  }, [possible, panne])

  // Après la création ci-dessus : ce que la voie porte, pour ne demander que les sons utiles.
  useEffect(() => son.current?.definirVoie({ clochette, passage }), [clochette, passage])

  // Sortie du plein écran par Échap ou par le geste retour : l'état suit.
  useEffect(() => {
    const suivre = () => {
      if (document.fullscreenElement) return
      setCasque(false)
      // Agrandie parce que le téléphone est couché, la scène n'a pas demandé le vrai plein écran : sa fin ne la concerne pas.
      if (!pleinDeLuiMeme.current) setPlein(false)
    }
    document.addEventListener('fullscreenchange', suivre)
    return () => document.removeEventListener('fullscreenchange', suivre)
  }, [])
  useEffect(() => {
    if (!plein && !casque && !choix) return
    // Échap referme d'abord le choix de locomotive. Là où le vrai plein écran est refusé
    // (iPhone avec clavier, iPad), Échap quitte quand même le plein cadre.
    const echap = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (choix) {
        setChoix(false)
        // Le panneau disparaît : le clavier revient au bouton qui l'avait ouvert.
        boutonLoco.current?.focus()
        if (!document.fullscreenElement) return
      }
      setCasque(false)
      setPlein(false)
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    }
    document.addEventListener('keydown', echap)
    return () => document.removeEventListener('keydown', echap)
  }, [plein, casque, choix])

  const garder = (changement: Partial<PreferencesTrain>) => {
    const suivant = { ...prefs, ...changement }
    // On n'écrit que ce qui change, par-dessus ce qui est gardé : un réglage « Au calme » fait dans un autre
    // onglet depuis l'ouverture de cette vue ne s'annule pas.
    ecrirePreferences({ ...lirePreferences(), ...changement })
    setPrefs(suivant)
    return suivant
  }

  /** À appeler depuis un geste : c'est seulement là que le navigateur autorise le son. */
  const reveillerSon = (reglages = prefs) => {
    if (!reglages.son) return null
    son.current ??= creerSon(reglages.modele, { ambiance: reglages.volumes.ambiance !== 'coupe', nuit: reglages.nuit, clochette, passage })
    son.current?.definirPause(document.hidden || !enVue.current)
    return son.current
  }
  /** Tout appui dans la scène, toile comprise, lance le son si le navigateur l'avait retenu à l'ouverture. */
  const auPremierGeste = () => {
    if (!document.hidden) reveillerSon()
  }

  /** Les trois familles d'« Au calme » sont coupées : allumé, le haut-parleur mentirait. */
  const toutCoupe = Object.values(prefs.volumes).every((v) => v === 'coupe')
  const sonAllume = prefs.son && !toutCoupe
  const [avisSon, setAvisSon] = useState(false)
  useEffect(() => {
    if (!avisSon) return
    const fin = window.setTimeout(() => setAvisSon(false), 6000)
    return () => window.clearTimeout(fin)
  }, [avisSon])

  const basculerSon = () => {
    if (toutCoupe) return setAvisSon(true)
    const suivant = garder({ son: !prefs.son })
    if (suivant.son) reveillerSon(suivant)
    else {
      son.current?.fermer()
      son.current = null
    }
  }

  const choisirAllure = (a: Allure) => {
    // Un train qu'on arrête entre en gare : le carillon sonne quand il s'immobilise.
    const sonne = reveillerSon()
    if (a !== 'arret') sonne?.definirArretDemande(false)
    // Un second appui sur « Arrêt » pendant qu'il freine n'efface pas la demande.
    else if (allure !== 'arret') sonne?.definirArretDemande(true)
    // Reprendre le levier, c'est reprendre la conduite.
    enRoute.current = false
    setVersLaGare(false)
    setAllure(a)
    setCran(cranDe(a))
  }

  const pousserManette = (c: Cran) => {
    // Freiner, c'est demander l'arrêt : le carillon sonne quand le train s'immobilise.
    // Filer sur l'élan mène aussi à l'arrêt.
    const sonne = reveillerSon()
    if (c > 0) sonne?.definirArretDemande(false)
    else if (cran > 0 || versLaGare) sonne?.definirArretDemande(true)
    enRoute.current = false
    setVersLaGare(false)
    setCran(c)
    // Les trois boutons suivent, pour qui revient à eux ou passe en vue d'ensemble.
    setAllure(c < 0 ? 'arret' : c <= 1 ? 'doucement' : 'vite')
  }

  const ouvrirPartition = () => {
    reveillerSon()
    // La première fois, un air connu joue déjà : on comprend en l'écoutant, puis on le change.
    if (!partition && prefs.melodie === null) garder({ melodie: AIRS[0]!.notes })
    setPartition(!partition)
    // Téléphone couché, la partition s'ouvrirait sous le bord de l'écran.
    if (!partition) requestAnimationFrame(() => surface.current?.scrollIntoView({ block: 'nearest' }))
  }

  const avertir = () => {
    reveillerSon()?.avertir()
    scene.current?.avertir()
  }

  // Sur un petit écran le choix est une rangée qui défile : à l'ouverture, le train choisi est au milieu.
  useEffect(() => {
    const rangee = rangeeDuChoix.current
    const choisi = rangee?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (choix && rangee && choisi) rangee.scrollLeft = choisi.offsetLeft - rangee.offsetLeft - (rangee.clientWidth - choisi.offsetWidth) / 2
  }, [choix])

  /** Au clavier, le navigateur laisse à moitié caché un train que le bord coupe : on l'amène en entier. */
  const montrerEnEntier = (bouton: HTMLElement) => {
    const rangee = rangeeDuChoix.current
    if (!rangee) return
    // Les largeurs ne tombent pas sur un pixel rond : on mesure au juste, et l'on arrondit du bon côté.
    const [b, cadre] = [bouton.getBoundingClientRect(), rangee.getBoundingClientRect()]
    if (b.left < cadre.left) rangee.scrollLeft = Math.floor(rangee.scrollLeft + b.left - cadre.left)
    else if (b.right > cadre.right) rangee.scrollLeft = Math.ceil(rangee.scrollLeft + b.right - cadre.right)
  }

  const choisirLoco = (modele: ModeleLoco) => {
    const suivant = garder({ modele })
    reveillerSon(suivant)?.definirModele(modele)
    setChoix(false)
    // Le bouton choisi disparaît avec le panneau : sans cela le clavier repartait du haut de la page.
    boutonLoco.current?.focus()
  }

  const entrerEnPleinEcran = async (paysage: boolean) => {
    try {
      await surface.current?.requestFullscreen?.()
      if (paysage) await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape')
    } catch {
      // Plein écran ou rotation refusés (iPhone) : la scène reste en plein cadre.
    }
  }
  const sortirDuPleinEcran = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
    } catch {
      // Rien à quitter.
    }
  }

  // Téléphone couché, la page ne laisse voir qu'un bandeau de la scène, et le levier passe sous le pli : la scène
  // prend tout l'écran dès qu'on couche le téléphone, ou qu'on monte dans la locomotive. Redresser le téléphone la
  // remet à sa place. Qui la réduit au bouton n'est pas contredit.
  const couche = useSyncExternalStore(suivreCouche, estCouche)
  const etaitCouche = useRef(couche)
  const derniereVue = useRef<Vue>('ensemble')
  const etaitAuPupitre = useRef(auPupitre)
  /** De combien la page est remontée en entrant dans la locomotive : elle redescend d'autant en sortant (issue 513). */
  const defile = useRef<{ avant: number; apres: number } | null>(null)
  const ailleurs = casque || dansLaPiece
  const occupe = plein || ailleurs || !possible || panne
  /** Couché pendant le mode casque ou la caméra : la scène prendra l'écran à la sortie. */
  const aAgrandir = useRef(false)
  /** Redressé dans la locomotive : le levier est à ramener à l'écran une fois la scène revenue à sa place. */
  const aPlacer = useRef(false)
  useEffect(() => {
    const vientDeSeCoucher = couche && !etaitCouche.current
    etaitCouche.current = couche
    const montee = vue === 'locomotive' && derniereVue.current !== vue
    derniereVue.current = vue
    // Choisir le pupitre agrandit l'image : sa manette passerait sous le bord.
    const pupitrePris = auPupitre && !etaitAuPupitre.current
    etaitAuPupitre.current = auPupitre
    // Qui lit la liste des pièces, plus bas, n'a pas demandé la 3D : elle ne lui saute pas aux yeux.
    if (!couche) aAgrandir.current = false
    else if (vientDeSeCoucher && ailleurs) aAgrandir.current = true
    if (couche && ((vientDeSeCoucher && regardee.current) || montee || aAgrandir.current) && !occupe) {
      aAgrandir.current = false
      pleinDeLuiMeme.current = true
      queueMicrotask(() => setPlein(true))
    } else if (!couche && pleinDeLuiMeme.current) {
      pleinDeLuiMeme.current = false
      aPlacer.current = plein && vue === 'locomotive'
      queueMicrotask(() => setPlein(false))
    }
    // Petit écran debout : le levier, le klaxon ou la manette étaient sous le bord. La page remonte d'autant, jamais plus haut
    // que la scène, pour qu'on freine sans la chercher du doigt.
    const revenue = aPlacer.current && !occupe
    if (occupe ? couche : revenue) aPlacer.current = false
    if ((montee || pupitrePris || revenue) && !couche) {
      const cadre = surface.current?.getBoundingClientRect()
      const cache = cadre ? Math.min(cadre.bottom - window.innerHeight, cadre.top) : 0
      if (cache > 0) {
        const avant = defile.current?.avant ?? window.scrollY
        window.scrollBy(0, Math.ceil(cache))
        defile.current = { avant, apres: window.scrollY }
      }
    }
  }, [couche, vue, auPupitre, plein, ailleurs, occupe])
  useLayoutEffect(() => {
    if (vue !== 'locomotive') return
    return () => {
      const place = defile.current
      defile.current = null
      // Qui a fait défiler la page depuis est allé voir autre chose : on ne le ramène pas.
      if (place && Math.abs(window.scrollY - place.apres) <= 2) window.scrollTo(0, place.avant)
    }
  }, [vue])

  // Le bouton « retour » du téléphone quitte le plein écran ou le mode casque, pas la fiche.
  useRetour(plein || casque, () => {
    setCasque(false)
    setPlein(false)
    void sortirDuPleinEcran()
  })

  const basculerCasque = async () => {
    const actif = !casque
    // Sorti du casque, le téléphone toujours couché, on retrouve la scène en grand comme avant d'y entrer.
    if (actif && plein && pleinDeLuiMeme.current) aAgrandir.current = true
    setCasque(actif)
    setPlein(false)
    setChoix(false)
    // Le casque sur le nez, aucun bouton pour repartir : le train ne va plus s'arrêter tout seul.
    if (actif) {
      // Personne ne tiendra la manette : un train qui roulait roule encore.
      if (auPupitre && (enRoute.current || cran === 0)) {
        setCran(1)
        setAllure('doucement')
      }
      enRoute.current = false
      setVersLaGare(false)
    }
    if (actif) await entrerEnPleinEcran(true)
    else await sortirDuPleinEcran()
  }

  const basculerPlein = async () => {
    pleinDeLuiMeme.current = false
    const actif = !plein
    setPlein(actif)
    setCasque(false)
    if (actif) await entrerEnPleinEcran(false)
    else await sortirDuPleinEcran()
  }

  const poserDansLaPiece = async () => {
    setMessage('')
    try {
      if (arAndroid && surface.current) {
        setDansLaPiece(true)
        setEtatRA('ouvre')
        await scene.current?.demarrerAR(surface.current, () => setDansLaPiece(false), setEtatRA)
        return
      }
      const fichier = await scene.current?.exporterUSDZ()
      if (!fichier) return
      const lien = document.createElement('a')
      lien.rel = 'ar'
      lien.href = URL.createObjectURL(fichier)
      lien.download = 'tchoutchou.usdz'
      lien.appendChild(document.createElement('img'))
      lien.click()
      setTimeout(() => URL.revokeObjectURL(lien.href), 60_000)
    } catch {
      setDansLaPiece(false)
      setMessage('La caméra n’a pas pu démarrer. Vérifiez que le navigateur a le droit de l’utiliser, puis réessayez.')
    }
  }

  const quitterLaPiece = () => {
    scene.current?.quitterRA()
    setDansLaPiece(false)
  }

  if (!possible || panne) {
    return (
      <p className="avis">
        Cet appareil ne sait pas afficher la 3D. Le plan vu de dessus montre le même circuit, avec les mêmes couleurs.
      </p>
    )
  }
  const casqueActif = casque && vue === 'locomotive'
  const pleinActif = plein && !casqueActif
  const nomPlein = !pleinActif ? 'Plein écran' : reduction.arme ? 'Oui, quitter le plein écran' : 'Quitter le plein écran'
  const autreVue = vue === 'locomotive' ? ({ vue: 'ensemble', nom: 'Voir tout le circuit', icone: 'relief' } as const) : ({ vue: 'locomotive', nom: 'Monter à bord', icone: 'locomotive' } as const)
  const loco = locomotive(prefs.modele)
  return (
    <div
      ref={surface}
      className={`scene${casqueActif ? ' casque' : ''}${pleinActif ? ' plein' : ''}`}
      data-casque={casqueActif}
      data-nuit={prefs.nuit || undefined}
      data-plein={pleinActif}
      onPointerDownCapture={auPremierGeste}
      onPointerUpCapture={(e) => {
        auPremierGeste()
        // Le premier geste, quel qu'il soit : le mode d'emploi a été lu.
        setTouche(true)
        // Un pouce tient l'image, l'autre appuie : le navigateur ne fait un appui que du premier doigt posé.
        // Un doigt qui a glissé hors du bouton avant de se lever a renoncé.
        if (e.pointerType !== 'touch' || e.isPrimary || !(e.target instanceof Element)) return
        const bouton = e.target.closest('button')
        if (bouton?.contains(document.elementFromPoint(e.clientX, e.clientY))) bouton.click()
      }}
      onKeyDownCapture={auPremierGeste}
    >
      <div ref={hote} className="toile" />
      {note}
      {dansLaPiece ? (
        <div className="commandes">
          <p className="aide consigne-ra" role="status">{consigneRA(etatRA, solIntrouvable)}</p>
          <button ref={sortieRA} type="button" className="bouton" onClick={quitterLaPiece}>
            Quitter la caméra
          </button>
        </div>
      ) : casqueActif ? (
        // Dans un casque en carton on ne touche pas l'écran, et un bouton vu d'un seul œil gêne :
        // il n'en reste qu'un, au milieu, là où les deux images se rejoignent.
        <button type="button" className="bouton sortie-casque" {...sortieCasque.props} onClick={(e) => sortieCasque.appuyer(e, () => void basculerCasque())}>
          {sortieCasque.arme ? 'Oui, quitter le mode casque' : 'Quitter le mode casque'}
        </button>
      ) : (
        <>
          <div className="reglages-train" role="group" aria-label="Réglages de la vue">
            <button type="button" className="rond" aria-pressed={sonAllume} aria-label="Son" title={toutCoupe ? 'Le son est coupé dans Réglages' : prefs.son ? 'Couper le son' : 'Mettre le son'} onClick={basculerSon}>
              <Icone nom={sonAllume ? 'son' : 'muet'} />
            </button>
            <button type="button" className="rond" aria-pressed={prefs.nuit} aria-label="Nuit" title={prefs.nuit ? 'Revenir au jour' : 'Passer à la nuit'} onClick={() => garder({ nuit: !prefs.nuit })}>
              <Icone nom={prefs.nuit ? 'nuit' : 'jour'} />
            </button>
            {/* Les boutons communs gardent leur place d'une vue à l'autre : celui qui change est au milieu, et le manquant laisse un vide. */}
            {vue === 'ensemble' ? (
              <button type="button" className="rond vers-clochettes" aria-expanded={partition} aria-label="Clochettes" title="Des clochettes le long de la voie" onClick={ouvrirPartition}>
                <Icone nom="clochette" />
              </button>
            ) : !pleinActif || couche ? (
              // Couché, c'est ainsi qu'on glisse le téléphone dans le casque : le bouton reste.
              <button type="button" className="rond" aria-pressed={false} aria-label="Mode casque" title="Mode casque" onClick={basculerCasque}>
                <Icone nom="casque" />
              </button>
            ) : (
              <span className="rond place-vide" aria-hidden="true" />
            )}
            <button ref={boutonLoco} type="button" className="rond" aria-expanded={choix} aria-label="Changer de train" title="Changer de train" onClick={() => setChoix((c) => !c)}>
              <DessinLoco modele={prefs.modele} />
            </button>
            <button type="button" className="rond" aria-label={nomPlein} title={nomPlein} {...reduction.props} onClick={(e) => reduction.appuyer(e, () => void basculerPlein())}>
              <Icone nom={pleinActif ? 'reduire' : 'plein'} />
              {reduction.arme && <span className="encore" aria-hidden="true">{typo('Encore ?')}</span>}
            </button>
            {pleinActif && changerVue && (
              <button type="button" className="rond autre-vue" aria-label={autreVue.nom} title={autreVue.nom} onClick={() => changerVue(autreVue.vue)}>
                <Icone nom={autreVue.icone} />
              </button>
            )}
            {(gare || vue === 'locomotive' || peutSApprocher) && (
              <div className="ligne-voyage">
                {gare && (
                  <JeuDeLaGare
                    gare={{ ...gare, route: versLaGare ? 'va' : glisse ? 'glisse' : 'libre', ...(versLaGare && tourEntier && { tourEntier: true }) }}
                    aller={() => {
                      reveillerSon()
                      partirPourLaGare()
                    }}
                  />
                )}
                {peutSApprocher && (
                  <button type="button" className="va-gare de-pres" aria-pressed={dePres} aria-label="Voir le train de près" title={dePres ? 'Revoir tout le circuit' : 'Suivre le train de près'} onClick={() => setDePres((p) => !p)}>
                    <Icone nom="loupe" />
                    <span>De près</span>
                  </button>
                )}
                {vue === 'locomotive' && <MiniCarte circuit={circuit} cat={cat} scene={scenePrete} couleur={robe ?? loco.caisse} />}
              </div>
            )}
          </div>
          <div className="commandes">
            {vue === 'ensemble' && !message && !touche && !choix && (
              <div className="ligne">
                <p className="aide">Glissez pour tourner autour.</p>
              </div>
            )}
            {choix && (
              <div ref={rangeeDuChoix} className="choix-loco" role="group" aria-label="Choisir le train">
                {LOCOMOTIVES.map((l) => (
                  <button key={l.id} type="button" aria-pressed={prefs.modele === l.id} aria-label={l.designation} data-long={l.nom.length > 12 || undefined} onFocus={(e) => montrerEnEntier(e.currentTarget)} onClick={() => choisirLoco(l.id)}>
                    <DessinLoco modele={l.id} />
                    <span>{l.nom}</span>
                  </button>
                ))}
              </div>
            )}
            {partition && vue === 'ensemble' && prefs.melodie && (
              <Partition scene={scenePrete} melodie={prefs.melodie} mesAirs={prefs.mesAirs} changer={(melodie, aLaMain) => garder(aLaMain ? { melodie, mesAirs: retenir(lirePreferences().mesAirs, prefs.melodie ?? melodie, melodie, MES_AIRS) } : { melodie })} essayer={(note) => reveillerSon()?.clochette(midi(note))} />
            )}
            {/* Le choix du train prend la place de la manette : les trois boutons la remplacent, pour pouvoir freiner. */}
            {auPupitre && !choix ? (
              <Pupitre scene={scenePrete} vitesseMax={loco.vitesseMax} cran={cran} seul={versLaGare || glisse} changer={pousserManette} />
            ) : (
            <div className="levier" role="group" aria-label="Vitesse du train">
              {ALLURES.map((a) => (
                <button key={a.id} type="button" aria-pressed={allure === a.id} aria-label={a.nom} data-allure={a.id} onClick={() => choisirAllure(a.id)}>
                  <Icone nom={a.icone} />
                  <span>{a.court}</span>
                </button>
              ))}
            </div>
            )}
            <div className="pile">
            {vue === 'locomotive' && (
              <button type="button" className="vers-pupitre" aria-pressed={auPupitre} aria-label="Pupitre : poste de conduite" title={auPupitre ? 'Revenir aux trois boutons' : 'Conduire avec le compteur et la manette'} onClick={() => garder({ pupitre: !prefs.pupitre })}>
                <Icone nom="compteur" />
                <span>Pupitre</span>
              </button>
            )}
            {vue === 'locomotive' && (
              <button type="button" className="vers-pupitre vers-vue-douce" aria-pressed={douce} aria-label="Vue douce" title={douce ? 'Revenir à la vue ordinaire' : 'Pour ne pas avoir mal au cœur'} onClick={() => garder({ vueDouce: !douce })}>
                <Icone nom="escargot" />
                <span>{typo('Vue douce')}</span>
              </button>
            )}
            <button type="button" className="avertisseur" aria-label={loco.id === 'grandeVitesse' ? 'Deux tons : avertisseur du train' : `${loco.avertisseur} du train`} onClick={avertir}>
              <Icone nom="avertisseur" />
              <span>{loco.avertisseur}</span>
            </button>
            </div>
            {vue === 'ensemble' && (arAndroid || iphone) && (
              <button type="button" className="bouton" onClick={poserDansLaPiece}>
                Voir dans ma pièce
              </button>
            )}
          </div>
        </>
      )}
      {avisSon && !casqueActif && (
        <p className="aide info" role="status">
          {typo('Le son est coupé dans Réglages, « Au\u00a0calme ».')}
        </p>
      )}
      {message && (
        <p className="aide erreur" role="status">
          {message}
        </p>
      )}
    </div>
  )
}
