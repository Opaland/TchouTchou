import { useJeu } from '../jeu/etat'
import { lazy, Suspense, useEffect, useMemo, useState, useRef, type CSSProperties } from 'react'
import { enBiais, nombreDeRails, type Circuit, type Element } from '../domaine/circuit'
import { tunnelsVoulus } from '../domaine/demande'
import { trouver } from '../domaine/montes'
import { catalogue, dansLOrdre, indexer, totalVoie } from '../domaine/pieces'
import { niveaux, type Regard } from '../domaine/relief'
import { appuisPoses, appuisRequis, aSortir, manquantes, restantes, tunnelsPoses, defautsDeMontage } from '../domaine/validation'
import { decorsASortir } from '../domaine/compte-caisse'
import { CadranDeLaFiche } from './Cadran'
import { CartesAction } from './CartesAction'
import { CompteCaisse } from './CompteCaisse'
import { DeuxiemeCircuit, type DejaTrouve } from './DeuxiemeCircuit'

import { estCeluiDeLaBoite } from '../domaine/boite'
import { estEcarte } from '../domaine/ecartes'
import { compterPonts, direPonts } from '../domaine/ponts'
import { versGestes } from '../domaine/atelier'
import { decoder, encoder } from '../domaine/partage'
import { direFiguresSansPlace, direSansPlace, direTunnelsEnTrop } from '../domaine/decor-suit'
import { situer } from '../domaine/decor-pose'
import { ecartees, sansEchanges } from '../domaine/echange'
import { echangeRetenu, retenirEchange } from '../etat/echangeRetenu'
import { useJeuTranquille } from '../etat/jeuTranquille'
import { useSansJeu, useSansRelief } from '../etat/pause'
import { estA } from '../domaine/profils'
import { brouillonEnCours, useMagasin, type VueCircuit } from '../etat/magasin'
import { useRetour } from '../etat/retour'
import { voieDeGarage } from '../domaine/garage'
import { VoieDeGarage } from './VoieDeGarage'
import { appuiAPoser, compterPas, reprise } from '../domaine/montage'
import { Icone, type NomIcone } from './Icone'
import { Montage } from './Montage'
import { Decorer, useDecors } from './Decorer'
import { direQuantites, direRails } from './rails'
import { useEchanges } from './echanges'
import { BoutonMonte, Fete, MarqueMonte } from './Monte'
import { NomCircuit } from './NomCircuit'
import { DessinLoco } from './DessinLoco'
import { DessinDecor } from './DessinDecor'
import { ImageCircuit } from './ImageCircuit'
import { Portiques } from './Portiques'
import { Horaire } from './Horaire'
import { GARES_MIN, placesDeGare } from '../domaine/horaire'
import { ReperProfil } from './Profils'
import { patronArche, portiques } from '../domaine/portiques'
import { CleDesNumeros, hauteurDuPlan, usePlanImprime } from './PlanImprime'
import { Partage, useLienCircuit } from './Partage'
import { Nommer } from './Nommer'
import { Picto } from './Picto'
import { AjoutCaisse } from './AjoutCaisse'
import { auChoix, combien, direAvecLeRail } from './JeVeux'
import { useCaisseDesAppuis } from './caisse'
import { useDeuxGestes, useFocusRecu, useSansDoubleAppui } from './appui'
import { useTrain } from './PlanAnime'
import { aUnTour } from './TrainPlan'
import { Legende, Plan2D } from './Plan2D'
import { direSpeciales, speciales } from './speciales'
import { poseDe } from './pose'
import { typo } from './typo'
import '../styles/fiche.css'
import '../styles/depot.css'
import { compteImprime, nouvelleVueVoulue } from '../etat/preferences'
import { MaPiece } from './MaPiece'
import { ApresMontage, type Suite } from './ApresMontage'
import { Rangement } from './Rangement'
import { Depot } from './Depot'
import { Mission } from './Mission'
import { Transforme } from './Transforme'
import { resteARanger } from '../domaine/rangement'
import { DansLaPiece, PlaceAuSol } from './PlanPiece'
import { NotesCircuit } from './NotesCircuit'
import { Miroir } from './Miroir'
import { JusquOu } from './JusquOu'
import { enMiroir, retourner } from '../domaine/miroir'

// three.js ne se charge qu'à la première vue en relief.
const Vue3D = lazy(() => import('./Vue3D').then((m) => ({ default: m.Vue3D })))

// Le nouveau moteur, le temps du chantier : chargé seulement si un parent l'a demandé dans Réglages.
const VueChantier = lazy(() => import('./VueChantier').then((m) => ({ default: m.VueChantier })))

type Mode = VueCircuit
/** `court` : le mot qui tient sous le dessin quand les trois boutons partagent la largeur d'un téléphone. */
const MODES: Array<{ id: Mode; nom: string; court: string; icone: NomIcone }> = [
  { id: 'plan', nom: 'Plan', court: 'Plan', icone: 'plan' },
  { id: 'ensemble', nom: 'En relief', court: 'Relief', icone: 'relief' },
  { id: 'locomotive', nom: 'Dans la locomotive', court: 'Locomotive', icone: 'locomotive' },
]

