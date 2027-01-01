import { aSortir, tunnelsPoses } from '../domaine/validation'
import { ReperProfil } from './Profils'
import { Coeur } from './Coeur'
import { useRetour } from '../etat/retour'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { nomVisible } from '../domaine/caisses'
import { longueurDeVoie, type Catalogue, type Circuit } from '../domaine/circuit'
import { direMetres, ranger, type Tri } from '../domaine/notes'
import { pasEmployees, totalUtile } from '../domaine/couverture'
import { estCeluiDeLaBoite } from '../domaine/boite'
import { borner, type Voulu } from '../domaine/demande'
import { estEcarte } from '../domaine/ecartes'
import { aEcarter, formesMontees, parForme, trouver } from '../domaine/montes'
import { catalogue, COFFRET_ESSAI, indexer, totalVoie, type Inventaire } from '../domaine/pieces'
import { avecPromis, diagnostiquer, expliquer, laisseDeCote, proposer, signature, type Cause, type OptionsSolveur, type Proposition } from '../domaine/solveur'
import type { Piece } from '../domaine/piece'
import type { Favori } from '../domaine/sauvegarde'
import { estA } from '../domaine/profils'
import { duBonCote, useMagasin } from '../etat/magasin'
import { useSansRelief } from '../etat/pause'
import { garderTri, useTri } from '../etat/triIdees'
import type { Demande, Reponse } from '../solveur.worker'
import { AjoutCaisse } from './AjoutCaisse'
import { sansRepetition, useFocusRecu } from './appui'
import { Assistant, DemandePerdue } from './Assistant'
import { AvecDeuxDePlus } from './AvecDeuxDePlus'
import { useCaisseDesAppuis } from './caisse'
import { useTunnelsALaMain } from './Decorer'
import { BoutonInventer } from './BoutonInventer'
import { BoutonDefis } from './Defis'
import { Icone } from './Icone'
import { garagePossible } from '../domaine/garage'
import { allerAuBilan, Bilan, Contient, DemandeAjustee, direAvecLeRail, JeVeux, RienAvecDemande, RienDeCetteTaille, type Explication, revoirLesMontes } from './JeVeux'
import { MaPiece } from './MaPiece'
import { Notes, TriIdees } from './NotesCircuit'
import { BOITE_PLEINE, MarqueMonte } from './Monte'
import { PlanAnime } from './PlanAnime'
import { Plan2D } from './Plan2D'
import { DansLaPiece, PlanPiece, resumePiece, taille, usePose } from './PlanPiece'
import { Surprise } from './Surprise'
import { typo } from './typo'

export const DIFFICULTES = { 1: 'Facile', 2: 'Moyen', 3: 'Pour les grands' } as const

export function cm(mm: number): string {
  return `${Math.round(mm / 10)}\u00a0cm`
}

const CAUSES: Record<Exclude<Cause, 'demande' | 'nombre' | 'ecartes'>, string> = {
  caisse: 'Je n’ai pas trouvé de circuit avec ces rails. Avec 8 grandes courbes, ou 16 petites, il y en a toujours un.',
  taille: typo('Aucun circuit ne tient dans cette pièce, même vide : elle est trop petite. Agrandissez-la, ou effacez-la pour ne plus limiter les circuits.'),
  montes: 'Vous avez déjà monté tous les circuits que j’ai trouvés. Bravo !',
  meubles: 'Aucun circuit ne passe entre les meubles. Il faut en retirer ou en déplacer un.',
}

/** Ce sont les écartés qui vident l'écran : on dit lesquels, sans accuser toute la caisse quand une demande ou la pièce limite déjà le choix. */
const direEcartes = (exige: boolean, piece: boolean) =>
  typo(
    `${exige ? 'Les seuls circuits qui répondent à « Je veux… » sont écartés.' : piece ? 'Les seuls circuits qui tiennent dans cette pièce sont écartés.' : 'Tous les circuits possibles sont écartés.'} Pour en revoir, choisissez-en un dans la liste, en bas de « Mes circuits ».`,
  )

