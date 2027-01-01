import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { emprise, type Circuit, type Element } from '../domaine/circuit'
import { ecartees, echangeAuGuide, remplacees, type Echange } from '../domaine/echange'
import { quiFaitQuoi } from '../domaine/a-deux'
import { appuiAPoser, compterPas, consigne, consigneAppui, etapeAPoser, reprise } from '../domaine/montage'
import { catalogue, indexer } from '../domaine/pieces'
import { useEquipe } from '../etat/equipe'
import { useJeuTranquille } from '../etat/jeuTranquille'
import { useMagasin } from '../etat/magasin'
import { useSansPlateau } from '../etat/sansPlateau'
import { useRetour } from '../etat/retour'
import { direSurCircuit } from '../etat/titre'
import type { DecorPose } from '../domaine/decor-pose'
import { rangementDe } from '../domaine/rangement'
import { plateauDe } from '../domaine/plateau'
import { PlateauPret } from './PlateauPret'
import { ActiviteDApres } from './ActiviteDApres'
import { ADeux, QuiFaitQuoi } from './ADeux'
import { ApresMontage, type Suite } from './ApresMontage'
import { CoinParents } from './CoinParents'
import { Deroule } from './Deroule'
import { HautParleur } from './HautParleur'
import { Icone } from './Icone'
import { Fete } from './Monte'
import { Picto } from './Picto'
import { delaiDappui, useDeuxGestes, useGardeVisible, useSansDoubleAppui } from './appui'
import { useCaisseDesAppuis } from './caisse'
import { Plan2D } from './Plan2D'
import { direAToi, direPlateau, lireAppui, lireBilan, lireConsigne, lireEchange, lireEncore, lireFete, lirePlateau, lireRoles, useLecture } from './lecture'
import { useTrain } from './PlanAnime'
import { direQuantites, direRails } from './rails'
import { aUnTour } from './TrainPlan'
import { tourDuY, useSens } from './pose'
import { typo } from './typo'
import { useEcranAllume } from './veille'

/** Amène à l'écran le titre « Et maintenant ? », s'il est là. */
const montrerSuite = () => document.querySelector('.montage .apres-montage h2')?.scrollIntoView({ block: 'nearest' })

/** Le temps de lire « C'est noté » avant qu'il ne rende le plan. En millisecondes. */
const DUREE_NOTE = 4000

/**
 * Guide pas à pas : une pièce à la fois, et on note celles qu'on ne trouve pas.
 * `depart` : les rails échangés sur la fiche ; `fermer` rend ceux avec lesquels on quitte, et ce qu'on a choisi de faire ensuite.
 * `habille` : les tunnels à poser par-dessus la voie et les décors de la fiche, montrés une fois tous les rails posés.
 */
