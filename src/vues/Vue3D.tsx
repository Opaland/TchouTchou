import { consigneRA, type EtatRA } from '../domaine/ra'
import { useEffect, useRef, useState } from 'react'
import type { Catalogue, Circuit } from '../domaine/circuit'
import type { Allure } from '../domaine/conduite'
import { locomotive, LOCOMOTIVES, type ModeleLoco } from '../domaine/locomotives'
import { useMagasin } from '../etat/magasin'
import { ecrirePreferences, lirePreferences, type PreferencesTrain } from '../etat/preferences'
import { Icone, type NomIcone } from './Icone'
import { tunnelsVoulus } from '../domaine/demande'
import { creerScene, webglDisponible, type Scene3D, type Vue } from '../trois/scene'
import { creerSon, type SonTrain } from '../trois/son'

interface Props {
  circuit: Circuit
  cat: Catalogue
  largeur: number
  vue: Vue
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

/** La locomotive vue de côté, dans ses couleurs : on choisit sans lire. */
function DessinLoco({ modele }: { modele: ModeleLoco }) {
  const l = locomotive(modele)
  const roues = (xs: number[]) => xs.map((x) => <circle key={x} cx={x} cy="25" r="4" fill="#22302a" />)
  return (
    <svg className="dessin-loco" viewBox="0 0 48 30" aria-hidden="true">
      {modele === 'electrique' && (
        <>
          <rect x="6" y="11" width="38" height="12" rx="2" fill={l.caisse} />
          <rect x="6" y="3" width="16" height="10" rx="2" fill={l.caisse} />
          <rect x="4" y="1" width="20" height="3" rx="1" fill={l.toit} stroke="#22302a" strokeWidth="0.6" />
          <rect x="9" y="6" width="10" height="5" fill="#bfe3f2" />
          <rect x="30" y="8" width="7" height="3" rx="1" fill="#f4dc3a" stroke="#22302a" strokeWidth="0.5" />
          <circle cx="43" cy="17" r="2" fill="#fff3b0" stroke="#22302a" strokeWidth="0.5" />
          {roues([14, 36])}
        </>
      )}
      {modele === 'vapeur' && (
        <>
          <rect x="18" y="11" width="25" height="12" rx="6" fill={l.caisse} />
          <rect x="5" y="4" width="15" height="19" rx="1" fill={l.caisse} />
          <rect x="3" y="2" width="19" height="3" rx="1" fill={l.toit} />
          <rect x="8" y="8" width="8" height="6" fill="#bfe3f2" />
          <path d="M34 11V4h-2l1-2h6l1 2h-2v7z" fill="#22302a" />
          <circle cx="26" cy="10" r="3" fill="#f2b632" />
          <path d="M43 23l4 2h-4z" fill={l.toit} />
          {roues([11, 24, 36])}
        </>
      )}
      {modele === 'diesel' && (
        <>
          <rect x="18" y="9" width="27" height="14" rx="1" fill={l.caisse} />
          <rect x="4" y="4" width="16" height="19" rx="1" fill={l.caisse} />
          <rect x="3" y="2" width="18" height="3" rx="1" fill={l.toit} />
          <rect x="7" y="8" width="9" height="6" fill="#bfe3f2" />
          <rect x="18" y="14" width="27" height="3" fill={l.toit} />
          <rect x="32" y="6" width="5" height="3" fill="#22302a" />
          <rect x="3" y="20" width="43" height="3" fill={l.toit} />
          {roues([10, 24, 38])}
        </>
      )}
      {modele === 'grandeVitesse' && (
        <>
          <path d="M3 8h26c9 0 16 6 17 15H3z" fill={l.caisse} stroke="#22302a" strokeWidth="0.8" />
          <path d="M3 16h41l1.5 4H3z" fill={l.toit} />
          <path d="M31 10c4 1 7 3 9 5h-9z" fill="#35506e" />
          <rect x="7" y="10" width="18" height="4" rx="1" fill="#35506e" />
          {roues([12, 34])}
        </>
      )}
      {modele === 'tramtrain' && (
        <>
          <path d="M12 9l4-4-4-4M8 1h8" fill="none" stroke="#22302a" strokeWidth="1.1" />
          <path d="M3 9h31c7 0 10.5 5 11.5 14H3z" fill={l.caisse} stroke="#22302a" strokeWidth="0.8" />
          <path d="M34 9c5.5 0 8.8 3 10.3 8H36.5z" fill="#22302a" />
          <path d="M3 19.5h42.2l.3 2.5H3z" fill={l.toit} />
          <rect x="16" y="10.5" width="5" height="9" fill={l.toit} />
          <rect x="6" y="11" width="8" height="4.5" rx="1" fill="#35506e" />
          <rect x="23" y="11" width="9" height="4.5" rx="1" fill="#35506e" />
          {roues([11, 35])}
        </>
      )}
      {modele === 'regional' && (
        <>
          <path d="M30 10h8c5 0 7.5 5 8 13H30z" fill={l.caisse} />
          <rect x="3" y="2.5" width="29" height="20.5" rx="2" fill={l.caisse} />
          <rect x="4" y="1" width="27" height="2.5" rx="1" fill={l.toit} stroke="#22302a" strokeWidth="0.5" />
          <rect x="3" y="11.5" width="29" height="2" fill={l.toit} />
          <rect x="6" y="5.5" width="23" height="4.5" rx="1" fill="#35506e" />
          <rect x="6" y="15" width="23" height="4.5" rx="1" fill="#35506e" />
          <path d="M36 11.5c4 .5 6 3 7 6h-7z" fill="#35506e" />
          {roues([11, 36])}
        </>
      )}
      {modele === 'marchandises' && (
        <>
          <path d="M21 5l3-2-3-2M17 1h8" fill="none" stroke="#22302a" strokeWidth="1.1" />
          <rect x="8" y="5" width="32" height="3" rx="1" fill={l.toit} />
          <rect x="3" y="7" width="42" height="16" rx="1.5" fill={l.caisse} />
          <rect x="3" y="18" width="42" height="4" fill={l.toit} />
          <rect x="15" y="10" width="18" height="6" fill="#22302a" />
          <rect x="5" y="9.5" width="7" height="5" fill="#bfe3f2" />
          <rect x="36" y="9.5" width="7" height="5" fill="#bfe3f2" />
          {roues([9, 18, 30, 39])}
        </>
      )}
      {modele === 'autorail' && (
        <>
          <rect x="10" y="5.5" width="28" height="2.5" rx="1" fill={l.toit} stroke="#22302a" strokeWidth="0.5" />
          <rect x="2" y="7" width="44" height="16" rx="8" fill={l.caisse} />
          <path d="M5 18h38l-1 2.5H6z" fill={l.toit} />
          <rect x="11" y="10" width="26" height="5" rx="1" fill="#35506e" />
          <path d="M39.5 10c3 .8 4.5 2.6 5 5h-5z" fill="#35506e" />
          <path d="M8.5 10c-3 .8-4.5 2.6-5 5h5z" fill="#35506e" />
          {roues([12, 36])}
        </>
      )}
    </svg>
  )
}

export function Vue3D({ circuit, cat, largeur, vue }: Props) {
  /** Les trains comptés dans « Mes rails » : le train qui roule en est fait. */
  const materiel = useMagasin((s) => s.materiel)
  // Le paysage a toujours son tunnel ; il en a davantage quand « Je veux… » en demande.
  const tunnels = useMagasin((s) => Math.max(1, tunnelsVoulus(s.inventaire, s.voulu)))
  const hote = useRef<HTMLDivElement>(null)
  const toile = useRef<HTMLCanvasElement | null>(null)
  const surface = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene3D | null>(null)
  const son = useRef<SonTrain | null>(null)
  // Ce que la voie a de sonore : ses fichiers ne sont demandés que si elle le porte.
  const clochette = circuit.elements.some((e) => cat.get(e.piece)?.habit === 'clochette')
  const passage = circuit.elements.some((e) => cat.get(e.piece)?.habit === 'passage')
  const boutonLoco = useRef<HTMLButtonElement>(null)
  const rangeeDuChoix = useRef<HTMLDivElement>(null)
  const [possible] = useState(webglDisponible)
  const [allure, setAllure] = useState<Allure>(() => (mouvementsReduits() ? 'arret' : 'doucement'))
  const [prefs, setPrefs] = useState<PreferencesTrain>(lirePreferences)
  const [choix, setChoix] = useState(false)
  const [panne, setPanne] = useState(false)
  const [casque, setCasque] = useState(false)
  const [plein, setPlein] = useState(false)
  const [arAndroid, setArAndroid] = useState(false)
  const [iphone] = useState(apercuIphone)
  const [dansLaPiece, setDansLaPiece] = useState(false)
  const [etatRA, setEtatRA] = useState<EtatRA>('cherche')
  const [message, setMessage] = useState('')
  const [touche, setTouche] = useState(false)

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

  useEffect(() => {
    if (!possible || !hote.current) return
    // Un canevas neuf par scène : celui d'avant a rendu son contexte WebGL pour de bon.
    const c = document.createElement('canvas')
    c.setAttribute('role', 'img')
    c.addEventListener('pointerdown', () => setTouche(true))
    hote.current.append(c)
    toile.current = c
    try {
      scene.current = creerScene(c, circuit, cat, largeur, { calme: mouvementsReduits(), materiel, tunnels })
    } catch {
      // Le navigateur annonce WebGL mais refuse de créer la scène.
      c.remove()
      toile.current = null
      queueMicrotask(() => setPanne(true))
      return
    }
    scene.current.ecouterVitesse((ratio) => son.current?.definirVitesse(ratio))
    scene.current.ecouterSonores((quoi, duree) => (quoi === 'clochette' ? son.current?.clochette() : son.current?.sonnette(duree)))
    // Les parcours de test lisent l'état de la scène par là, sans rien coûter à chaque image.
    Object.assign(c, { sonde: () => scene.current?.sonde(), sondeSon: () => son.current?.sonde() ?? null })
    return () => {
      scene.current?.detruire()
      scene.current = null
      toile.current = null
      c.remove()
    }
  }, [possible, circuit, cat, largeur, materiel, tunnels])

  useEffect(() => {
    scene.current?.definirVue(vue)
    if (toile.current) {
      toile.current.dataset.vue = vue
      toile.current.setAttribute('aria-label', vue === 'locomotive' ? 'Le circuit vu depuis la locomotive' : 'Le circuit en trois dimensions')
    }
  }, [vue, circuit, cat, largeur, materiel, tunnels])
  useEffect(() => scene.current?.definirAllure(allure), [allure, circuit, cat, largeur, materiel, tunnels])
  useEffect(() => scene.current?.definirModele(prefs.modele), [prefs.modele, circuit, cat, largeur, materiel, tunnels])
  useEffect(() => scene.current?.definirNuit(prefs.nuit), [prefs.nuit, circuit, cat, largeur, materiel, tunnels])
  useEffect(() => scene.current?.definirCasque(casque && vue === 'locomotive'), [casque, vue, circuit, cat, largeur, materiel, tunnels])

  useEffect(() => son.current?.definirAmbiance(prefs.ambiance, prefs.nuit), [prefs.ambiance, prefs.nuit])

  // Le train s'entend dès qu'on le regarde : on est arrivé ici par un appui, le navigateur
  // laisse donc partir le son. Il s'arrête quand on quitte la vue, et se tait quand l'onglet passe derrière.
  useEffect(() => {
    const depart = lirePreferences()
    if (depart.son && navigator.userActivation?.hasBeenActive) son.current ??= creerSon(depart.modele, { ...depart, clochette: false, passage: false })
    const veille = () => son.current?.definirPause(document.hidden)
    document.addEventListener('visibilitychange', veille)
    return () => {
      document.removeEventListener('visibilitychange', veille)
      son.current?.fermer()
      son.current = null
    }
  }, [])

  // Après la création ci-dessus : ce que la voie porte, pour ne demander que les sons utiles.
  useEffect(() => son.current?.definirVoie({ clochette, passage }), [clochette, passage])

  // Sortie du plein écran par Échap ou par le geste retour : l'état suit.
  useEffect(() => {
    const suivre = () => {
      if (document.fullscreenElement) return
      setCasque(false)
      setPlein(false)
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
    ecrirePreferences(suivant)
    setPrefs(suivant)
    return suivant
  }

  /** À appeler depuis un geste : c'est seulement là que le navigateur autorise le son. */
  const reveillerSon = (reglages = prefs) => {
    if (!reglages.son) return null
    son.current ??= creerSon(reglages.modele, { ...reglages, clochette, passage })
    son.current?.definirPause(false)
    return son.current
  }
  /** Tout appui dans la scène, toile comprise, lance le son si le navigateur l'avait retenu à l'ouverture. */
  const auPremierGeste = () => {
    if (!document.hidden) reveillerSon()
  }

  const basculerSon = () => {
    const suivant = garder({ son: !prefs.son })
    if (suivant.son) reveillerSon(suivant)
    else {
      son.current?.fermer()
      son.current = null
    }
  }

  const choisirAllure = (a: Allure) => {
    // Un train qu'on arrête entre en gare : le carillon sonne quand il s'immobilise.
    reveillerSon()?.definirArretDemande(a === 'arret' && allure !== 'arret')
    setAllure(a)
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
    const gauche = bouton.offsetLeft - rangee.offsetLeft
    if (gauche < rangee.scrollLeft) rangee.scrollLeft = gauche
    else if (gauche + bouton.offsetWidth > rangee.scrollLeft + rangee.clientWidth) rangee.scrollLeft = gauche + bouton.offsetWidth - rangee.clientWidth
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

  const basculerCasque = async () => {
    const actif = !casque
    setCasque(actif)
    setPlein(false)
    setChoix(false)
    if (actif) await entrerEnPleinEcran(true)
    else await sortirDuPleinEcran()
  }

  const basculerPlein = async () => {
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
        setEtatRA('cherche')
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

  if (!possible || panne) {
    return (
      <p className="avis">
        Cet appareil ne sait pas afficher la 3D. Le plan vu de dessus montre le même circuit, avec les mêmes couleurs.
      </p>
    )
  }
  const casqueActif = casque && vue === 'locomotive'
  const pleinActif = plein && !casqueActif
  const loco = locomotive(prefs.modele)
  return (
    <div
      ref={surface}
      className={`scene${casqueActif ? ' casque' : ''}${pleinActif ? ' plein' : ''}`}
      data-casque={casqueActif}
      data-plein={pleinActif}
      onPointerDownCapture={auPremierGeste}
      onPointerUpCapture={auPremierGeste}
      onKeyDownCapture={auPremierGeste}
    >
      <div ref={hote} className="toile" />
      {dansLaPiece ? (
        <div className="commandes">
          <p className="aide" role="status">{consigneRA(etatRA)}</p>
        </div>
      ) : casqueActif ? (
        // Dans un casque en carton on ne touche pas l'écran, et un bouton vu d'un seul œil gêne :
        // il n'en reste qu'un, au milieu, là où les deux images se rejoignent.
        <button type="button" className="bouton sortie-casque" onClick={basculerCasque}>
          Quitter le mode casque
        </button>
      ) : (
        <>
          <div className="reglages-train" role="group" aria-label="Réglages de la vue">
            <button type="button" className="rond" aria-pressed={prefs.son} aria-label="Son" title={prefs.son ? 'Couper le son' : 'Mettre le son'} onClick={basculerSon}>
              <Icone nom={prefs.son ? 'son' : 'muet'} />
            </button>
            <button type="button" className="rond" aria-pressed={prefs.nuit} aria-label="Nuit" title={prefs.nuit ? 'Revenir au jour' : 'Passer à la nuit'} onClick={() => garder({ nuit: !prefs.nuit })}>
              <Icone nom={prefs.nuit ? 'nuit' : 'jour'} />
            </button>
            <button ref={boutonLoco} type="button" className="rond" aria-expanded={choix} aria-label="Changer de locomotive" title="Changer de locomotive" onClick={() => setChoix((c) => !c)}>
              <DessinLoco modele={prefs.modele} />
            </button>
            <button type="button" className="rond" aria-label={pleinActif ? 'Quitter le plein écran' : 'Plein écran'} title={pleinActif ? 'Quitter le plein écran' : 'Plein écran'} onClick={basculerPlein}>
              <Icone nom={pleinActif ? 'reduire' : 'plein'} />
            </button>
            {vue === 'locomotive' && !pleinActif && (
              <button type="button" className="rond" aria-pressed={false} aria-label="Mode casque" title="Mode casque" onClick={basculerCasque}>
                <Icone nom="casque" />
              </button>
            )}
          </div>
          <div className="commandes">
            {vue === 'ensemble' && !message && !touche && !choix && (
              <div className="ligne">
                <p className="aide">Glissez pour tourner autour.</p>
              </div>
            )}
            {choix && (
              <div ref={rangeeDuChoix} className="choix-loco" role="group" aria-label="Choisir la locomotive">
                {LOCOMOTIVES.map((l) => (
                  <button key={l.id} type="button" aria-pressed={prefs.modele === l.id} aria-label={l.designation} data-long={l.nom.length > 12 || undefined} onFocus={(e) => montrerEnEntier(e.currentTarget)} onClick={() => choisirLoco(l.id)}>
                    <DessinLoco modele={l.id} />
                    <span>{l.nom}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="levier" role="group" aria-label="Vitesse du train">
              {ALLURES.map((a) => (
                <button key={a.id} type="button" aria-pressed={allure === a.id} aria-label={a.nom} data-allure={a.id} onClick={() => choisirAllure(a.id)}>
                  <Icone nom={a.icone} />
                  <span>{a.court}</span>
                </button>
              ))}
            </div>
            <button type="button" className="avertisseur" aria-label={`${loco.avertisseur} du train`} onClick={avertir}>
              <Icone nom="avertisseur" />
              <span>{loco.avertisseur}</span>
            </button>
            {vue === 'ensemble' && (arAndroid || iphone) && (
              <button type="button" className="bouton" onClick={poserDansLaPiece}>
                Voir dans ma pièce
              </button>
            )}
          </div>
        </>
      )}
      {message && (
        <p className="aide erreur" role="status">
          {message}
        </p>
      )}
    </div>
  )
}