/** La carte d'une idée. Dans une pièce dessinée, elle donne la place que prend le circuit une fois posé. */
interface CarteIdee {
  p: Proposition
  /** Le circuit gardé de même forme, s'il y en a un : il dit si l'idée est gardée, et si elle a été montée. */
  garde: Favori | undefined
  cat: Catalogue
  piece: Piece | null
  largeur: number
  /** Nombre de rails de la caisse. */
  rails: number
  /** Vrai quand « Garder » vient d'être refusé sur cette carte : la boîte est pleine. */
  plein: boolean
  /** La première carte du lot : son plan est plus grand, son petit train roule, et un bouton dit où mène l'appui. */
  vedette: boolean
  /** « Je veux… », bornée à la caisse. */
  demande: Voulu
  /** « Avec une voie de garage » : la carte le dit. */
  garage: boolean
  /** Idées rangées : chaque carte dit alors sa longueur et ses notes. Sinon la première seule porte ses notes, pour des cartes courtes. */
  tri: Tri
  /** Vrai s'il faut ignorer cet appui sur le plan : le focus vient d'y arriver, et la touche servait à autre chose. */
  ignore: (e: MouseEvent) => boolean
}

/** Le train des cartes suivantes : sur la voie, à l'arrêt. */
// Sur une petite carte, à la taille de la vedette, la locomotive ne faisait que 12 × 7 px.
const POSE = { roule: false, gabarit: 0.075 }

function Idee({ p: idee, garde, cat, piece, largeur, rails, plein, vedette, demande, garage, tri, ignore }: CarteIdee) {
  const { basculerFavori, ouvrir, oublies, favoris, montage, rangement, profil, profils } = useMagasin()
  // Gardé puis retourné, le circuit s'ouvre retourné : sa carte le dessine donc ainsi.
  const p = useMemo(() => ({ ...idee, circuit: duBonCote({ favoris, montage, rangement }, idee.circuit) }), [idee, favoris, montage, rangement])
  const inventaire = useCaisseDesAppuis(cat)
  const coupe = useSansRelief()
  const { place } = usePose(p.circuit, cat, piece, largeur)
  // Gardé par un autre profil seulement : le cœur reste vide, un appui l'ajoute à celui qui joue.
  const aime = Boolean(garde && estA(garde, profil, profils))
  // Le circuit gardé de même forme peut porter un autre nom : inventé dans l'atelier, reçu par lien, gardé d'un
  // autre lot. C'est lui que « Ne plus garder » retire, et lui que « Garder » reprend : le bouton dit son nom.
  const sien = garde ?? trouver(oublies.map((o) => o.favori), p.circuit)
  const nom = sien?.circuit.nom ?? p.etiquette
  const monte = garde?.monte
  // Ce que la carte montre et annonce est ce que la fiche sortira de la caisse : un tunnel dès qu'une droite peut
  // le porter, davantage s'ils sont demandés ou déjà posés à la main.
  const voulus = Math.max(1, demande['tunnel'] ?? 0)
  const aLaMain = useTunnelsALaMain(p.circuit, p.circuit, cat, largeur)
  const abris = tunnelsPoses(p.circuit, cat, inventaire, voulus, aLaMain)
  const appuis = direAvecLeRail(aSortir(p.circuit, cat, inventaire, voulus, aLaMain), inventaire)
  return (
    <li className={vedette ? 'idee vedette' : 'idee'} data-carte={p.circuit.id} data-signature={p.circuit.id} data-famille={p.famille}>
      {vedette ? (
        <PlanAnime circuit={p.circuit} cat={cat} largeur={largeur} titre={`Plan du circuit ${p.etiquette}`} vignette tunnel={abris}>
          {(plan, bouton) => (
            <>
              {/* Le plan est la plus grosse cible de l'écran : un enfant le touche d'abord, il mène donc au train qui roule. */}
              <button type="button" className="apercu" onKeyDown={sansRepetition} onClick={(e) => !ignore(e) && ouvrir(p.circuit, 'ensemble')} aria-label={`Ouvrir le circuit ${p.etiquette}`}>
                {plan}
              </button>
              <div className="rangee-train">
                <button type="button" className="bouton principal voir-rouler" onClick={() => ouvrir(p.circuit, 'ensemble')} aria-label={coupe ? `Voir le circuit ${p.etiquette}` : `Voir le train rouler sur le circuit ${p.etiquette}`}>
                  <Icone nom={coupe ? 'plan' : 'rouler'} />
                  {coupe ? 'Voir ce circuit' : 'Voir le train rouler'}
                </button>
                {bouton}
              </div>
            </>
          )}
        </PlanAnime>
      ) : (
        // Son train est posé sur la voie, sans rouler : un seul bouge à l'écran. L'appui mène au relief, comme sur la première (issue 361).
        <button type="button" className="apercu" onKeyDown={sansRepetition} onClick={(e) => !ignore(e) && ouvrir(p.circuit, 'ensemble')} aria-label={`Ouvrir le circuit ${p.etiquette}`} aria-description={coupe ? undefined : 'Le montre en relief.'}>
          <Plan2D circuit={p.circuit} cat={cat} largeur={largeur} titre={`Plan du circuit ${p.etiquette}`} vignette tunnel={abris} train={POSE} />
        </button>
      )}
      <div className="resume">
        <h2>{typo(p.etiquette)}</h2>
        <p className="mesures-idee">
          {typo(`${p.rails} rails sur ${rails}${appuis ? ` et ${appuis}` : ''}${tri === 'ordre' ? '' : `, ${direMetres(longueurDeVoie(p.circuit, cat))} de voie`}`)},{' '}
          {place ? `${taille(place.largeur, place.profondeur)} une fois posé` : taille(p.emprise.largeur, p.emprise.profondeur)}
        </p>
        <div className="niveau-et-notes">
          <p className={`niveau n${p.difficulte}`}>{DIFFICULTES[p.difficulte]}</p>
          {(vedette || tri !== 'ordre') && <Notes court circuit={p.circuit} cat={cat} />}
        </div>
        {estCeluiDeLaBoite(p.circuit) && <p className="de-la-boite">Le huit dessiné sur la boîte</p>}
        <Contient circuit={p.circuit} cat={cat} demande={demande} garage={garage} />
        {monte ? <MarqueMonte monte={monte} court /> : p.dejaVue ? <span className="marque">Déjà vu</span> : null}
        {aime && garde && garde.circuit.nom !== p.etiquette && <p className="deja-garde">{typo(`Déjà gardé : ${garde.circuit.nom}`)}</p>}
        {piece && <DansLaPiece compact circuit={p.circuit} cat={cat} piece={piece} largeur={largeur} />}
      </div>
      <Coeur nom={nom} garde={aime} basculer={() => basculerFavori(p.circuit)} />
      <AvisPlein dit={plein} />
    </li>
  )
}

