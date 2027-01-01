import { useCallback, useEffect, useRef, useState } from 'react'
import { creerRelief, type Relief, type VueRelief } from '../babylon/relief'
import { webglDisponible } from '../babylon/socle'
import type { Catalogue, Circuit } from '../domaine/circuit'
import type { Allure, Cran } from '../domaine/conduite'
import { tunnelsVoulus } from '../domaine/demande'
import { locomotive } from '../domaine/locomotives'
import { AIRS, midi, retenir, type Melodie } from '../domaine/melodie'
import type { Regard } from '../domaine/relief'
import { vueDouceActive } from '../domaine/vue-douce'
import '../styles/vue-douce.css'
import type { EtatGare } from '../domaine/service-gare'
import { useMagasin } from '../etat/magasin'
import { DESSINS_AMBIANCES, NOMS_AMBIANCES } from '../jeu/ambiance'
import { meteoSuivante } from '../babylon/meteo'
import { ecrirePreferences, lirePreferences, MES_AIRS, type PreferencesTrain } from '../etat/preferences'
import { creerSon, type SonTrain } from '../trois/son'
import { ecouterAppuis, useSansDoubleAppui } from './appui'
import { useCaisseDesAppuis } from './caisse'
import { useDecors } from './Decorer'
import { Icone, type NomIcone } from './Icone'
import { JeuDeLaGare } from './JeuDeLaGare'
import { MiniCarte } from './MiniCarte'
import { useRobe } from './robe'
import { Partition } from './Partition'
import { Pupitre } from './Pupitre'
import { typo } from './typo'
import { useNoteTouchee } from './NoteTouchee'
import { allureGardee, garderAllure } from './allureGardee'
import { encoder } from '../domaine/partage'
import '../styles/relief.css'

const ALLURES: { id: Allure; nom: string; court: string; icone: NomIcone }[] = [
  { id: 'arret', nom: 'Arrêter le train', court: 'Arrêt', icone: 'arret' },
  { id: 'doucement', nom: 'Rouler doucement', court: 'Doucement', icone: 'doucement' },
  { id: 'vite', nom: 'Rouler vite', court: 'Vite', icone: 'vite' },
]
/** Par beau temps, pas le soleil du jeu : ici il serait le voisin de celui de « Nuit », et un enfant les confondrait. */
const BEAU_TEMPS = '🌈'
const mouvementsReduits = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** Le cran de la manette qui fait ce que font les trois boutons. */
const cranDe = (a: Allure): Cran => (a === 'arret' ? -1 : a === 'doucement' ? 1 : 3)

interface Props {
  circuit: Circuit
  /** Le circuit sous lequel les décors sont gardés, quand des rails ont été échangés. */
  origine?: Circuit
  cat: Catalogue
  largeur: number
  /** D'en haut, ou dans la locomotive. */
  vue: VueRelief
  /** L'angle choisi dans l'autre vue ; repris à l'ouverture, rendu à la fermeture. */
  regard?: { current: Regard | null }
}

/**
 * La vue « En relief » du nouveau moteur, pour comparer pendant le chantier : on tourne autour ou l'on monte dans la
 * locomotive, le train choisi y roule et s'entend, le paysage répond au doigt, avec la petite carte, la partition et le pupitre de la vue de toujours.
 */