export function FicheCircuit({ circuit }: { circuit: Circuit }) {
  const { cotes, inventaire, nomCaisse, favoris, basculerFavori, marquage, piece, ouvrirAtelier, brouillon, brouillonAvant, dejaGarde, recu, defis, collection, reves, croiser, vignette, montage: enRoute, ajouter, direAjout, paire, refermer, profil, profils } = useMagasin()
  const tranquille = useJeuTranquille()
  // Ouvert depuis « Un deuxième circuit avec le reste » : on revient au premier, qui n'est peut-être rangé nulle part.
  const second = paire !== null && !paire.revenu
  // Le bouton « retour » du téléphone referme la fiche, comme « Retour aux circuits ».
  useRetour(true, refermer)
  const aSortirTitre = useRef<HTMLHeadingElement>(null)
  const sansDoubleAppui = useSansDoubleAppui()
  // Un circuit déjà en cours dans l'atelier : on demande avant de le remplacer.
  const enCours = brouillonEnCours(brouillon)
  const [demande, setDemande] = useState(false)
  // La question s'ouvre tout entière à l'écran, le focus sur la réponse qui ne perd rien (issue 156).
  const question = useRef<HTMLDivElement>(null)
  const focusQuestion = useFocusRecu()
  const arriverQuestion = focusQuestion.arriver
  useEffect(() => {
    if (!demande) return
    question.current?.scrollIntoView({ block: 'nearest' })
    question.current?.querySelector('button')?.focus({ preventScroll: true })
    arriverQuestion()
  }, [demande, arriverQuestion])
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  // « Voir le train rouler » ouvre la fiche en relief ; sinon elle s'ouvre sur le plan.
  const [choisi, setMode] = useState<Mode>(() => useMagasin.getState().vueOuverture)
  // Relief en pause (issue 1078) : le plan, d'où que l'on vienne. Rallumé, l'écran ne repart pas seul en relief.
  const coupe = useSansRelief()
  if (coupe && choisi !== 'plan') setMode('plan')
  const mode = coupe ? 'plan' : choisi
  const jeuEnPause = useSansJeu()
  const [aComparer] = useState(nouvelleVueVoulue)
  const [compteAussi, setCompteAussi] = useState(compteImprime)
  const [nouvelle, setNouvelle] = useState(false)
  /** L'angle choisi dans l'une des deux vues en relief, retrouvé dans l'autre. */
  const regard = useRef<Regard | null>(null)
  const [montage, setMontage] = useState(false)
  // Une fois monté : l'écran choisi ensuite. En le refermant, on revient au bouton qui y menait.
  const [suite, setSuite] = useState<Suite | null>(null)
  const derniereSuite = useRef<Suite | null>(null)
  useEffect(() => {
    const venait = derniereSuite.current
    derniereSuite.current = suite
    if (suite || !venait) return
    const bouton = document.querySelector<HTMLElement>(`[data-suite="${venait}"]`)
    bouton?.scrollIntoView({ block: 'center' })
    ;(bouton ?? titre.current)?.focus({ preventScroll: true })
  }, [suite])
  const aRangerIci = useMagasin((s) => resteARanger(s.rangement, circuit))
  const jouer = useJeu((s) => s.jouer)
  const [decorer, setDecorer] = useState(false)
  // Au clavier, en sortant de « Décorer », on revient sur le bouton qui y menait.
  const entreeDecor = useRef<HTMLButtonElement>(null)
  const sortiDuDecor = useRef(false)
  useEffect(() => {
    if (decorer) sortiDuDecor.current = true
    else if (sortiDuDecor.current) {
      sortiDuDecor.current = false
      entreeDecor.current?.focus({ preventScroll: true })
    }
  }, [decorer])
  // La voie de garage : un écran à part, d'où l'on revient sur son bouton.
  const [garer, setGarer] = useState(false)
  const versGarage = useRef<HTMLButtonElement>(null)
  const sortiDuGarage = useRef(false)
  useEffect(() => {
    if (!garer && sortiDuGarage.current) {
      versGarage.current?.scrollIntoView({ block: 'center' })
      versGarage.current?.focus({ preventScroll: true })
    }
    sortiDuGarage.current = garer
  }, [garer])
  // « Image et coloriage » : un écran à part, d'où l'on revient sur son bouton.
  const [image, setImage] = useState(false)
  const versImage = useRef<HTMLButtonElement>(null)
  const sortiDeLImage = useRef(false)
  useEffect(() => {
    if (!image && sortiDeLImage.current) {
      versImage.current?.scrollIntoView({ block: 'center' })
      versImage.current?.focus({ preventScroll: true })
    }
    sortiDeLImage.current = image
  }, [image])
  // Les portiques à imprimer : un écran à part, d'où l'on revient sur son bouton.
  const [portiquer, setPortiquer] = useState(false)
  const versPortiques = useRef<HTMLButtonElement>(null)
  const sortiDesPortiques = useRef(false)
  useEffect(() => {
    if (!portiquer && sortiDesPortiques.current) {
      versPortiques.current?.scrollIntoView({ block: 'center' })
      versPortiques.current?.focus({ preventScroll: true })
    }
    sortiDesPortiques.current = portiquer
  }, [portiquer])
  // Les gares et la fiche horaire : de même.
  const [horaire, setHoraire] = useState(false)
  const versHoraire = useRef<HTMLButtonElement>(null)
  const sortiDeLHoraire = useRef(false)
  useEffect(() => {
    if (!horaire && sortiDeLHoraire.current) {
      versHoraire.current?.scrollIntoView({ block: 'center' })
      versHoraire.current?.focus({ preventScroll: true })
    }
    sortiDeLHoraire.current = horaire
  }, [horaire])
  // Les cartes d'action à imprimer : de même.
  const [cartes, setCartes] = useState(false)
  const versCartes = useRef<HTMLButtonElement>(null)
  const sortiDesCartes = useRef(false)
  useEffect(() => {
    if (!cartes && sortiDesCartes.current) {
      versCartes.current?.scrollIntoView({ block: 'center' })
      versCartes.current?.focus({ preventScroll: true })
    }
    sortiDesCartes.current = cartes
  }, [cartes])
  // En quittant le guide, « Quitter le montage » a disparu : la fiche se rouvre par le haut, le focus sur son titre.
  const titre = useRef<HTMLHeadingElement>(null)
  const sortiDuGuide = useRef(false)
  useEffect(() => {
    if (sortiDuGuide.current && !montage) {
      window.scrollTo(0, 0)
      titre.current?.focus({ preventScroll: true })
    }
    sortiDuGuide.current = montage
  }, [montage])
  // « Ma pièce », ouverte d'ici : on en revient au même endroit de la fiche (issue 177).
  const { pieceOuverte, montrerPiece, pieceVenue } = useMagasin()
  useRetour(pieceOuverte, () => montrerPiece(false))
  const dansPiece = useRef(pieceOuverte)
  useEffect(() => {
    if (dansPiece.current && !pieceOuverte) {
      const lien = document.querySelector<HTMLElement>('[data-vers-piece]')
      // Le haut du bloc à l'écran : sa réponse (« il tient », ou non) et son plan. Pièce effacée : la fiche par le haut.
      if (lien) lien.closest('.pose')?.scrollIntoView({ block: 'start' })
      else window.scrollTo(0, 0)
      ;(lien ?? titre.current)?.focus({ preventScroll: true })
    }
    dansPiece.current = pieceOuverte
  }, [pieceOuverte])
  // Le deuxième circuit trouvé : un détour par « Ma pièce » ne l'oublie pas.
  const [deuxieme, retenirDeuxieme] = useState<DejaTrouve | null>(null)
  const decors = useDecors(circuit)
  // Un guide laissé en route sur ce circuit : le bouton le dit, et y ramène.
  const aReprendre = reprise(enRoute, circuit)
  // Les rails mis à la place de ceux qu'on n'a pas : le plan, les listes et le guide les suivent.
  const code = encoder(circuit)
  const [echange, setEchange] = useState<{ code: string; elements: Element[] } | null>(() => {
    const { montage: retenu } = useMagasin.getState()
    // Un autre montage occupe la place : l'échange fait ici est retenu à part.
    const repris = reprise(retenu, circuit)?.elements ?? (paire?.revenu ? paire.adapte : null) ?? (retenu && retenu.circuit !== code ? echangeRetenu(circuit) : null)
    return repris ? { code, elements: repris } : null
  })
  const adapte = echange?.code === code ? echange.elements : null
  const suivi = useMemo(() => (adapte ? { ...circuit, elements: adapte } : circuit), [circuit, adapte])
  const croise = suivi.elements.some(enBiais)
  const places = useMemo(() => portiques(suivi, cat, cotes.largeur), [suivi, cat, cotes.largeur])
  const desservable = useMemo(() => aUnTour(suivi, cat) && placesDeGare(suivi, cat, cotes.largeur).length >= GARES_MIN, [suivi, cat, cotes.largeur])
  const archeImprimable = patronArche(cotes.largeur, cotes.hauteurPont) !== null
  // C'est déjà ce circuit-ci qu'on retouche : on y retourne.
  const dejaLui = enCours?.origine === encoder({ ...suivi, elements: versGestes(suivi.elements) })
  // Revenu du deuxième circuit, tout est rendu : le reste de la caisse peut changer sans y ramener de nouveau.
  useEffect(() => {
    if (useMagasin.getState().paire?.revenu) useMagasin.setState({ paire: null })
  }, [])
  // La sorte dont on lit la proposition, sous sa ligne de la liste.
  const [sansElle, setSansElle] = useState<string | null>(null)
  // Le code imprimé rouvre ce que la feuille montre.
  const { qr } = useLienCircuit(suivi)
  // Le même circuit venu d'un autre tirage ou d'un lien est déjà gardé : on ne le range pas deux fois.
  const garde = useMemo(() => trouver(favoris, circuit), [favoris, circuit])
  // Gardé par un autre profil seulement (issue 17) : pour celui qui joue, il reste à garder.
  const aime = Boolean(garde && estA(garde, profil, profils))
  const coeur = useDeuxGestes(aime)
  const { ecartes, basculerEcart } = useMagasin()
  const ecarte = useMemo(() => estEcarte(ecartes, circuit), [ecartes, circuit])
  const monte = garde?.monte
  // Tant que la fête est là, la marque du haut garde la place qu'elle avait : rien ne bouge sous le doigt.
  const ici = marquage?.id === circuit.id ? marquage : null
  const placeMarque = ici ? Boolean(trouver(ici.avant, circuit)?.monte) : Boolean(monte)

  // Un tunnel d'ordinaire ; davantage quand « Je veux… » en demande plusieurs.
  const tunnels = tunnelsVoulus(inventaire, useMagasin((s) => s.voulu))
  // Ce qui est posé et dessiné ; un tunnel sans droite reste gardé, mais ne sort pas de la caisse.
  const dessines = useMemo(() => situer(decors, suivi, cat, cotes.largeur, circuit), [decors, suivi, cat, cotes.largeur, circuit])
  const particulieres = useMemo(() => speciales(suivi, cat, dessines), [suivi, cat, dessines])
  const tunnelsALaMain = dessines.filter((d) => d.genre === 'tunnel').length
  const caisse = useCaisseDesAppuis(cat)
  // Le même compte que le guide : les appuis du pont ont leur étape.
  const pas = aReprendre && compterPas(suivi, cat, caisse, aReprendre.etape, aReprendre.appui)
  const infos = useMemo(() => {
    // Rails, piliers, et les tunnels que le plan montre : ils sont à sortir eux aussi. Et la gare et les arbres
    // posés, s'ils sont dans la caisse de la famille : on ne les suppose pas dans celle du coffret d'essai.
    const besoin = { ...aSortir(suivi, cat, caisse, tunnels, tunnelsALaMain), ...decorsASortir(dessines, inventaire) }
    return {
      besoin,
      // Le même tunnel ne sert pas deux fois : ceux qui portent le pont, ceux qu'on pose sur une droite.
      portent: appuisRequis(suivi, cat, caisse, cotes.largeur)['tunnel'] ?? 0,
      abris: tunnelsPoses(suivi, cat, caisse, tunnels, tunnelsALaMain),
      manque: manquantes(suivi, cat, inventaire),
      reste: restantes(suivi, cat, inventaire, tunnels, tunnelsALaMain),
      presents: new Set<string>([...niveaux(suivi, cat), ...appuisPoses(suivi, cat, caisse, cotes.largeur).map((s) => `appui-${s.par}`)]),
      defauts: defautsDeMontage(suivi, cat, cotes.largeur),
    }
  }, [suivi, cat, cotes.largeur, inventaire, caisse, tunnels, tunnelsALaMain, dessines])

  const { abris, portent } = infos
  // Les toits dessinés : sans rails saisis, on ne compte pas ceux de la caisse, on ne la connaît pas (issue 879).
  const toits = totalVoie(inventaire, cat) > 0 ? abris : Math.max(abris, tunnelsALaMain)
  const deLaCaisse = totalVoie(inventaire, cat) > 0
  const lesPonts = useMemo(() => direPonts(compterPonts(suivi, cat, cotes.largeur)), [suivi, cat, cotes.largeur])
  // Les tunnels et les piliers à sortir : le même compte que sur la carte, et que dans la liste (issues 788 et 866).
  const avecLesRails = direAvecLeRail(infos.besoin, caisse)
  // Ce qui est posé mais n'a plus de droite (aiguillage mis à sa place) : gardé, pas dessiné.
  const sansPlace = direSansPlace(decors, dessines)
  // De même pour les arbres et les autres, quand de nouvelles mesures ont réduit le circuit.
  const figuresSansPlace = direFiguresSansPlace(decors, dessines)
  const echanges = useEchanges(circuit, suivi, cat, cotes.largeur, inventaire, infos.besoin, aReprendre?.etape ?? 0, (aReprendre?.absentes ?? []).join())
  // Le tunnel n'est pas un rail du circuit : on dit quoi en faire.
  const roleTunnel = portent > 0 && abris > 0 ? `(${portent} sous le pont, ${abris} à poser par-dessus)` : portent > 0 ? '(sous le pont)' : '(à poser par-dessus)'
  const liste = (inv: Record<string, number>) => (
    <ul className="liste-pieces">
      {dansLOrdre(inv).map(([id, q]) => (
        <li key={id}>
          <Nommer id={id} nom={cat.get(id)?.nom ?? id} seul>
            <Picto id={id} />
          </Nommer>
          <strong>{q}</strong>{' '}
          {/* Le bouton est sous le nom de son rail : sur sa propre ligne, on ne savait pas duquel il parlait. */}
          <span className="nom-rail">
            <span>
              {cat.get(id)?.nom ?? id}
              {id === 'tunnel' && inv === infos.besoin && ` ${roleTunnel}`}
              {id === 'pilier' && auChoix(infos.besoin, caisse) && ' (ou un tunnel)'}
            </span>
            {inv === infos.besoin && echanges.has(id) && (
              <button type="button" className="bouton discret pas-eue" aria-expanded={sansElle === id} aria-label={`Je ne l’ai pas : ${cat.get(id)?.nom ?? id}`} onClick={() => setSansElle((s) => (s === id ? null : id))}>
                {typo('Je ne l’ai pas')}
              </button>
            )}
          </span>
          {inv === infos.besoin && echanges.has(id) && sansElle === id && (
            <div className="proposition" role="status">
              <p>
                <strong>{typo(`À la place : ${direRails(echanges.get(id)!.posees)}`)}</strong>
                {typo(`, pour ${direRails(echanges.get(id)!.retirees)}.`)}
              </p>
              <button type="button" className="bouton principal" onClick={() => appliquer(echanges.get(id)!.elements)}>
                {typo('J’échange')}
              </button>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
  // Sans rails saisis (lien reçu d'un proche, circuit du coffret d'essai), on ne sait pas ce qui manque : on ne l'affirme pas.
  const caisseConnue = totalVoie(inventaire, cat) > 0
  // Ce qui reste pour un deuxième circuit : pas les sortes échangées, la caisse les compte mais on ne les a pas trouvées.
  // Pareil pour celles qu'on a passées : si on a cherché en vain, il n'y en a plus dans la caisse.
  const montee = enRoute?.circuit === code ? { ...circuit, elements: (enRoute.adapte && decoder(enRoute.adapte)) || circuit.elements } : null
  const passees = montee && enRoute ? [...enRoute.absentes.map((i) => montee.elements[i]?.piece), ...(enRoute.sansAppui ?? []).map((i) => appuiAPoser(montee, cat, i, caisse)?.par)].filter((id) => id !== undefined) : []
  const sansElles = new Set([...(adapte ? ecartees(circuit, suivi) : []), ...passees])
  // Le guide est allé au bout sans tout trouver, et rien n'a été marqué : le bilan se relit ici, même après un rechargement.
  const introuvables = aReprendre ? {} : passees.reduce<Record<string, number>>((n, id) => ({ ...n, [id]: (n[id] ?? 0) + 1 }), {})
  // Baissée depuis au nombre de pièces trouvées, la caisse est déjà corrigée : le redire la ferait baisser deux fois.
  const aCorriger = caisseConnue && Object.entries(introuvables).some(([id, n]) => (inventaire[id] ?? 0) > (infos.besoin[id] ?? 0) - n)
  const resteLibre = Object.fromEntries(Object.entries(infos.reste).filter(([id]) => !sansElles.has(id)))
  // Ce que la caisse n'a pas est dit, et reste dessiné : l'enfant l'a posé.
  const tunnelsEnTrop = caisseConnue ? direTunnelsEnTrop(tunnelsALaMain, inventaire['tunnel'] ?? 0, portent) : null
  const manque = caisseConnue && Object.keys(infos.manque).length > 0
  // La feuille imprimée : ce qu'elle porte d'autre décide de la place du plan.
  const sansPlaceDansLaPiece = piece !== null && !poseDe(suivi, cat, piece, cotes.largeur, circuit).pose
  const hauteurPlan = hauteurDuPlan({ piece: piece !== null, alerte: manque || infos.defauts.length > 0 || sansPlaceDansLaPiece, compte: caisseConnue && compteAussi })
  // Avec ce qui reste de la caisse : rien à garder, elle se redit à chaque ouverture.
  const garage = useMemo(() => (caisseConnue && infos.defauts.length === 0 ? voieDeGarage(suivi, cat, resteLibre, cotes.largeur, piece ?? undefined) : null), [caisseConnue, infos.defauts, suivi, cat, resteLibre, cotes.largeur, piece])
  const imprime = usePlanImprime({ circuit: suivi, origine: circuit, cat, largeur: cotes.largeur, tunnel: abris, decors, hauteur: hauteurPlan })
  const appliquer = (elements: Element[] | null) => {
    retenirEchange(circuit, elements)
    setEchange(elements && { code, elements })
    setSansElle(null)
    // Retenu avec le montage, sans écraser celui d'un autre circuit laissé en route.
    const { montage: autre, noterMontage } = useMagasin.getState()
    // En cours de montage, l'étape se compte dans le circuit qu'on retrouve.
    const ou = aReprendre && !elements ? sansEchanges(circuit.elements, suivi.elements, aReprendre) : aReprendre
    if (!autre || autre.circuit === code) noterMontage(circuit, ou?.etape ?? 0, ou?.absentes ?? [], elements ?? circuit.elements, { appui: ou?.appui, sansAppui: ou?.sansAppui })
    requestAnimationFrame(() => aSortirTitre.current?.focus())
  }
  // Retourné, le circuit garde ses rails échangés.
  const auMiroir = () => {
    if (adapte) {
      setEchange({ code: encoder(retourner(circuit)), elements: enMiroir(adapte) })
      retenirEchange(retourner(circuit), enMiroir(adapte))
    }
    setSansElle(null)
    useMagasin.getState().retournerOuvert()
  }
  // Le petit train du plan, tant que le plan est à l'écran : la fête ne fait pas passer un second train à côté.
  const { train, bouton: boutonTrain } = useTrain(!montage && !decorer && !image && !suite && mode === 'plan' && aUnTour(suivi, cat))
  if (montage)
    return (
      <Montage
        circuit={circuit}
        depart={adapte ?? undefined}
        habille={{ tunnels: abris, decors }}
        fermer={(elements, ensuite) => {
          setSuite(ensuite ?? null)
          setEchange(elements === circuit.elements ? null : { code, elements })
          retenirEchange(circuit, elements === circuit.elements ? null : elements)
          setMontage(false)
        }}
      />
    )
  if (suite === 'mission') return <Mission circuit={circuit} suivi={suivi} cat={cat} fermer={() => setSuite(null)} />
  if (suite === 'transforme') return <Transforme circuit={circuit} suivi={suivi} cat={cat} fermer={() => setSuite(null)} />
  if (suite === 'depot') return <Depot circuit={circuit} suivi={suivi} cat={cat} largeur={cotes.largeur} tunnel={abris} decors={decors} fermer={() => setSuite(null)} />
  if (suite === 'ranger') return <Rangement circuit={circuit} suivi={suivi} cat={cat} fermer={() => setSuite(null)} />
  if (pieceOuverte) return <MaPiece key={pieceVenue} circuit fermer={() => montrerPiece(false)} />
  if (decorer) return <Decorer circuit={suivi} origine={circuit} cat={cat} largeur={cotes.largeur} tunnel={abris} fermer={() => setDecorer(false)} />
  if (garer && garage) return <VoieDeGarage circuit={suivi} cat={cat} largeur={cotes.largeur} voie={garage} fermer={() => setGarer(false)} />
  if (portiquer) return <Portiques circuit={suivi} origine={circuit} cat={cat} largeur={cotes.largeur} hauteurPont={cotes.hauteurPont} places={places} fermer={() => setPortiquer(false)} />
  if (horaire) return <Horaire circuit={suivi} origine={circuit} cat={cat} largeur={cotes.largeur} fermer={() => setHoraire(false)} />
  if (cartes) return <CartesAction fermer={() => setCartes(false)} />
  if (image) return <ImageCircuit circuit={suivi} origine={circuit} cat={cat} largeur={cotes.largeur} tunnel={abris} decors={decors} fermer={() => setImage(false)} />

  return (
    <>
    <section className="page fiche">
      <ReperProfil />
      <button type="button" className="retour" onClick={refermer}>
        <Icone nom="retour" />
        {second ? 'Retour au premier circuit' : defis ? 'Retour aux défis' : collection ? 'Retour à la collection' : reves ? 'Retour aux rêves' : croiser ? 'Retour au croisement' : 'Retour aux circuits'}
      </button>
      <h1 ref={titre} tabIndex={-1}>
        {typo(circuit.nom)}
      </h1>
      {/* Le circuit inventé dans l'atelier avait la forme de celui-ci : on n'en a pas rangé un second, et on le dit. */}
      {dejaGarde === circuit.id && (
        <p className="note" role="status">
          {typo('Vous aviez déjà gardé ce circuit : le voici, avec son nom et ses dates. Il n’a pas été rangé une seconde fois.')}
        </p>
      )}
      {placeMarque && !tranquille &&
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

      {/* Au-dessus de l'image : dessous, les deux façons de lancer le circuit passaient sous le bas de l'écran dès qu'il est un peu court. */}
      <div className="tete-vue">
        {infos.defauts.length === 0 && (
          <div className="actions lancer">
            <button
              type="button"
              className="bouton principal"
              onClick={() => {
                // Un nouveau montage commence : la fête du précédent est finie.
                useMagasin.setState({ marquage: null })
                setMontage(true)
              }}
            >
              <Icone nom="monter" />
              {pas && pas.numero > 1 ? typo(`Reprendre le montage : pièce ${pas.numero} sur ${pas.total}`) : 'Monter ce circuit'}
            </button>
            {!jeuEnPause && (
              <button type="button" className="bouton" onClick={() => jouer(suivi, circuit)}>
                <Icone nom="locomotive" />
                Piloter dans le jeu
              </button>
            )}
          </div>
        )}
        {!coupe && (
          <div className="modes" role="group" aria-label="Façon de voir le circuit">
            {MODES.map((m) => (
              <button key={m.id} type="button" aria-pressed={mode === m.id} aria-label={m.nom} onClick={() => setMode(m.id)}>
                <Icone nom={m.icone} />
                <span className="nom-long">{m.nom}</span>
                <span className="nom-court">{m.court}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {Object.keys(introuvables).length > 0 && (
        <p className="note bilan-dernier">{typo(`Au dernier montage, il manquait : ${direQuantites(introuvables)}.${aCorriger ? ' Si ce n’est pas déjà fait, corrigez la caisse dans « Mes rails ».' : ''}`)}</p>
      )}

      {aComparer && mode !== 'plan' && (
        <div className="comparer" role="group" aria-label="Comparer les deux vues en relief">
          <button type="button" aria-pressed={!nouvelle} onClick={() => setNouvelle(false)}>
            Vue actuelle
          </button>
          <button type="button" aria-pressed={nouvelle} onClick={() => setNouvelle(true)}>
            Nouvelle vue
          </button>
        </div>
      )}

      {mode === 'plan' ? (
        <div className="tapis">
          <Plan2D circuit={suivi} cat={cat} largeur={cotes.largeur} titre={`Plan du circuit ${circuit.nom}${direSpeciales(particulieres)}`} tunnel={abris} train={train} decors={decors} origine={circuit} />
        </div>
      ) : (
        <div className="tapis">
          <Suspense fallback={<p className="avis attente-relief">On pose les rails…</p>}>
            {nouvelle ? (
              <VueChantier circuit={suivi} origine={circuit} cat={cat} largeur={cotes.largeur} vue={mode} regard={regard} />
            ) : (
              <Vue3D circuit={suivi} origine={circuit} cat={cat} largeur={cotes.largeur} vue={mode} changerVue={setMode} regard={aComparer ? regard : undefined} />
            )}
          </Suspense>
        </div>
      )}
      {/* À l'impression, ni la vue en relief ni le plan de l'écran : le plan numéroté, sur fond blanc. */}
      {imprime && (
        <>
          <div className={mode === 'plan' ? 'pour-impression plan-imprime' : 'tapis pour-impression plan-imprime'} data-ensemble={imprime.feuille ? '' : undefined} style={{ '--haut-plan': `${imprime.haut}mm` } as CSSProperties}>
            {imprime.petit}
          </div>
          <CleDesNumeros avecAppuis={imprime.avecAppuis} ailleurs={imprime.feuille !== null} />
        </>
      )}
      <div className="sous-vue">
        <p className="chapo">
          {collection && vignette && !second && <strong>{typo(`N° ${vignette.numero} de ta collection. `)}</strong>}
          {typo(`${nombreDeRails(suivi.elements)} rails${avecLesRails ? ` et ${avecLesRails}` : ''}`)}, <PlaceAuSol circuit={suivi} origine={circuit} cat={cat} largeur={cotes.largeur} /> au sol.
        </p>
        {/* Tout près de l'image : plus bas, un enfant devait faire défiler pour le trouver. */}
        <button ref={entreeDecor} type="button" className="bouton entree-decor" onClick={() => setDecorer(true)}>
          <DessinDecor genre="arbre" />
          Décorer
        </button>
        {mode === 'plan' && boutonTrain}
        {/* Un tour complet est un point d'arrêt (issue 38). Il reste là une fois monté : rien ne bouge au-dessus du doigt. */}
        {aUnTour(suivi, cat) && (
          <button type="button" className="bouton entree-depot" data-suite="depot" onClick={() => setSuite('depot')}>
            <Icone nom="depot" />
            On arrête
          </button>
        )}
      </div>
      <Legende presents={infos.presents} pieces={particulieres} relief={mode !== 'plan'} />
      {croise && infos.defauts.length === 0 && (
        <p className="note">
          {typo('Dans un Y, le train change de côté : à chaque tour, il passe deux fois sur les deux Y. Ce circuit n’a pas encore été monté en entier avec de vrais rails.')}
        </p>
      )}
      {estCeluiDeLaBoite(suivi) && <p className="note">{typo('C’est le huit dessiné sur la boîte des coffrets Lillabo de 20 et 45 pièces.')}</p>}
      {lesPonts && infos.defauts.length === 0 && <p className="note">{typo(lesPonts)}</p>}
      {tunnelsEnTrop && (
        <p className="note avec-picto trop-de-tunnels">
          <Picto id="tunnel" />
          <span>{typo(tunnelsEnTrop)}</span>
        </p>
      )}
      {/* « Les toits violets sont les tunnels de la caisse » serait faux quand il y en a trop. */}
      {toits > 0 && !tunnelsEnTrop && (
        <p className="note avec-picto">
          <Picto id="tunnel" />
          <span>
            {typo(
              toits > 1
                ? `Les toits violets, sur le plan, ce sont ${deLaCaisse ? 'les tunnels de la caisse' : 'des tunnels'} : chacun se pose par-dessus sa droite, une fois les rails montés.`
                : `Le toit violet, sur le plan, c’est ${deLaCaisse ? 'le tunnel de la caisse' : 'un tunnel'} : il se pose par-dessus cette droite, une fois les rails montés.`,
            )}
          </span>
        </p>
      )}
      {sansPlace && (
        <p className="note avec-picto sans-place" role="status">
          <Picto id={sansPlace.genre === 'tunnel' ? 'tunnel' : 'passage-a-niveau'} />
          <span>{typo(`Pas de droite libre pour ${sansPlace.quoi} : ${sansPlace.plusieurs ? 'ils ne sont pas dessinés' : 'il n’est pas dessiné'}.`)}</span>
        </p>
      )}
      {figuresSansPlace && (
        <p className="note avec-picto sans-place" role="status">
          <DessinDecor genre={figuresSansPlace.genre} />
          <span>{typo(`Plus assez de place pour dessiner ${figuresSansPlace.quoi}.`)}</span>
        </p>
      )}

      {garage && (
        <button ref={versGarage} type="button" className="bouton entree-garage" onClick={() => setGarer(true)}>
          Voie de garage
        </button>
      )}
      <Miroir circuit={suivi} cat={cat} caisse={caisseConnue ? inventaire : null} retourner={auMiroir}>
        <BoutonMonte circuit={circuit} monte={monte} />
      </Miroir>
      <Fete circuit={circuit} sansTrain={Boolean(train?.roule)} />
      {(monte || aRangerIci) && <ApresMontage circuit={circuit} suivi={suivi} cat={cat} choisir={setSuite} sansDepot={aUnTour(suivi, cat)} />}
      {/* Sous le plan et l'action : au-dessus, il pousserait les commandes du train hors de l'écran. */}
      {recu === circuit.id && (
        <p className="note note-recu" role="status">
          {typo('Ce circuit reçu par un lien est rangé dans « Mes circuits ».')}
        </p>
      )}

      {manque && (
        <div className="avis alerte il-manque" role="status">
          <h2>Il manque des pièces dans la caisse</h2>
          {liste(infos.manque)}
          <button
            type="button"
            className="bouton"
            onClick={() => {
              ajouter(infos.manque)
              direAjout(Object.entries(infos.manque).map(([id, n]) => combien(id, n)).join(', '), circuit.id)
              requestAnimationFrame(() => aSortirTitre.current?.focus())
            }}
          >
            <Icone nom="caisse" />
            Je les ai : les ajouter
          </button>
        </div>
      )}
      <AjoutCaisse fiche={circuit.id} apresAnnulation={() => aSortirTitre.current?.focus()} />

      <h2 ref={aSortirTitre} className="a-sortir" tabIndex={-1}>
        Les pièces à sortir
      </h2>
      {adapte && (
        <div className="echange-fait" role="status">
          <p className="note">{typo('Rails échangés : le plan, la liste et le guide en tiennent compte.')}</p>
          <button type="button" className="bouton discret" onClick={() => appliquer(null)}>
            {typo('Remettre les rails d’origine')}
          </button>
        </div>
      )}
      {liste(infos.besoin)}

      {piece && <DansLaPiece circuit={suivi} origine={circuit} cat={cat} piece={piece} largeur={cotes.largeur} auMiroir={auMiroir} />}

      <section className="pour-jouer" aria-labelledby="pour-jouer">
        <h2 id="pour-jouer">Pour jouer et comprendre</h2>
        {infos.defauts.length === 0 && <NotesCircuit circuit={suivi} cat={cat} />}
        {infos.defauts.length === 0 && <JusquOu key={encoder(suivi)} circuit={suivi} origine={circuit} cat={cat} largeur={cotes.largeur} />}
        <CadranDeLaFiche elements={suivi.elements} cat={cat} />
        <div className="actions">
          <button type="button" className="bouton" ref={versImage} onClick={() => setImage(true)}>
            <Icone nom="images" />
            Image et coloriage
          </button>
          {infos.defauts.length === 0 && places.length > 0 && archeImprimable && (
            <button type="button" className="bouton entree-portiques" ref={versPortiques} onClick={() => setPortiquer(true)}>
              <Icone nom="portique" />
              Portiques à imprimer
            </button>
          )}
          {infos.defauts.length === 0 && desservable && (
            <button type="button" className="bouton entree-gares" ref={versHoraire} onClick={() => setHoraire(true)}>
              <Icone nom="gare" />
              Gares et horaire
            </button>
          )}
          <button type="button" className="bouton entree-cartes" ref={versCartes} onClick={() => setCartes(true)}>
            <Icone nom="cartes" />
            Cartes d’action à imprimer
          </button>
        </div>
        {infos.defauts.length === 0 && places.length > 0 && !archeImprimable && (
          <p className="note portiques-trop-hauts">
            {typo(`Pas de portiques à imprimer : avec un pont de ${String(cotes.hauteurPont / 10).replace('.', ',')} cm de haut, la bande de papier d’une arche serait plus longue qu’une feuille.`)}
          </p>
        )}
      </section>

      {/* Trop de tunnels posés : le tableau le compte comme la note, et dit ce qu'il en manque (issue 876). */}
      {caisseConnue && <CompteCaisse inventaire={inventaire} besoin={tunnelsEnTrop ? { ...infos.besoin, tunnel: portent + tunnelsALaMain } : infos.besoin} cat={cat} imprime={compteAussi} choisir={setCompteAussi} />}
      {/* Quand il manque des rails à celui-ci, on n'en propose pas un second. */}
      {caisseConnue && !manque && totalVoie(resteLibre, cat) > 0 && (
        <DeuxiemeCircuit key={JSON.stringify([circuit.id, encoder(suivi), resteLibre, cotes, piece])} premier={suivi} origine={circuit} adapte={adapte} reste={resteLibre} cat={cat} cotes={cotes} piece={piece} deja={deuxieme} retenir={retenirDeuxieme} />
      )}

      <div className="actions">
        <button type="button" className="bouton" data-garde={aime} {...coeur.props} onClick={(e) => coeur.appuyer(e, () => basculerFavori(garde?.circuit ?? circuit))}>
          <Icone nom="coeur" />
          {aime ? (coeur.arme ? 'Oui, retirer ce circuit' : 'Ne plus garder ce circuit') : 'Garder ce circuit'}
        </button>
      </div>
      {aime && <NomCircuit circuit={circuit} />}
      <div className="actions">
        {/* L'atelier pose une voie à la fois : il ne sait pas repasser sur les Y d'un croisement. */}
        {!croise && (
          <button type="button" className="bouton" onClick={() => (dejaLui ? ouvrirAtelier() : enCours ? setDemande(true) : ouvrirAtelier(suivi, circuit))}>
            <Icone nom="crayon" />
            Modifier ce circuit
          </button>
        )}
        {/* Un circuit gardé ne s'écarte pas : les deux se contrediraient. */}
        {!aime && (
          <button type="button" className="bouton" onClick={(e) => sansDoubleAppui(e, () => basculerEcart(circuit))}>
            {ecarte ? 'Le proposer de nouveau' : 'Ne plus le proposer'}
          </button>
        )}
      </div>
      <p className="note note-ecart" role="status">
        {ecarte ? typo('Circuit écarté : ce tracé ne sera plus proposé. Vous le retrouvez en bas de « Mes circuits ».') : ''}
      </p>
      {demande && enCours && (
        <div className="avis demande" role="alert" ref={question}>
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
            <button type="button" className="bouton principal" onClick={(e) => !focusQuestion.ignore(e) && ouvrirAtelier()}>
              Continuer le mien
            </button>
            <button type="button" className="bouton" onClick={() => ouvrirAtelier(suivi, circuit)}>
              Le remplacer par celui-ci
            </button>
          </div>
        </div>
      )}
      <div className="actions">
        <button type="button" className="bouton" onClick={() => window.print()}>
          {caisseConnue && compteAussi ? 'Imprimer le plan, la liste des pièces et le tableau' : 'Imprimer le plan et la liste des pièces'}
        </button>
      </div>
      <Partage circuit={suivi} />
      {/* La feuille imprimée est signée, et ramène au circuit : on la retrouve sur le frigo, on vise le code. */}
      <footer className="pied-impression">
        {qr && <div className="qr" role="img" aria-label="QR code du circuit" dangerouslySetInnerHTML={{ __html: qr }} />}
        <p>
          <span className="enseigne">
            <DessinLoco modele="electrique" visage />
            <span>TchouTchou</span>
          </span>
          {typo('Pour revoir ce circuit et le monter pièce par pièce, visez ce code avec un téléphone.')}
          {/* Trois feuilles au mur, trois caisses : chacune dit la sienne (issue 918). */}
          {caisseConnue && nomCaisse && <span className="caisse-imprimee">{typo(`Caisse : « ${nomCaisse} ».`)}</span>}
        </p>
      </footer>
    </section>
    {imprime?.feuille && (
      <div className="feuille-plan">
        <h2>{typo(circuit.nom)}</h2>
        <CleDesNumeros avecAppuis={imprime.avecAppuis} />
        {imprime.feuille}
      </div>
    )}
    </>
  )
}