/**
 * Le calcul tourne à part, dans un ouvrier gardé d'un appui au suivant : relancé
 * à chaque fois, il repartait à froid et mettait deux à trois fois plus de temps.
 */
let ouvrier: Worker | null = null
let numero = 0
/** Numéro de la demande dont on attend encore la réponse, ou 0. */
let enAttente = 0

function demander(demande: Omit<Demande, 'numero'>, finir: (p: Proposition[]) => void, secours: () => Proposition[]) {
  const mien = ++numero
  try {
    // Une demande encore en calcul n'intéresse plus personne : on l'arrête plutôt que d'attendre son tour.
    if (enAttente !== 0) {
      ouvrier?.terminate()
      ouvrier = null
    }
    ouvrier ??= new Worker(new URL('../solveur.worker.ts', import.meta.url), { type: 'module' })
    enAttente = mien
    ouvrier.onmessage = (e: MessageEvent<Reponse>) => {
      if (e.data.numero !== numero) return
      enAttente = 0
      finir(e.data.resultat as Proposition[])
    }
    ouvrier.onerror = () => {
      ouvrier?.terminate()
      ouvrier = null
      enAttente = 0
      if (mien === numero) finir(secours())
    }
    ouvrier.postMessage({ ...demande, numero: mien } satisfies Demande)
  } catch {
    enAttente = 0
    finir(secours())
  }
}

/** L'écran se ferme : un calcul encore en cours ne doit pas répondre plus tard, la caisse a pu changer. */
function abandonner() {
  if (enAttente === 0) return
  ouvrier?.terminate()
  ouvrier = null
  enAttente = 0
  numero++
}

/** L'avis de boîte pleine d'une carte : toujours là pour être annoncé, et amené à l'écran quand il parle. */
function AvisPlein({ dit }: { dit: boolean }) {
  const avis = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (dit) avis.current?.scrollIntoView({ block: 'nearest' })
  }, [dit])
  return (
    <p ref={avis} className="plein" role="status">
      {dit ? BOITE_PLEINE : ''}
    </p>
  )
}