export function VueChantier({ circuit, origine = circuit, cat, largeur, vue, regard }: Props) {
  const surface = useRef<HTMLDivElement>(null)
  const hote = useRef<HTMLDivElement>(null)
  const caisse = useCaisseDesAppuis(cat)
  const materiel = useMagasin((s) => s.materiel)
  const tunnels = useMagasin((s) => Math.max(1, tunnelsVoulus(s.inventaire, s.voulu)))
  const decors = useDecors(origine)
  const scene = useRef<Relief | null>(null)
  /** La même scène, pour ce qui se dessine à côté d'elle. */
  const [relief, setRelief] = useState<Relief | null>(null)
  const son = useRef<SonTrain | null>(null)
  /** Une scène sortie de l'écran se tait : on n'entend pas un train qu'on ne voit pas. */
  const enVue = useRef(true)
  const [prefs, setPrefs] = useState<PreferencesTrain>(lirePreferences)
  const { nuit, pupitre, melodie, meteo = 'beau' } = prefs
  const [gardee] = useState(() => allureGardee(encoder(circuit)))
  const [allure, setAllure] = useState<Allure>(() => gardee?.allure ?? (mouvementsReduits() ? 'arret' : 'doucement'))
  // Le pupitre reprend là où en sont les trois boutons, et leur rend la main de même.
  const [cran, setCran] = useState<Cran>(() => gardee?.cran ?? cranDe(allure))
  useEffect(() => garderAllure(encoder(circuit), allure, cran), [circuit, allure, cran])
  const [partition, setPartition] = useState(false)
  // Les deux panneaux ne tiennent pas ensemble sur un téléphone : la partition ouverte, le pupitre s'efface.
  const auPupitre = pupitre && !partition
  const uneFois = useSansDoubleAppui()
  /** Voyageurs à bord, tours bouclés ; `null` quand le circuit n'a pas d'arrêt en gare. */
  const [gare, setGare] = useState<EtatGare | null>(null)
  const route = gare?.route ?? 'libre'
  /** Le premier doigt posé sur l'image a compris : le mode d'emploi s'en va. */
  const { note, montrer: montrerNote } = useNoteTouchee()
  const [touche, setTouche] = useState(false)
  /** L'image n'est plus celle de l'ouverture : « Tout voir » y ramène. */
  const [bougee, setBougee] = useState(false)
  const boutonToutVoir = useRef<HTMLButtonElement>(null)
  // Ce que la voie a de sonore : ses fichiers ne sont demandés que si elle le porte.
  const clochette = circuit.elements.some((e) => cat.get(e.piece)?.habit === 'clochette')
  const passage = decors.some((d) => d.genre === 'passage') || circuit.elements.some((e) => cat.get(e.piece)?.habit === 'passage')
  const loco = locomotive(prefs.modele)
  const robe = useRobe()
  const enCabine = vue === 'locomotive'
  const douce = vueDouceActive(prefs.vueDouce, mouvementsReduits())
  /** La vue du moment, pour une scène qui se refait sans que le mode change. */
  const vueVoulue = useRef(vue)

  const allerALaGare = useCallback(() => {
    if (!scene.current?.allerALaGare()) return
    son.current?.definirArretDemande(false)
    setAllure((a) => (a === 'arret' ? 'doucement' : a))
  }, [])
  const [panne, setPanne] = useState(() => !webglDisponible())
  useEffect(() => {
    if (panne || !hote.current) return
    // Un canevas neuf par scène : celui d'avant a rendu son contexte WebGL pour de bon.
    const c = document.createElement('canvas')
    c.setAttribute('role', 'img')
    c.setAttribute('aria-label', 'Le circuit en trois dimensions, dans la nouvelle vue')
    const reglages = lirePreferences()
    c.addEventListener('pointerdown', () => setTouche(true))
    ecouterAppuis(c, (x, y) => {
      const coin = scene.current?.toucher(x, y)
      if (!coin) return
      if (coin === 'gare') return allerALaGare()
      scene.current?.reagir(coin)
      son.current?.paysage(coin)
      if (mouvementsReduits()) montrerNote(x, y)
    })
    hote.current.append(c)
    let neuve: Relief
    try {
      neuve = creerRelief(c, circuit, cat, largeur, { calme: mouvementsReduits(), animations: reglages, nuit: reglages.nuit, meteo: reglages.meteo, modele: reglages.modele, robe, materiel, caisse, tunnels, decors, origine, regard: regard?.current, vue: vueVoulue.current, douce: vueDouceActive(reglages.vueDouce, mouvementsReduits()) })
    } catch {
      c.remove()
      queueMicrotask(() => setPanne(true))
      return
    }
    scene.current = neuve
    setRelief(scene.current)
    neuve.ecouterVue((b) => {
      // Tout est recadré, le bouton s'en va : le focus passe à l'image, au lieu de se perdre.
      if (!b && boutonToutVoir.current && document.activeElement === boutonToutVoir.current) c.focus({ preventScroll: true })
      setBougee(b)
    })
    neuve.ecouterGare((etat, arrive) => {
      setGare(etat)
      if (!arrive) return
      setAllure('arret')
      setCran(-1)
    })
    neuve.ecouterBruits({
      vitesse: (ratio) => son.current?.definirVitesse(ratio),
      freine: () => son.current?.definirArretDemande(true),
      passe: () => son.current?.tinter(),
      sonore: (quoi, duree) => (quoi === 'clochette' ? son.current?.clochetteDuRail() : son.current?.sonnette(duree)),
    })
    neuve.ecouterClochettes('son', (_, note) => son.current?.clochette(midi(note)))
    Object.assign(c, { sonde: neuve.sonde, sondeSon: () => son.current?.sonde() ?? null })
    return () => {
      if (regard) regard.current = neuve.regard()
      neuve.detruire()
      scene.current = null
      c.remove()
    }
  }, [panne, circuit, cat, largeur, materiel, caisse, tunnels, decors, origine, regard, allerALaGare, montrerNote, robe])
  // Une scène neuve lit la préférence, que le bouton vient d'écrire : elle naît à la bonne heure.
  useEffect(() => relief?.definirNuit(nuit), [relief, nuit])
  useEffect(() => relief?.definirMeteo(meteo), [relief, meteo])
  useEffect(() => relief?.definirDouce(douce), [relief, douce])
  useEffect(() => {
    vueVoulue.current = vue
    relief?.definirVue(vue)
    const c = hote.current?.querySelector('canvas')
    if (!c) return
    c.dataset.vue = vue
    c.setAttribute('aria-label', `Le circuit ${vue === 'locomotive' ? 'vu depuis la locomotive' : 'en trois dimensions'}, dans la nouvelle vue`)
    // Depuis la locomotive, glisser ne tourne rien : le doigt fait défiler la page.
    c.style.touchAction = vue === 'locomotive' ? 'pan-y' : 'none'
  }, [relief, vue])
  useEffect(() => relief?.definirAllure(allure), [relief, allure])
  useEffect(() => relief?.definirManette(auPupitre ? cran : null), [relief, auPupitre, cran])
  useEffect(() => relief?.definirMelodie(melodie), [relief, melodie])
  // Laissé mort sur son élan, un train ne repart pas tout seul quand on revient aux trois boutons.
  useEffect(() => {
    if (!auPupitre && cran === 0 && (scene.current?.sonde().train?.vitesse ?? 0) < 1) queueMicrotask(() => setAllure('arret'))
  }, [auPupitre, cran])

  const ambiance = prefs.volumes.ambiance !== 'coupe'
  // On est arrivé ici par un appui : le navigateur laisse partir le son, et le train s'entend dès qu'on le regarde.
  // Sans image 3D, pas de son : aucun bouton ne le ferait taire (issue 966).
  useEffect(() => {
    if (panne) return
    const depart = lirePreferences()
    if (depart.son && navigator.userActivation?.hasBeenActive) son.current ??= creerSon(depart.modele, { ambiance: depart.volumes.ambiance !== 'coupe', nuit: depart.nuit })
    const veille = () => son.current?.definirPause(document.hidden || !enVue.current)
    document.addEventListener('visibilitychange', veille)
    const guet = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((vus) => {
      enVue.current = vus[vus.length - 1]?.isIntersecting ?? true
      veille()
    })
    if (surface.current) guet?.observe(surface.current)
    return () => {
      guet?.disconnect()
      document.removeEventListener('visibilitychange', veille)
      son.current?.fermer()
      son.current = null
    }
  }, [panne])
  useEffect(() => son.current?.definirAmbiance(ambiance, nuit), [ambiance, nuit])
  useEffect(() => son.current?.definirVoie({ clochette, passage }), [clochette, passage])
  // On entend monter les voyageurs.
  const montes = gare?.montes ?? 0
  useEffect(() => {
    if (montes > 0) son.current?.monter(montes)
  }, [montes])

  const garder = (changement: Partial<PreferencesTrain>) => {
    // On n'écrit que ce qui change : un réglage fait dans un autre onglet ne s'annule pas.
    ecrirePreferences({ ...lirePreferences(), ...changement })
    setPrefs({ ...prefs, ...changement })
  }
  /** À appeler depuis un geste : c'est seulement là que le navigateur autorise le son. */
  const reveillerSon = (voulu = prefs.son) => {
    if (!voulu) return null
    son.current ??= creerSon(prefs.modele, { ambiance, nuit, clochette, passage })
    son.current?.definirPause(document.hidden || !enVue.current)
    return son.current
  }
  const auPremierGeste = () => {
    if (!document.hidden) reveillerSon()
  }
  /** Les trois familles d'« Au calme » sont coupées : allumé, le haut-parleur mentirait. */
  const toutCoupe = Object.values(prefs.volumes).every((v) => v === 'coupe')
  const sonAllume = prefs.son && !toutCoupe
  /** Ce qu'on vient de dire sur l'image : le son coupé ailleurs, ou le temps qu'on vient de choisir. */
  const [avis, setAvis] = useState<string | null>(null)
  useEffect(() => {
    if (!avis) return
    const fin = window.setTimeout(() => setAvis(null), 6000)
    return () => window.clearTimeout(fin)
  }, [avis])
  const changerLeTemps = () => {
    const suivant = meteoSuivante(meteo)
    garder({ meteo: suivant })
    setAvis(NOMS_AMBIANCES[suivant])
  }
  const basculerSon = () => {
    if (toutCoupe) return setAvis('Le son est coupé dans Réglages, « Au\u00a0calme ».')
    garder({ son: !prefs.son })
    if (!prefs.son) return void reveillerSon(true)
    son.current?.fermer()
    son.current = null
  }

  const choisirAllure = (a: Allure) => {
    // Un train qu'on arrête entre en gare : le carillon sonne quand il s'immobilise. Un second appui n'efface pas la demande.
    if (a !== 'arret') son.current?.definirArretDemande(false)
    else if (allure !== 'arret') son.current?.definirArretDemande(true)
    // Reprendre le levier, c'est reprendre la conduite.
    scene.current?.reprendre()
    setAllure(a)
    setCran(cranDe(a))
  }
  const pousserManette = (c: Cran) => {
    // Freiner, ou filer sur l'élan, mène à l'arrêt : le carillon sonnera.
    if (c > 0) son.current?.definirArretDemande(false)
    else if (cran > 0 || route === 'va') son.current?.definirArretDemande(true)
    scene.current?.reprendre()
    setCran(c)
    // Les trois boutons suivent, pour qui revient à eux.
    setAllure(c < 0 ? 'arret' : c <= 1 ? 'doucement' : 'vite')
  }
  /** Un panneau qui s'ouvre agrandit l'image : sans cela, il passerait sous le bord de l'écran. */
  const amener = () => requestAnimationFrame(() => surface.current?.scrollIntoView({ block: 'nearest' }))
  const basculerPupitre = () => {
    garder({ pupitre: !pupitre })
    if (!pupitre) amener()
  }
  const basculerPartition = () => {
    // La première fois, un air connu joue déjà : on comprend en l'écoutant, puis on le change.
    if (!partition && melodie === null) garder({ melodie: AIRS[0]!.notes })
    setPartition(!partition)
    if (!partition) amener()
  }
  const changerAir = (air: Melodie, aLaMain: boolean) => garder(aLaMain ? { melodie: air, mesAirs: retenir(lirePreferences().mesAirs, melodie ?? air, air, MES_AIRS) } : { melodie: air })
  const avertir = () => {
    son.current?.avertir()
    scene.current?.avertir()
  }
  if (panne) return <p className="avis">{typo('Cet appareil ne sait pas afficher la 3D. Le plan vu de dessus montre le même circuit, avec les mêmes couleurs.')}</p>
  const toutVoir = bougee && !enCabine && (
    <button ref={boutonToutVoir} type="button" className="tout-voir" onClick={(e) => uneFois(e, () => scene.current?.toutVoir())}>
      <Icone nom="toutvoir" />
      <span>Tout voir</span>
    </button>
  )
  return (
    <div ref={surface} className="scene chantier" data-nuit={nuit || undefined} onPointerDownCapture={auPremierGeste} onPointerUpCapture={() => {
      auPremierGeste()
      setTouche(true)
    }} onKeyDownCapture={auPremierGeste}>
      <div ref={hote} className="toile" />
      {note}
      <div className="reglages-train" role="group" aria-label="Réglages de la vue">
        {/* En haut de l'image : c'est ce qu'on voit d'elle sans défiler. */}
        <p className="en-chantier" role="status">{typo('En chantier : des boutons manquent.')}</p>
        {/* À la place de la bannière : posée par-dessus l'image, elle cachait six secondes les compteurs, « Gare » et la petite carte. */}
        {avis && (
          <p className="aide info en-chantier" role="status">
            {typo(avis)}
          </p>
        )}
        <button type="button" className="rond" aria-pressed={sonAllume} aria-label="Son" title={toutCoupe ? 'Le son est coupé dans Réglages' : prefs.son ? 'Couper le son' : 'Mettre le son'} onClick={(e) => uneFois(e, basculerSon)}>
          <Icone nom={sonAllume ? 'son' : 'muet'} />
        </button>
        <button type="button" className="rond" aria-pressed={nuit} aria-label="Nuit" title={nuit ? 'Revenir au jour' : 'Passer à la nuit'} onClick={(e) => uneFois(e, () => garder({ nuit: !nuit }))}>
          <Icone nom={nuit ? 'nuit' : 'jour'} />
        </button>
        <button type="button" className="rond vers-meteo" aria-label={`Changer le temps (${NOMS_AMBIANCES[meteo]})`} title="Changer le temps" onClick={(e) => uneFois(e, changerLeTemps)}>
          {meteo === 'brouillard' ? <Icone nom="brouillard" /> : <span aria-hidden="true">{meteo === 'beau' ? BEAU_TEMPS : DESSINS_AMBIANCES[meteo]}</span>}
        </button>
        {circuit.elements.length > 0 && (
          <button type="button" className="rond vers-clochettes" aria-expanded={partition} aria-label="Clochettes" title="L’air que le train joue en roulant" onClick={(e) => uneFois(e, basculerPartition)}>
            <Icone nom="clochette" />
          </button>
        )}
        {circuit.elements.length > 0 && (
          <div className="ligne-voyage">
            {gare && <JeuDeLaGare gare={gare} aller={allerALaGare} />}
            <MiniCarte circuit={circuit} cat={cat} scene={relief} couleur={robe ?? loco.caisse} />
          </div>
        )}
      </div>
      {circuit.elements.length > 0 && (
        <div className="commandes">
          {!enCabine && !touche && !partition && !auPupitre && (
            <div className="ligne">
              <p className="aide">{typo('Un doigt : tourner. Deux doigts : approcher, déplacer.')}</p>
            </div>
          )}
          {partition && melodie && <Partition scene={relief} melodie={melodie} mesAirs={prefs.mesAirs} changer={changerAir} essayer={(note) => son.current?.clochette(midi(note))} />}
          {auPupitre ? (
            <Pupitre scene={relief} vitesseMax={loco.vitesseMax} cran={cran} seul={route !== 'libre'} changer={pousserManette} />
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
            {!partition && (
              <button type="button" className="vers-pupitre" aria-pressed={pupitre} aria-label="Pupitre : poste de conduite" title={pupitre ? 'Revenir aux trois boutons' : 'Conduire avec le compteur et la manette'} onClick={(e) => uneFois(e, basculerPupitre)}>
                <Icone nom="compteur" />
                <span>Pupitre</span>
              </button>
            )}
            {enCabine && (
              <button type="button" className="vers-pupitre vers-vue-douce" aria-pressed={douce} aria-label="Vue douce" title={douce ? 'Revenir à la vue ordinaire' : 'Pour ne pas avoir mal au cœur'} onClick={(e) => uneFois(e, () => garder({ vueDouce: !douce }))}>
                <Icone nom="escargot" />
                <span>{typo('Vue douce')}</span>
              </button>
            )}
            <button type="button" className="avertisseur" aria-label={loco.id === 'grandeVitesse' ? 'Deux tons : avertisseur du train' : `${loco.avertisseur} du train`} onClick={avertir}>
              <Icone nom="avertisseur" />
              <span>{loco.avertisseur}</span>
            </button>
            {auPupitre && toutVoir}
          </div>
          {!auPupitre && toutVoir}
        </div>
      )}
    </div>
  )
}
