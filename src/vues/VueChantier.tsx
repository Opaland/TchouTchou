import { useEffect, useRef, useState } from 'react'
import { creerRelief, type Relief } from '../babylon/relief'
import { webglDisponible } from '../babylon/socle'
import type { Catalogue, Circuit } from '../domaine/circuit'
import type { Allure } from '../domaine/conduite'
import { tunnelsVoulus } from '../domaine/demande'
import type { EtatGare } from '../domaine/service-gare'
import { useMagasin } from '../etat/magasin'
import { ecrirePreferences, lirePreferences } from '../etat/preferences'
import { creerSon, type SonTrain } from '../trois/son'
import { ecouterAppuis, useSansDoubleAppui } from './appui'
import { useCaisseDesAppuis } from './caisse'
import { useDecors } from './Decorer'
import { Icone, type NomIcone } from './Icone'
import { JeuDeLaGare } from './JeuDeLaGare'
import { typo } from './typo'

const ALLURES: { id: Allure; nom: string; court: string; icone: NomIcone }[] = [
  { id: 'arret', nom: 'Arrêter le train', court: 'Arrêt', icone: 'arret' },
  { id: 'doucement', nom: 'Rouler doucement', court: 'Doucement', icone: 'doucement' },
  { id: 'vite', nom: 'Rouler vite', court: 'Vite', icone: 'vite' },
]
const mouvementsReduits = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

interface Props {
  circuit: Circuit
  /** Le circuit sous lequel les décors sont gardés, quand des rails ont été échangés. */
  origine?: Circuit
  cat: Catalogue
  largeur: number
}

/** La vue « En relief » du nouveau moteur, pour comparer pendant le chantier : on tourne autour, le train choisi y roule, et le paysage répond au doigt. */
export function VueChantier({ circuit, origine = circuit, cat, largeur }: Props) {
  const hote = useRef<HTMLDivElement>(null)
  const caisse = useCaisseDesAppuis(cat)
  const materiel = useMagasin((s) => s.materiel)
  const tunnels = useMagasin((s) => Math.max(1, tunnelsVoulus(s.inventaire, s.voulu)))
  const decors = useDecors(origine)
  const scene = useRef<Relief | null>(null)
  /** Seuls les bruits du paysage : celui du train attend d'avoir ici son bouton pour le couper. */
  const son = useRef<SonTrain | null>(null)
  const [allure, setAllure] = useState<Allure>(() => (mouvementsReduits() ? 'arret' : 'doucement'))
  const [nuit, setNuit] = useState(() => lirePreferences().nuit)
  const uneFois = useSansDoubleAppui()
  /** Voyageurs à bord, tours bouclés ; `null` quand le circuit n'a pas d'arrêt en gare. */
  const [gare, setGare] = useState<EtatGare | null>(null)
  /** Le premier doigt posé sur l'image a compris : le mode d'emploi s'en va. */
  const [touche, setTouche] = useState(false)
  /** L'image n'est plus celle de l'ouverture : « Tout voir » y ramène. */
  const [bougee, setBougee] = useState(false)
  const boutonToutVoir = useRef<HTMLButtonElement>(null)
  const allerALaGare = () => {
    if (scene.current?.allerALaGare()) setAllure((a) => (a === 'arret' ? 'doucement' : a))
  }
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
      // Le navigateur n'accorde le son qu'à un appui : c'en est un.
      if (reglages.son) son.current ??= creerSon(reglages.modele, { train: false })
      son.current?.paysage(coin)
    })
    hote.current.append(c)
    let neuve: Relief
    try {
      neuve = creerRelief(c, circuit, cat, largeur, { calme: mouvementsReduits(), animations: reglages, nuit: reglages.nuit, modele: reglages.modele, materiel, caisse, tunnels, decors, origine })
    } catch {
      c.remove()
      queueMicrotask(() => setPanne(true))
      return
    }
    scene.current = neuve
    neuve.ecouterVue((b) => {
      // Tout est recadré, le bouton s'en va : le focus passe à l'image, au lieu de se perdre.
      if (!b && boutonToutVoir.current && document.activeElement === boutonToutVoir.current) c.focus({ preventScroll: true })
      setBougee(b)
    })
    neuve.ecouterGare((etat, arrive) => {
      setGare(etat)
      if (arrive) setAllure('arret')
    })
    Object.assign(c, { sonde: neuve.sonde, sondeSon: () => son.current?.sonde() ?? null })
    return () => {
      neuve.detruire()
      scene.current = null
      c.remove()
    }
  }, [panne, circuit, cat, largeur, materiel, caisse, tunnels, decors, origine])
  // Une scène neuve lit la préférence, que le bouton vient d'écrire : elle naît à la bonne heure.
  useEffect(() => scene.current?.definirNuit(nuit), [nuit])
  useEffect(() => scene.current?.definirAllure(allure), [allure, panne, circuit, cat, largeur, materiel, caisse, tunnels, decors, origine])
  useEffect(() => {
    const veille = () => son.current?.definirPause(document.hidden)
    document.addEventListener('visibilitychange', veille)
    return () => {
      document.removeEventListener('visibilitychange', veille)
      son.current?.fermer()
      son.current = null
    }
  }, [])
  const basculerNuit = () => {
    // On n'écrit que ce qui change : un réglage fait dans un autre onglet ne s'annule pas.
    ecrirePreferences({ ...lirePreferences(), nuit: !nuit })
    setNuit(!nuit)
  }
  const choisirAllure = (a: Allure) => {
    // Reprendre le levier, c'est reprendre la conduite.
    scene.current?.reprendre()
    setAllure(a)
  }
  if (panne) return <p className="avis">{typo('Cet appareil ne sait pas afficher la 3D. Le plan vu de dessus montre le même circuit, avec les mêmes couleurs.')}</p>
  return (
    <div className="scene chantier">
      <div ref={hote} className="toile" />
      <div className="reglages-train" role="group" aria-label="Réglages de la vue">
        {/* En haut de l'image : c'est ce qu'on voit d'elle sans défiler. */}
        <p className="en-chantier" role="status">{typo('En chantier : des boutons manquent.')}</p>
        <button type="button" className="rond" aria-pressed={nuit} aria-label="Nuit" title={nuit ? 'Revenir au jour' : 'Passer à la nuit'} onClick={(e) => uneFois(e, basculerNuit)}>
          <Icone nom={nuit ? 'nuit' : 'jour'} />
        </button>
        {gare && (
          <div className="ligne-voyage">
            <JeuDeLaGare gare={gare} aller={allerALaGare} />
          </div>
        )}
      </div>
      {circuit.elements.length > 0 && (
        <div className="commandes">
          {!touche && (
            <div className="ligne">
              <p className="aide">{typo('Un doigt : tourner. Deux doigts : approcher, déplacer.')}</p>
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
          {bougee && (
            <button ref={boutonToutVoir} type="button" className="tout-voir" onClick={(e) => uneFois(e, () => scene.current?.toutVoir())}>
              <Icone nom="toutvoir" />
              <span>Tout voir</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