export function Montage({ circuit, depart, habille, fermer: sortir }: { circuit: Circuit; depart?: Element[]; habille?: { tunnels: number; decors: DecorPose[] }; fermer: (elements: Element[], suite?: Suite) => void }) {
  const { cotes, marquage, marquerMonte, preparerRangement, rangement, noterRangement, noterMontage, oublierMontage, inventaire, collection, ouvrir, paire } = useMagasin()
  // Qui a reçu le circuit par lien n'a pas de caisse à corriger.
  const caisseConnue = Object.keys(inventaire).length > 0
  const fete = marquage?.id === circuit.id && marquage.sens === 'monte' ? marquage : null
  const vientDEtreMarque = Boolean(fete) && !fete?.annule
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const caisse = useCaisseDesAppuis(cat)
  const remiseAZero = useDeuxGestes()
  // Le guide laissé en route (téléphone verrouillé, « retour », page rechargée) reprend à sa pièce.
  const [repris] = useState(() => reprise(useMagasin.getState().montage, circuit))
  const [etape, setEtape] = useState(() => etapeAPoser(repris?.elements ?? circuit.elements, repris?.etape ?? 0))
  // Les rails qu'on monte : ceux du circuit, ou ceux mis à la place des introuvables.
  const [elements, setElements] = useState(() => depart ?? repris?.elements ?? circuit.elements)
  const suivi = useMemo(() => (elements === circuit.elements ? circuit : { ...circuit, elements }), [circuit, elements])
  const [propose, setPropose] = useState<Echange | null>(null)
  // Le dernier échange s'annule tant qu'on n'a rien posé depuis.
  const [avantEchange, setAvantEchange] = useState<{ elements: Element[]; rang: number; etape: number; absentes: number[] } | null>(null)
  const fermer = () => sortir(elements)
  // Le bouton « retour » du téléphone quitte le guide ; où l'on en est reste gardé.
  useRetour(true, fermer)
  const appui = appuiAPoser(suivi, cat, etape, caisse)
  // L'appui du pont a son étape, avant le rail qui s'y pose.
  const [appuiPose, setAppuiPose] = useState(Boolean(repris?.appui))
  const [sansAppui, setSansAppui] = useState<number[]>(repris?.sansAppui ?? [])
  const surAppui = Boolean(appui) && !appuiPose
  const pas = compterPas(suivi, cat, caisse, etape, appuiPose)
  const [absentes, setAbsentes] = useState<number[]>(repris?.absentes ?? [])
  // Dit une fois, tant qu'on n'a pas bougé : « on reprend à la pièce 7 ».
  const [annonceReprise, setAnnonceReprise] = useState(Boolean(repris?.etape || repris?.appui))
  const grand = useMemo(() => {
    const e = emprise(suivi, cat, cotes.largeur)
    return Math.max(e.largeur, e.profondeur) > 1000
  }, [suivi, cat, cotes.largeur])
  const [dePres, setDePres] = useState(grand)
  // Après chaque appui qui compte, les boutons du bas changent de rôle sous le doigt : pendant une seconde ils
  // n'obéissent pas, et le montrent, éteints. Seul « J'échange » répond tout de suite.
  const garde = useGardeVisible()
  // La pièce qu'on vient de dire introuvable est confirmée sur le moment, quelques secondes : ensuite on a besoin du plan.
  const [notee, setNotee] = useState(0)
  useEffect(() => {
    if (!notee) return
    const fin = window.setTimeout(() => setNotee(0), DUREE_NOTE)
    return () => window.clearTimeout(fin)
  }, [notee])
  /**
   * Instant du dernier « On l'a monté ! » : la page défile alors pour montrer la sortie, et ce qui
   * arrive sous le doigt n'obéit pas au second appui d'un doigt qui tape deux fois.
   */
  const dernierMarquage = useRef(Number.NEGATIVE_INFINITY)
  // Pareil après la dernière pièce, posée ou introuvable : ces boutons arrivent sous le doigt qui la disait.
  const sortieTropTot = (instant: number) => garde.tropTot(instant) || instant - dernierMarquage.current < delaiDappui()
  const total = elements.length
  const fini = etape >= total
  // Rien de posé encore : d'abord le plateau (issue 63). Un guide repris ne le redemande pas.
  // Coupé par les parents (issue 1095) : le guide commence à la première pièce.
  const sansPlateau = useSansPlateau()
  const [rienDePose, setAPreparer] = useState(() => !repris?.etape && !repris?.appui)
  const aPreparer = rienDePose && !sansPlateau
  const plateau = useMemo(() => plateauDe(suivi, cat, caisse, habille?.tunnels), [suivi, cat, caisse, habille?.tunnels])
  // L'écran reste allumé pendant le montage : les mains sont sur les rails, pas sur le téléphone.
  useEcranAllume()
  const piece = elements[etape]
  // Le Y à prendre se montre dans le sens où il est sur le plan, tourné comme lui par la pièce.
  const sensDuPlan = useSens(suivi, cat, cotes.largeur, false)
  const tour = useMemo(() => tourDuY(suivi, cat, etape, sensDuPlan), [suivi, cat, etape, sensDuPlan])
  // Le bouton touché disparaît à l'ouverture du guide et à sa fin : le focus va au titre, qui dit où l'on est.
  const titre = useRef<HTMLHeadingElement>(null)
  const titreFin = useRef<HTMLHeadingElement>(null)
  // Le guide s'ouvre par le haut : sur un petit écran, le bouton touché était plus bas que son titre.
  // Entre accolades : les navigateurs récents rendent une promesse, que React prendrait pour un nettoyage.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  /** Un outil qui s'efface en obéissant rend le focus au titre. Au doigt, la page ne bouge pas ; au clavier, on voit où l'on est. */
  const auTitre = (auClavier: boolean) => {
    titre.current?.focus({ preventScroll: true })
    if (auClavier) titre.current?.scrollIntoView({ block: 'nearest' })
  }
  // Le plateau prêt, le guide s'ouvre par le haut, le focus sur son titre : le bouton touché a disparu.
  const venaitDuPlateau = useRef(aPreparer)
  useLayoutEffect(() => {
    if (aPreparer || !venaitDuPlateau.current) return
    venaitDuPlateau.current = false
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
  }, [aPreparer])
  // L'onglet du navigateur dit qu'on monte.
  useEffect(() => direSurCircuit('Montage'), [])

  const manque = useMemo(() => {
    const m: Record<string, number> = {}
    // Un appui qui manque, c'est toute sa pile de piliers.
    const appuis = sansAppui.flatMap((i) => {
      const a = appuiAPoser(suivi, cat, i, caisse)
      return a ? Array<string>(a.par === 'pilier' ? a.etages : 1).fill(a.par) : []
    })
    for (const id of [...appuis, ...absentes.map((i) => elements[i]?.piece)]) {
      if (id) m[id] = (m[id] ?? 0) + 1
    }
    return m
  }, [absentes, sansAppui, elements, suivi, cat, caisse])
  // Le compte des pièces, pas des étapes : une pile de piliers en compte plusieurs.
  const manquants = Object.values(manque).reduce((s, n) => s + n, 0)
  // « Jeu tranquille » : pas de « On l'a monté ! » pour noter ce qui est sorti. Le guide fini le fait, sans rien marquer.
  const tranquille = useJeuTranquille()
  const preparer = useEffectEvent(() => preparerRangement(circuit, elements, manque, absentes))
  // Revenu en arrière sans avoir rien rangé : le circuit n'est plus entier, son rangement attend le prochain bout du guide.
  const prepare = useRef(false)
  const reprendre = useEffectEvent(() => rangementDe(rangement, circuit)?.faits.length === 0 && noterRangement(null))
  useEffect(() => {
    if (fini && tranquille) preparer()
    else if (prepare.current) reprendre()
    prepare.current = fini && tranquille
  }, [fini, tranquille])
  /** Retient où l'on en est, appui du pont compris. */
  const noter = (rang: number, restantes: number[], rails: Element[], appui = false, sans = sansAppui) =>
    noterMontage(circuit, rang, restantes, rails, { appui: appui || undefined, sansAppui: sans })

  const avancer = (trouvee: boolean, instant: number) => {
    garde.partir(instant)
    setNotee(trouvee ? 0 : instant)
    setAnnonceReprise(false)
    setPropose(null)
    if (surAppui) {
      const sans = trouvee ? sansAppui : [...sansAppui, etape]
      setSansAppui(sans)
      setAppuiPose(true)
      noter(etape, absentes, elements, true, sans)
      return
    }
    const suivantes = trouvee ? absentes : [...absentes, etape]
    const suivante = etapeAPoser(elements, etape + 1)
    setAbsentes(suivantes)
    setEtape(suivante)
    setAppuiPose(false)
    noter(suivante, suivantes, elements)
  }
  /** « Je ne la trouve pas » : d'abord voir si d'autres rails de la caisse font la même chose. */
  const chercherEchange = (instant: number) => {
    // Un appui ne s'échange pas : on le note et on continue.
    if (surAppui) return avancer(false, instant)
    const introuvables = new Set([...ecartees(circuit, suivi), ...Object.keys(manque)])
    const trouve = echangeAuGuide(suivi, cat, etape, inventaire, introuvables, cotes.largeur)
    if (!trouve) return avancer(false, instant)
    garde.partir(instant)
    setPropose(trouve)
    setNotee(0)
    setAnnonceReprise(false)
  }
  const echanger = (instant: number) => {
    if (!propose || garde.depuis(instant) < delaiDappui()) return
    garde.partir(instant)
    // Avec le rail d'avant : l'enfant l'a repris, on revient à sa place.
    const rang = propose.rang
    const restantes = absentes.filter((i) => i < rang)
    setAvantEchange({ elements, rang, etape, absentes })
    setElements(propose.elements)
    setAbsentes(restantes)
    setEtape(rang)
    setPropose(null)
    noter(rang, restantes, propose.elements, appuiPose)
  }
  const annulerEchange = (auClavier: boolean) => {
    if (!avantEchange) return
    auTitre(auClavier)
    setElements(avantEchange.elements)
    setAbsentes(avantEchange.absentes)
    setEtape(avantEchange.etape)
    setAvantEchange(null)
    noter(avantEchange.etape, avantEchange.absentes, avantEchange.elements, appuiPose)
  }
  // Au bout du guide, la fête prend la place du bilan, plus haute que lui. La page défile d'autant : le gros bouton
  // reste sous le doigt, et rien d'autre n'y arrive. Puis juste ce qu'il faut pour montrer la sortie et la fête
  // (la fête d'abord si l'écran est petit), et s'il reste de la place, le titre « Et maintenant ? » juste dessous.
  const boutonMonte = useRef<HTMLButtonElement>(null)
  const hautDuBouton = useRef<number | null>(null)
  const bilan = useRef<HTMLDivElement>(null)
  const sortie = useRef<HTMLButtonElement>(null)
  // Venu de la collection : l'étoile gagnée se voit sur la planche, on y va tout droit.
  // Sauf le deuxième circuit, trouvé avec le reste : il ramène au premier.
  const second = paire !== null && !paire.revenu
  const voirEtoile = collection && !second && Boolean(vientDEtreMarque)
  const etatFete = fete ? `monte-${fete.annule}` : ''
  useLayoutEffect(() => {
    if (!etatFete) return
    const avant = hautDuBouton.current
    hautDuBouton.current = null
    if (avant !== null && boutonMonte.current) window.scrollBy(0, boutonMonte.current.getBoundingClientRect().top - avant)
    // Le titre d'abord : ce qui vient après lui l'emporte quand l'écran est trop court pour tout.
    montrerSuite()
    sortie.current?.scrollIntoView({ block: 'nearest' })
    bilan.current?.scrollIntoView({ block: 'nearest' })
  }, [etatFete])
  // Plus rien à poser, rien qui manque : le circuit prend vie, là où l'enfant l'a vu grandir.
  const { train, bouton: boutonTrain } = useTrain(fini && manquants === 0 && aUnTour(suivi, cat), true)
  // Le train part : on l'amène à l'écran avec le gros bouton, le train d'abord si tout ne tient pas.
  const tapis = useRef<HTMLDivElement>(null)
  const roule = Boolean(train)
  useEffect(() => {
    if (!roule) return
    montrerSuite()
    boutonMonte.current?.scrollIntoView({ block: 'nearest' })
    tapis.current?.scrollIntoView({ block: 'nearest' })
  }, [roule])
  // Au bilan, sans train : le cadre et son gros bouton tiennent souvent ensemble à l'écran, le plan défile d'autant.
  useEffect(() => {
    if (!fini || roule) return
    // « Jeu tranquille » : ni drapeau ni fête, la suite est déjà là.
    montrerSuite()
    boutonMonte.current?.scrollIntoView({ block: 'nearest' })
    bilan.current?.scrollIntoView({ block: 'nearest' })
  }, [fini, roule])
  const rappel =
    manquants > 0
      ? typo(`Il manquait ${manquants} ${manquants > 1 ? 'pièces' : 'pièce'} : ${Object.entries(manque).map(([id, q]) => `${(cat.get(id)?.nom ?? id).toLowerCase()} × ${q}`).join(', ')}.${absentes.length > 0 ? ' Les trous restent entourés sur le plan.' : ''}${caisseConnue ? ' Corrigez la caisse dans « Mes rails ».' : ''}`)
      : undefined

  // Ce qu'on n'a pas trouvé et remplacé en route ne manque pas au circuit, mais manque à la caisse : le bilan le dit.
  const sortesEchangees = remplacees(circuit, suivi)
  const echanges = Object.keys(sortesEchangees).length > 0 && `Remplacé par d’autres rails : ${direQuantites(sortesEchangees)}.`

  const reculer = (auClavier: boolean) => {
    // Au bout du guide, ou de retour à la première pièce, le bouton s'en va.
    if (fini || pas.numero <= 2) auTitre(auClavier)
    setNotee(0)
    setAnnonceReprise(false)
    setPropose(null)
    // Du rail, on revient à son appui ; de l'appui, au rail d'avant.
    if (appui && appuiPose) {
      const sans = sansAppui.filter((i) => i < etape)
      setSansAppui(sans)
      setAppuiPose(false)
      noter(etape, absentes, elements, false, sans)
      return
    }
    const avant = etapeAPoser(elements, etape - 1, true)
    const restantes = absentes.filter((i) => i < avant)
    const sans = sansAppui.filter((i) => i <= avant)
    const avecAppui = Boolean(appuiAPoser(suivi, cat, avant, caisse))
    setAbsentes(restantes)
    setSansAppui(sans)
    setEtape(avant)
    setAppuiPose(avecAppui)
    noter(avant, restantes, elements, avecAppui, sans)
  }
  const recommencer = (auClavier: boolean) => {
    auTitre(auClavier)
    setNotee(0)
    setAbsentes([])
    setSansAppui([])
    setAppuiPose(false)
    setEtape(etapeAPoser(circuit.elements, 0))
    setElements(circuit.elements)
    setPropose(null)
    setAvantEchange(null)
    setAnnonceReprise(false)
    oublierMontage()
  }

  // Une étape, une phrase : celle qu'on lit à l'écran, et celle que dit le haut-parleur (`seule`), un peu changée
  // quand elle suit une autre étape (`phrase`).
  const texte = fini ? '' : surAppui ? consigneAppui(suivi, cat, etape, caisse) : consigne(suivi, cat, etape)
  const seule = aPreparer
    ? lirePlateau(plateau)
    : fini
    ? fete
      ? fete.annule
        ? 'C’est annulé.'
        : lireFete(manque, collection)
      : lireBilan(manque, absentes.length > 0, habille?.tunnels, sansPlateau)
    : propose
      ? lireEchange(propose.posees, propose.retirees.length, propose.rang < etape)
      : surAppui
        ? lireAppui(texte)
        : `${lireConsigne(piece?.piece ?? '', texte)}${etape === 0 ? ' Regarde le rail entouré de blanc.' : ''}`
  const rail = !aPreparer && !fini && !propose && !surAppui
  const encore = rail && !appui && etape > 0 && elements[etape - 1]?.piece === piece?.piece && consigne(suivi, cat, etape - 1) === texte
  // Qui ne lit pas entend à qui c'est le tour : à la première pièce dite, puis quand les rôles tournent.
  const equipe = useEquipe()
  const rolesA = (numero: number) => (equipe.actif && !aPreparer && !fini && !propose ? lireRoles(quiFaitQuoi(equipe.prenoms, numero)) : '')
  const roles = rolesA(pas.numero)
  const [trajet, setTrajet] = useState({ numero: pas.numero, avant: 0 })
  if (trajet.numero !== pas.numero) setTrajet({ numero: pas.numero, avant: trajet.numero })
  const tournent = trajet.avant === 0 || rolesA(trajet.avant) !== roles
  const phrase = [
    tournent && roles,
    notee > 0 && !fini && 'C’est noté, on continue.',
    rail && pas.numero === pas.total && pas.total > 1 && 'La dernière !',
    encore ? lireEncore(piece?.piece ?? '', texte) : seule,
  ]
    .filter(Boolean)
    .join(' ')
  // La clé vient de `seule` : la note qui s'efface au bout de quatre secondes ne fait rien redire.
  // Dite toute seule (haut-parleur allumé, consigne touchée), elle redit aussi les rôles.
  const lecture = useLecture(`${aPreparer}|${etape}|${surAppui}|${Boolean(propose)}|${seule}`, phrase, roles ? `${roles} ${seule}` : seule)
  // À la fin, le focus va au titre du bilan : la suite, « On l'a monté ! », vient juste après. Si la voix dit déjà ce
  // bilan, il va droit à ce bouton : un lecteur d'écran lirait le titre par-dessus elle.
  const placerFocus = useEffectEvent(() => {
    const cible = fini ? (lecture.parle ? boutonMonte.current : titreFin.current) : null
    ;(cible ?? titre.current)?.focus({ preventScroll: true })
  })
  useEffect(() => placerFocus(), [fini])
  const sansDouble = useSansDoubleAppui()
  // La voix de l'appareil dit déjà l'étape : un lecteur d'écran ne l'annonce pas par-dessus.
  const annonce = lecture.parle ? 'off' : undefined

  const haut = (
    <div className="haut-montage">
      <button type="button" className="retour" onClick={fermer}>
        <Icone nom="retour" />
        Quitter le montage
      </button>
      {/* Toujours à la même place, du plateau au bilan : on sait où faire taire la voix. */}
      <HautParleur lecture={lecture} sansDouble={sansDouble} />
      {/* Le guide fini, les rails sont posés : c'est le moment de faire rouler (issue 86). */}
      {!fini && <Deroule etape={aPreparer ? 'sortir' : 'construire'} />}
    </div>
  )
  if (aPreparer)
    return (
      <section className="page fiche montage preparer">
        {haut}
        <PlateauPret
          pieces={plateau}
          cat={cat}
          titre={titre}
          apres={<ActiviteDApres />}
          pret={(instant) => {
            // Le second appui d'un doigt qui tape deux fois ne pose pas la première pièce.
            garde.partir(instant)
            setAPreparer(false)
          }}
        />
      </section>
    )

  return (
    <>
    {fini && <Deroule etape="rouler" fixe />}
    <section className="page fiche montage">
      {haut}
      <h1 ref={titre} tabIndex={-1}>
        {typo(`On monte : ${circuit.nom}`)}
      </h1>

      <div className="tapis" ref={tapis}>
        <Plan2D
          circuit={suivi}
          origine={circuit}
          cat={cat}
          largeur={cotes.largeur}
          titre={train ? `Le circuit ${circuit.nom}, terminé, avec son petit train` : `Montage du circuit ${circuit.nom}`}
          etape={fini ? total : etape}
          dePres={dePres && !fini}
          absentes={fini ? absentes : undefined}
          surAppui={surAppui}
          aReprendre={propose && propose.rang < etape ? propose.rang : undefined}
          sansAppuis={sansAppui.map((i) => i + 1)}
          tunnel={fini ? habille?.tunnels : undefined}
          decors={fini ? habille?.decors : undefined}
          train={train}
        />
        {/* Posée sur le plan : elle ne pousse aucun bouton. Le cadre annoncé est déjà là, vide. */}
        <div className="note-lieu" role="status" aria-live={annonce}>
          {notee > 0 && !fini && (
            <p className="note-absente">
              <Icone nom="introuvable" />
              {typo('C’est noté, on continue.')}
            </p>
          )}
          {/* Le plateau était juste : une pièce qui y reste dit une erreur (issue 63). Sur le plan, à comparer : le bas de l'écran ne grandit pas. */}
          {fini && manquants === 0 && !fete && !sansPlateau && <p className="note-reste">{typo(direPlateau(habille?.tunnels))}</p>}
        </div>
      </div>
      {/* Les petits liens au-dessus de la consigne : sous les gros boutons, ils allongeaient la page et la faisaient défiler sous le doigt. */}
      {!fini && (
        <div className="liens-montage">
          {grand && (
            <button type="button" className="bouton discret" onClick={() => setDePres((d) => !d)}>
              {dePres ? 'Voir tout le circuit' : 'Voir de près'}
            </button>
          )}
          {/* Sa place est gardée dès la première pièce : en apparaissant, il ne pousse rien. */}
          <button type="button" className="bouton discret" style={pas.numero > 1 ? undefined : { visibility: 'hidden' }} onClick={(e) => sansDouble(e, () => reculer(e.detail === 0), false)}>
            Revenir d’une pièce
          </button>
          {avantEchange?.rang === etape && !propose && (
            <button type="button" className="bouton discret" onClick={(e) => annulerEchange(e.detail === 0)}>
              Annuler l’échange
            </button>
          )}
        </div>
      )}
      {!fini && <QuiFaitQuoi numero={pas.numero} />}

      {fini ? (
        <div className="bilan" ref={bilan}>
          {/* La fête prend la place du bilan, bravo ou pièces manquantes : un seul cadre, un seul train, une seule voix. */}
          <Fete circuit={circuit} rappel={rappel} sansTrain={Boolean(train)} muet={lecture.parle} />
          {/* Pas une zone annoncée : son titre reçoit le focus, et se lirait deux fois. */}
          {!fete && (
            <div className={manquants > 0 ? 'avis alerte' : 'avis bravo termine'}>
              {manquants === 0 ? (
                <>
                  {/* Le bravo se voit sans lire, même quand le train roule au-dessus : la même image qu'à l'atelier. */}
                  {/* Un tunnel reste à poser : c'est lui qu'on montre, pour qui ne lit pas (issue 1059). */}
                  <span className={habille?.tunnels ? 'image-bravo image-tunnel' : 'image-bravo'} aria-hidden="true">
                    {habille?.tunnels ? <Picto id="tunnel" /> : <Icone nom="locomotive" />}
                  </span>
                  <h2 ref={titreFin} tabIndex={-1}>
                    Circuit terminé, toutes les pièces y sont
                  </h2>
                  <p>{typo(direAToi(habille?.tunnels))}</p>
                  {echanges && <p>{typo(`${echanges}${caisseConnue ? ' Corrigez la caisse dans « Mes rails ».' : ''}`)}</p>}
                </>
              ) : (
                <>
                  {/* Sans lire non plus : le point d'interrogation de « Je ne la trouve pas ». */}
                  <span className="image-bravo image-manque" aria-hidden="true">
                    <Icone nom="introuvable" />
                  </span>
                  <h2 ref={titreFin} tabIndex={-1}>
                    {typo(`Circuit terminé, mais il manque ${manquants} ${manquants > 1 ? 'pièces' : 'pièce'}`)}
                  </h2>
                  <ul className="liste-pieces">
                    {Object.entries(manque).map(([id, q]) => (
                      <li key={id}>
                        <Picto id={id} />
                        <strong>{q}</strong> {cat.get(id)?.nom ?? id}
                      </li>
                    ))}
                  </ul>
                  <p>
                    {typo([echanges, absentes.length > 0 && 'Les trous sont entourés de pointillés sur le plan.', caisseConnue && 'Corrigez la caisse dans « Mes rails ».'].filter(Boolean).join(' '))}
                  </p>
                  {!tranquille && <p>{typo('Monté quand même ? Le drapeau est là pour le dire.')}</p>}
                </>
              )}
            </div>
          )}
        </div>
      ) : propose ? (
        <div className="etape" role="status" aria-live={annonce}>
          {/* Une image par rail à sortir : qui ne lit pas en compte deux pour deux. */}
          <div className="a-prendre remplacants">
            {propose.posees.map((e, i) => (
              <Picto key={i} id={e.piece} sens={e.sens} />
            ))}
          </div>
          <div>
            <p className="rang">{typo('Tu ne l’as pas ?')}</p>
            <p className="consigne">{typo(`À la place : ${direRails(propose.posees)}.`)}</p>
            {propose.retirees.length > 1 && <p className="rang">{typo(propose.rang < etape ? 'Reprends aussi le rail d’avant.' : 'Ça remplace aussi le rail suivant.')}</p>}
          </div>
        </div>
      ) : (
        // Voix allumée, toucher la consigne la redit ; au clavier, le haut-parleur éteint puis rallumé fait pareil.
        <div className="etape" role="status" aria-live={annonce} data-redit={lecture.parle || undefined} onClick={(e) => sansDouble(e, lecture.redire)}>
          <div className="a-prendre">
            {/* Une étape, une image : qui ne lit pas sait quoi prendre. */}
            {surAppui && appui ? <Picto id={appui.par} /> : <Picto id={piece?.piece ?? ''} sens={piece?.sens} tour={tour} />}
          </div>
          <div>
            <p className="rang">
              Pièce {pas.numero} sur {pas.total}
            </p>
            <p className="consigne">{typo(texte)}</p>
          </div>
        </div>
      )}
      {annonceReprise && !fini && (
        <div className="reprise" role="status">
          <p className="note">{typo(`On reprend où tu t’étais arrêté : pièce ${pas.numero}.`)}</p>
          <button type="button" className="bouton discret" {...remiseAZero.props} onClick={(e) => remiseAZero.appuyer(e, () => recommencer(e.detail === 0))}>
            {remiseAZero.arme ? typo('Oui, recommencer au début') : 'Recommencer au début'}
          </button>
        </div>
      )}

      <div className={fini ? 'actions fin' : 'actions'}>
        {fini ? (
          <>
            {/* Une fois touché, le bouton reste à sa place, enfoncé et sans effet : un second appui ne fait rien. */}
            <div className="monte-et-train">
              {!tranquille && <button
                type="button"
                ref={boutonMonte}
                className={vientDEtreMarque ? 'bouton monte' : 'bouton monte principal'}
                aria-disabled={vientDEtreMarque || garde.eteint || undefined}
                onClick={(e) => {
                  // Le dernier « Pièce posée » ne doit pas, d'un second appui, marquer le circuit.
                  if (vientDEtreMarque || garde.tropTot(e.timeStamp)) return
                  dernierMarquage.current = e.timeStamp
                  hautDuBouton.current = e.currentTarget.getBoundingClientRect().top
                  marquerMonte(circuit, { elements, manque, trous: absentes })
                }}
              >
                <Icone nom={vientDEtreMarque ? 'pose' : 'drapeau'} />
                {typo('On l’a monté !')}
              </button>}
              {boutonTrain}
            </div>
            {/* Loin du gros bouton et discret tant que rien n'est dit : un appui à côté ne quitte pas le guide. */}
            <button
              type="button"
              ref={sortie}
              className={vientDEtreMarque || tranquille ? 'bouton principal' : 'bouton discret'}
              aria-disabled={garde.eteint || undefined}
              onClick={(e) => {
                if (sortieTropTot(e.timeStamp)) return
                if (voirEtoile) ouvrir(null)
                else fermer()
              }}
            >
              <Icone nom={voirEtoile ? 'etoile' : 'retour'} />
              {voirEtoile ? 'Voir mon étoile' : 'Retour au circuit'}
            </button>
            {/* Juste sous la sortie, avant « Revenir d'une pièce » : son titre se voit sans défiler dès que l'écran le permet. */}
            {(vientDEtreMarque || tranquille) && <ApresMontage circuit={circuit} suivi={suivi} cat={cat} eteint={garde.eteint} annoncer choisir={(suite, instant) => !sortieTropTot(instant) && sortir(elements, suite)} />}
          </>
        ) : propose ? (
          <>
            <button type="button" className="bouton principal" onClick={(e) => echanger(e.timeStamp)}>
              <Icone nom="pose" />
              {typo('J’échange')}
            </button>
            <button type="button" className="bouton" aria-disabled={garde.eteint || undefined} onClick={(e) => !garde.tropTot(e.timeStamp) && avancer(false, e.timeStamp)}>
              <Icone nom="introuvable" />
              Passer ce rail
            </button>
          </>
        ) : (
          <>
            {/* Ici le délai ne repart pas : qui avance d'un bon pas n'est jamais bloqué. */}
            <button type="button" className="bouton principal" aria-disabled={garde.eteint || undefined} onClick={(e) => !garde.tropTot(e.timeStamp, false) && avancer(true, e.timeStamp)}>
              <Icone nom="pose" />
              Pièce posée
            </button>
            <button type="button" className="bouton" aria-disabled={garde.eteint || undefined} onClick={(e) => !garde.tropTot(e.timeStamp) && chercherEchange(e.timeStamp)}>
              <Icone nom="introuvable" />
              Je ne la trouve pas
            </button>
          </>
        )}
        {fini && etape > 0 && (
          <button
            type="button"
            className="bouton discret"
            aria-disabled={garde.eteint || undefined}
            onClick={(e) => {
              if (!sortieTropTot(e.timeStamp)) reculer(e.detail === 0)
            }}
          >
            Revenir d’une pièce
          </button>
        )}
        {/* La fin du guide est un point d'arrêt (issue 38). Avec « Et maintenant ? », il est déjà parmi les suites. */}
        {fini && !vientDEtreMarque && !tranquille && (
          <button type="button" className="bouton discret entree-depot" aria-disabled={garde.eteint || undefined} onClick={(e) => !sortieTropTot(e.timeStamp) && sortir(elements, 'depot')}>
            <Icone nom="arret" />
            On arrête
          </button>
        )}
      </div>
      {/* Une fois l'équipe choisie, la page revient en haut : on voit qui commence. */}
      {!fini && <ADeux commencer={() => {
        window.scrollTo(0, 0)
        titre.current?.focus({ preventScroll: true })
      }} />}
      {!fini && <CoinParents circuit={suivi} cat={cat} largeur={cotes.largeur} />}
      {/* Sans le plateau, le choix de l’activité d’après, qui s’y trouvait, se fait ici, tout en bas. */}
      {!fini && sansPlateau && <ActiviteDApres />}
    </section>
    </>
  )
}