/** Les pièces de la caisse qu'aucune de ces idées n'emploie, et pourquoi. */
function Laissees({ circuits, cat, inventaire }: { circuits: Circuit[]; cat: Catalogue; inventaire: Inventaire }) {
  const laissees = pasEmployees(circuits, cat, inventaire)
  if (laissees.length === 0) return null
  return (
    <div className="note laissees">
      <h2>Pas dans ces idées</h2>
      <ul>
        {laissees.map(({ id, raison }) => (
          <li key={id} data-laissee={id}>
            <strong>{cat.get(id)?.nom ?? id}</strong> : {typo(raison)}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Idees() {
  const { inventaire, nomCaisse, cotes, piece, pieceAvant, propositions, graine, definirPropositions, definirPiece, remettrePiece, aller, favoris, ecartes, montesRetires, marquage } = useMagasin()
  const voulu = useMagasin((s) => s.voulu)
  const neufs = useMagasin((s) => s.neufs)
  const grand = useMagasin((s) => s.grand)
  const garage = useMagasin((s) => s.garage)
  const tailleDemandee = useMagasin((s) => s.taille)
  const pieceVenue = useMagasin((s) => s.pieceVenue)
  // « Ma pièce » est dans le magasin : on la retrouve après un rechargement (issue 177).
  const edition = useMagasin((s) => s.pieceOuverte)
  const montrerPiece = useMagasin((s) => s.montrerPiece)
  const titre = useRef<HTMLHeadingElement>(null)
  const liste = useRef<HTMLUListElement>(null)
  const fermer = () => montrerPiece(false)
  // On retrouve les idées par le haut, titre à l'écran, et le clavier y reprend ; fermée par le wagon « Idées », il reste sur lui.
  const editait = useRef(edition)
  useEffect(() => {
    if (editait.current && !edition) {
      window.scrollTo(0, 0)
      if (document.activeElement === document.body) titre.current?.focus({ preventScroll: true })
    }
    editait.current = edition
  }, [edition])
  useRetour(edition, fermer)
  /** Ouvre « Ma pièce ». La recherche en cours vaut pour la pièce d'avant : on l'arrête, elle repartira au retour. */
  const editer = () => {
    abandonner()
    montrerPiece(true)
  }
  /** L'exemple montré avant l'ajout : il ouvre le lot suivant, promesse tenue. */
  const promis = useRef<Proposition | null>(null)
  const noterAjout = (pieces: string, exemple: Proposition) => {
    promis.current = exemple
    useMagasin.getState().direAjout(pieces)
    window.scrollTo(0, 0)
    titre.current?.focus({ preventScroll: true })
  }
  // Pourquoi rien ne tient, et pour quelle recherche on l'a demandé.
  const [cause, setCause] = useState<({ inventaire: Inventaire; graine: number; piece: Piece | null; demande: Voulu; taille: number | null } & Explication) | null>(null)
  const plusieurs = useMagasin((s) => s.autresCaisses.length > 0)
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const demande = useMemo(() => borner(voulu, inventaire, cat), [voulu, inventaire, cat])
  const exige = Object.keys(demande).length > 0
  // Une idée déjà gardée ou déjà montée se reconnaît à sa forme, même sortie d'un nouveau tirage ou venue d'un lien.
  const gardes = useMemo(() => parForme(favoris), [favoris])
  // Ce qui est déjà monté passe après ce qui reste à découvrir : rangé à l'arrivée du lot. « Ne plus garder » un circuit
  // monté ne déplace pas sa carte, un second appui tomberait sur une autre (issue 415).
  const [range, setRange] = useState<{ lot: typeof propositions; montes: Set<string> }>({ lot: null, montes: new Set() })
  if (range.lot !== propositions) {
    setRange({ lot: propositions, montes: new Set((propositions ?? []).filter((p) => gardes.get(signature(p.circuit))?.monte).map((p) => p.circuit.id)) })
  }
  const tri = useTri((s) => s.tri)
  const idees = useMemo(() => {
    const avecGarde = (propositions ?? []).filter((p) => !estEcarte(ecartes, p.circuit)).map((p) => ({ p, garde: gardes.get(signature(p.circuit)) }))
    const montres = neufs && totalVoie(inventaire, cat) > 0 ? avecGarde.filter((i) => !i.garde?.monte) : avecGarde
    const parDefaut = [...montres.filter((i) => !range.montes.has(i.p.circuit.id)), ...montres.filter((i) => range.montes.has(i.p.circuit.id))]
    return ranger(parDefaut, tri, (i) => i.p.circuit, cat)
  }, [propositions, gardes, ecartes, neufs, inventaire, cat, range, tri])
  // Caisse sans rails : plutôt qu'un écran vide, des circuits pour un coffret courant, et on le dit.
  const essai = totalVoie(inventaire, cat) === 0
  // Sans caisse, « Je veux… » n'est pas là : sa case ne doit pas agir en cachette.
  const jamaisMontes = neufs && !essai
  const leplusGrand = grand && !essai
  const avecGarage = garage && !essai && garagePossible(inventaire)
  const tailleVoulue = essai ? null : tailleDemandee
  // Une demande, de pièces ou de taille : c'est elle, peut-être, qui vide l'écran.
  const filtre = exige || avecGarage || tailleVoulue !== null
  // Ce que le moteur ne doit pas proposer du tout : les écartés et, à la demande, tout ce qui a déjà été monté.
  const bannis = useMemo(() => ({ ecartes: ecartes.map(signature), montes: jamaisMontes ? formesMontees(favoris, montesRetires) : [] }), [ecartes, jamaisMontes, favoris, montesRetires])
  const desBannis = bannis.ecartes.length + bannis.montes.length > 0
  const caisse = essai ? COFFRET_ESSAI.contenu : inventaire
  // Les rails qui peuvent servir : un Y sans son partenaire n'en est pas.
  const rails = totalUtile(caisse, cat)
  // Tout le lot a déjà été montré : le bouton ne promet plus « d'autres » idées.
  const toutVu = propositions !== null && propositions.length > 0 && propositions.every((p) => p.dejaVue)
  // La moitié du lot revient : la caisse s'épuise. Un seul circuit revenu parmi des nouveaux ne se commente pas.
  const presqueVu = propositions !== null && propositions.length > 0 && propositions.filter((p) => p.dejaVue).length * 2 >= propositions.length
  // La caisse d'essai n'est pas la leur, et une demande a ses propres réponses : on ne suggère rien là.
  const renfort = presqueVu && !essai && !filtre && !leplusGrand && <AvecDeuxDePlus inventaire={inventaire} cotes={cotes} piece={piece} apresAjout={noterAjout} />

  const recherche = useCallback(
    (nouvelleGraine: number): OptionsSolveur => ({
      graine: nouvelleGraine,
      essais: 2500,
      nombre: 6,
      largeur: cotes.largeur,
      // Le solveur reçoit les deux : la pièce où les circuits doivent tenir, et les formes à écarter.
      piece: piece ?? undefined,
      voulu: exige ? demande : undefined,
      grand: leplusGrand,
      garage: avecGarage,
      taille: tailleVoulue ?? undefined,
      // Lu au moment de chercher : ce qui a déjà été montré ne revient pas, et
      // les circuits déjà montés sont ceux qui attendent le plus longtemps.
      // Le coffret d'essai a sa propre mémoire, le temps de la visite : elle ne déteint pas sur la vraie caisse.
      dejaVus: essai ? useMagasin.getState().memoireEssai.dejaVus : aEcarter(useMagasin.getState().dejaVus, useMagasin.getState().favoris, useMagasin.getState().montesRetires),
      recentes: essai ? useMagasin.getState().memoireEssai.recentes : useMagasin.getState().recentes,
      ...bannis,
    }),
    [essai, cotes, piece, demande, exige, leplusGrand, avecGarage, tailleVoulue, bannis],
  )

  const chercher = useCallback(
    (nouvelleGraine: number) => {
      const options = recherche(nouvelleGraine)
      demander(
        { inventaire: caisse, cotes, options },
        (p) => {
          definirPropositions(avecPromis(p, promis.current), nouvelleGraine, essai)
          promis.current = null
        },
        () => proposer(caisse, cat, options),
      )
    },
    [caisse, essai, cotes, cat, recherche, definirPropositions],
  )

  // Tant qu'on dessine la pièce, on ne relance pas la recherche à chaque geste.
  useEffect(() => {
    if (propositions === null && totalVoie(caisse, cat) > 0 && !edition) chercher(graine)
  }, [propositions, caisse, cat, graine, chercher, edition])

  useEffect(() => abandonner, [])

  // Un lot est revenu sans passer par la recherche (la pièce effacée vient d'être remise, avec son lot) :
  // la recherche encore en cours valait pour l'autre pièce, sa réponse ne doit pas le remplacer.
  useEffect(() => {
    if (propositions !== null) abandonner()
  }, [propositions])

  // « D'autres idées » : le lot arrive bien au-dessus du bouton. Le focus va à la première carte, d'où la liste se lit
  // (issue 901) ; sauf si la personne est partie ailleurs pendant la recherche.
  // `la` : où était le focus juste après l'appui. Sur le bouton d'ordinaire ; nulle part dans Safari, qui ne le donne
  // pas au bouton touché. Ailleurs qu'à cet endroit quand le lot arrive, c'est que la personne est partie.
  // Un second Entrée, ou la touche restée enfoncée, n'ouvre pas la carte où le focus vient d'arriver.
  const { arriver, ignore } = useFocusRecu()
  const autresDemandees = useRef<{ la: Element | null; auClavier: boolean } | null>(null)
  useEffect(() => {
    const venu = autresDemandees.current
    if (propositions === null || !venu) return
    autresDemandees.current = null
    if (document.activeElement !== venu.la) return
    const carte = liste.current?.querySelector<HTMLElement>('.apercu')
    ;(carte ?? titre.current)?.focus({ preventScroll: true })
    arriver()
    // Au doigt, la page reste où elle est ; au clavier, on voit où l'on est.
    if (venu.auClavier) carte?.scrollIntoView({ block: 'nearest' })
  }, [propositions, arriver])

  // « Chercher environ 49 rails », « Voir les idées » : pendant la recherche la page est trop courte pour amener le bilan en
  // haut de l'écran. Les circuits arrivés, on l'y remet, sauf si la personne est partie ailleurs (issue 998).
  useEffect(() => {
    const bilan = document.getElementById('bilan')
    if (propositions?.length && bilan && document.activeElement === bilan && bilan.getBoundingClientRect().top > 0) allerAuBilan()
  }, [propositions])

  // Rien ne tient dans la pièce : on cherche quoi changer (la pièce, un meuble, ou la caisse).
  const sansIdee = propositions !== null && propositions.length === 0 && !edition
  useEffect(() => {
    // Sans pièce dessinée, ni demande, ni circuit écarté, seule la caisse peut être en cause : rien à chercher.
    // Avec une voie de garage, on ne cherche pas quoi changer : on propose de s'en passer.
    if (!sansIdee || avecGarage || (!piece && !filtre && !desBannis)) return
    const options: OptionsSolveur = { graine, essais: filtre ? 2500 : 800, nombre: 1, largeur: cotes.largeur, piece: piece ?? undefined, voulu: exige ? demande : undefined, taille: tailleVoulue ?? undefined, grand: leplusGrand, ...bannis }
    const finir = (e: Cause | Explication) => setCause({ inventaire, graine, piece, demande, taille: tailleVoulue, ...(typeof e === 'string' ? { cause: e, proche: {} } : e) })
    const secours = () => finir(filtre ? expliquer(caisse, cat, options) : diagnostiquer(caisse, cat, options))
    let w: Worker | null = null
    try {
      w = new Worker(new URL('../solveur.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (e: MessageEvent<Reponse>) => finir(e.data.resultat as Cause | Explication)
      w.onerror = secours
      w.postMessage({ numero: 0, inventaire: caisse, cotes, options, diagnostic: true } satisfies Demande)
    } catch {
      secours()
    }
    return () => w?.terminate()
  }, [sansIdee, inventaire, piece, graine, cotes, caisse, cat, demande, exige, filtre, tailleVoulue, leplusGrand, bannis, desBannis, avecGarage])

  if (edition) return <MaPiece key={pieceVenue} fermer={fermer} />

  // Rien ne tient : tant qu'on ne sait pas pourquoi, on cherche encore, sans phrase provisoire.
  const trouvee = cause?.inventaire === inventaire && cause.graine === graine && cause.piece === piece && cause.demande === demande && cause.taille === tailleVoulue ? cause : null
  const pourquoi: Cause | null = !sansIdee ? null : !piece && !filtre && !desBannis ? 'caisse' : (trouvee?.cause ?? null)
  const cherche = propositions === null || (sansIdee && !avecGarage && pourquoi === null)

  // Demandé le plus grand, et même le premier laisse plus du quart de la caisse : on le dit, et ce qui limite.
  const bride = leplusGrand && !cherche && idees.length > 0 && laisseDeCote(idees.map((i) => i.p.rails), rails)
  const lotMontre = !cherche && !pourquoi && idees.length > 0
  // Les outils du parent. Sous le premier circuit quand un lot est montré : rien ne doit séparer l'enfant du train qui roule.
  const outils = (essai || !piece) && (
    <div className="actions entree-atelier">
      {essai && (
        <button type="button" className="bouton" onClick={() => aller('rails')}>
          <Icone nom="caisse" />
          Remplir ma caisse
        </button>
      )}
      {essai && <BoutonInventer />}
      {essai && <BoutonDefis />}
      {!piece && (
        <button type="button" className="bouton" onClick={editer} title="Pour ne recevoir que des circuits qui y tiennent, meubles compris.">
          <Icone nom="plan" />
          Dessiner ma pièce
        </button>
      )}
      {!piece && pieceAvant && (
        <button type="button" className="bouton" onClick={remettrePiece}>
          Remettre la pièce effacée
        </button>
      )}
    </div>
  )

  return (
    <section className="page ecran-idees">
      <ReperProfil />
      <h1 ref={titre} tabIndex={-1}>
        Idées de circuits
      </h1>
      {/* Avant la présentation : en très gros caractères, plus bas, les avis passeraient sous le menu. */}
      <AjoutCaisse apresAnnulation={() => titre.current?.focus({ preventScroll: true })} />
      <DemandeAjustee demande={demande} />
      {!essai && !cherche && <DemandePerdue apres={() => titre.current?.focus({ preventScroll: true })} />}
      <p className="chapo">
        {typo(
          essai
            ? `Des idées pour un coffret ${COFFRET_ESSAI.nom.replace(/ \(.*/, '')}, en attendant ${Object.keys(inventaire).length === 0 ? 'votre caisse' : 'les rails de votre caisse'}.`
            : `Des circuits fermés, faits avec une partie des ${rails} rails de ${plusieurs ? `« ${nomVisible(nomCaisse)} »` : 'votre caisse'}.`,
        )}
      </p>
      {/* Pas pendant la recherche : ils passeraient sous le premier circuit une demi-seconde plus tard, et tout sauterait sous le doigt. */}
      {!lotMontre && !cherche && outils}

      {piece && (
        <div className="bloc-piece">
          <div className="vignette">
            <PlanPiece piece={piece} titre="Plan de ma pièce" />
          </div>
          <p>
            <strong>Ma pièce</strong>
            <br />
            {resumePiece(piece)}
          </p>
          {/* Quand rien ne tient, « Modifier ma pièce » est l'action du message : pas deux fois le même bouton. */}
          {!(pourquoi && pourquoi !== 'caisse' && pourquoi !== 'demande' && pourquoi !== 'nombre' && pourquoi !== 'ecartes' && pourquoi !== 'montes') && (
            <button type="button" className="bouton" onClick={editer}>
              <Icone nom="plan" />
              Modifier ma pièce
            </button>
          )}
        </div>
      )}

      {/* Caisse vide : aucune pièce à demander. */}
      {!essai && (
        <JeVeux inventaire={inventaire} cat={cat} demande={demande}>
          {/* En vue dès l'ouverture, et à la même place avant et après l'arrivée des idées. */}
          <BoutonInventer court />
          <BoutonDefis court />
        </JeVeux>
      )}

      <Bilan trouvees={cherche ? null : idees.length} demande={demande} taille={tailleVoulue} />

      {cherche ? (
        <div className="avis attente" role="status">
          <span className="va-et-vient" aria-hidden="true">
            <Icone nom="locomotive" />
          </span>
          <p>On essaie des centaines de circuits…</p>
        </div>
      ) : sansIdee && avecGarage ? (
        <div className="rien">
          <p className="avis" role="status">
            {typo(`Avec vos rails, je n’ai pas trouvé de circuit avec une voie de garage${exige || tailleVoulue !== null ? ' et tout ce que vous demandez' : ''}${piece ? ', qui tienne dans cette pièce' : ''}.`)}
          </p>
          <div className="actions">
            <button
              type="button"
              className="bouton principal"
              onClick={() => {
                useMagasin.getState().definirGarage(false)
                allerAuBilan()
              }}
            >
              Chercher sans voie de garage
            </button>
          </div>
        </div>
      ) : pourquoi === 'demande' ? (
        <RienAvecDemande demande={demande} proche={trouvee?.proche ?? {}} grand={trouvee?.grand} dansLaPiece={Boolean(piece)} />
      ) : pourquoi === 'nombre' && tailleVoulue !== null ? (
        <RienDeCetteTaille taille={tailleVoulue} utiles={rails} encore={() => definirPropositions(null, graine + 1)} proche={trouvee?.rails} exige={exige} dansLaPiece={Boolean(piece)} />
      ) : pourquoi ? (
        <div className="rien">
          <p className="avis" role="status">
            {pourquoi === 'ecartes' ? direEcartes(filtre, piece !== null) : CAUSES[pourquoi as keyof typeof CAUSES]}
          </p>
          {(piece || pourquoi === 'ecartes' || pourquoi === 'montes') && (
            <div className="actions">
              {pourquoi === 'montes' ? (
                <button type="button" className="bouton principal" onClick={revoirLesMontes}>
                  Revoir les circuits déjà montés
                </button>
              ) : pourquoi === 'ecartes' ? (
                <button type="button" className="bouton principal" onClick={() => aller('favoris')}>
                  Voir les circuits écartés
                </button>
              ) : pourquoi === 'caisse' ? (
                <button type="button" className="bouton principal" onClick={() => aller('rails')}>
                  <Icone nom="caisse" />
                  Voir mes rails
                </button>
              ) : (
                <>
                  <button type="button" className="bouton principal" onClick={editer}>
                    <Icone nom="plan" />
                    Modifier ma pièce
                  </button>
                  <button type="button" className="bouton discret" onClick={() => definirPiece(null)}>
                    Effacer la pièce
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          {bride && (
            <p className="note">
              {typo(piece ? 'Je n’ai pas trouvé de plus grand circuit qui tienne dans cette pièce.' : 'Je n’ai pas trouvé de plus grand circuit avec ces rails.')}
            </p>
          )}
          {presqueVu && (
            <p className="note" role="status">
              {typo(
                toutVu
                  ? piece
                    ? 'Pas d’idée nouvelle pour l’instant dans cette pièce : ces circuits ont déjà été montrés. Ajoutez des rails pour en voir d’autres.'
                    : 'Pas d’idée nouvelle pour l’instant avec cette caisse : ces circuits ont déjà été montrés. Ajoutez des rails pour en voir d’autres.'
                  : 'Il reste peu d’idées nouvelles avec cette caisse : les circuits marqués « Déjà vu » reviennent.',
              )}
            </p>
          )}
          {/* Plus rien de nouveau : la réponse suit la question, « Ajoutez des rails », pas six cartes plus bas. */}
          {toutVu && renfort}
          <ul className="idees" ref={liste}>
            {idees.map(({ p, garde }, rang) => (
              <Fragment key={p.circuit.id}>
              <Idee
                vedette={rang === 0}
                p={p}
                garde={garde}
                cat={cat}
                piece={piece}
                largeur={cotes.largeur}
                rails={rails}
                // La boîte est pleine : « Garder » le dit ici, près de la carte touchée, au lieu de ne rien faire.
                plein={marquage?.sens === 'plein' && marquage.id === p.circuit.id}
                demande={demande}
                garage={avecGarage}
                tri={tri}
                ignore={ignore}
              />
              {rang === 0 && (
                <li className="entre-idees">
                  <Surprise caisse={caisse} cotes={cotes} cat={cat} essai={essai} recherche={recherche} />
                </li>
              )}
              {/* Sous le premier circuit : au-dessus, le choix de l'ordre pousserait le train qui roule sous le menu. */}
              {rang === 0 && (outils || idees.length > 1) && (
                <li className="entre-idees avec-tri">
                  {outils}
                  {idees.length > 1 && (
                    <TriIdees
                      tri={tri}
                      choisir={garderTri}
                    />
                  )}
                </li>
              )}
              </Fragment>
            ))}
          </ul>
          <Laissees circuits={idees.map((i) => i.p.circuit)} cat={cat} inventaire={caisse} />
        </>
      )}

      {/* Dans une pièce où rien ne tient, un autre tirage ne changerait rien : on ne le propose pas. */}
      {!(piece && sansIdee) && pourquoi !== 'demande' && pourquoi !== 'nombre' && pourquoi !== 'ecartes' && pourquoi !== 'montes' && (
        <div className="actions">
          {/* Éteint par `aria-disabled` pendant la recherche : un bouton `disabled` perd le focus du clavier. */}
          <button
            type="button"
            className="bouton principal"
            aria-disabled={propositions === null || undefined}
            onClick={(e) => {
              if (propositions === null) return
              autresDemandees.current = { la: document.activeElement, auClavier: e.detail === 0 }
              definirPropositions(null, graine + 1)
            }}
          >
            {toutVu ? 'Revoir les idées' : 'D’autres idées'}
          </button>
        </div>
      )}
      {/* Après le bouton : la suggestion arrive une seconde plus tard, et ne doit pas le pousser sous le doigt. */}
      {!cherche && !toutVu && renfort}
      {/* Tout en bas : un outil de parent, qui ne doit rien pousser au-dessus du premier circuit. */}
      {/* « Je veux… » n'est pas envoyé à Claude : ce qu'il vide (la demande, ou des circuits écartés parmi ceux-là) ne le bloque pas. */}
      {!essai && !cherche && <Assistant sansCircuit={pourquoi !== null && pourquoi !== 'demande' && pourquoi !== 'nombre' && !(filtre && (pourquoi === 'ecartes' || pourquoi === 'montes'))} />}
    </section>
  )
}
