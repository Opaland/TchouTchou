import { useRetour } from '../etat/retour'
import { ReperProfil } from './Profils'
import { delaiDappui, DELAI_GARDE, sansRepetition, useDeuxGestes } from './appui'
import { useCarillonDefi } from './carillon'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { DemandeFin } from '../atelier.worker'
import { bilan, blocDe, caisseAtelier, completer, dansLeTrou, dernierBloc, direADescendre, enlever, gestesMaison, nomPose, possibilites, railPres, raisonEchec, type Bilan, type Echec } from '../domaine/atelier'
import { etage, tracer, type Circuit, type Element } from '../domaine/circuit'
import { manqueAuDefi, titreDefi } from '../domaine/defis'
import { direPas, prochain, railDuPas, type Sens } from '../domaine/historique'
import { catalogue, indexer } from '../domaine/pieces'
import { NOM_MAX } from '../domaine/sauvegarde'
import { ATELIER, brouillonEnCours, decorsEmportes, useMagasin } from '../etat/magasin'
import { decorsDu, direSansPlace } from '../domaine/decor-suit'
import { AidesAtelier, ColonneAtelier, DessinTrou, usePlaceDesAides } from './AidesAtelier'
import { BoucherTrou } from './BoucherTrou'
import { RemplacerRail } from './RemplacerRail'
import { remplacements, type Remplacement } from '../domaine/remplacer'
import { BoutonCadran, PourquoiCaFerme } from './Cadran'
import { cmJuste } from './cmJuste'
import { cm } from './Idees'
import { Icone } from './Icone'
import { BOITE_PLEINE } from './Monte'
import { DessinGeste } from './DessinGeste'
import { Picto } from './Picto'
import { ImageDefi } from './ImageDefi'
import { Plan2D } from './Plan2D'
import { PlanAnime } from './PlanAnime'
import { useAppuisLents } from '../etat/appuisLents'
import { TapisAJeter } from './TapisAJeter'
import { clac } from './clac'
import { typo } from './typo'

/**
 * Où en est la boucle, en une phrase ; et, s'il y en a un, le complément qui prend la seconde ligne.
 * `juste` : une aide ouverte mesure le même vide au millimètre, le bandeau dit donc le même nombre qu'elle.
 * Chaque phrase tient sur une ligne de téléphone : le bandeau garde sa hauteur, la palette ne bouge pas.
 */
function phrase(etat: Bilan, plusieurs: boolean, juste: boolean, etages = 0): [string, string?] {
  switch (etat.etat) {
    case 'vide':
      return ['Touche une pièce pour commencer.']
    case 'ferme':
      return [typo('La boucle est fermée !')]
    case 'chevauche':
      return ['Deux voies se touchent ici.', plusieurs ? 'Retire des pièces.' : 'Retire la dernière pièce.']
    case 'pilier':
      return ['Un pilier gêne la voie du dessous.', 'Retire des pièces.']
    case 'tunnel':
      return ['Il faut un tunnel ici, sous le pont.', 'Ajoute-en un dans « Mes rails », ou retire des pièces.']
    case 'rampe':
      return ['Cette pièce touche une rampe.', 'Retire des pièces.']
    case 'deborde':
      return ['Cette pièce gêne la voie d’à côté.', 'Retire des pièces.']
    case 'impossible':
      return ['Une pièce est à la mauvaise hauteur.', 'Retire-la.']
    case 'ouvert':
      // Revenue au-dessus du départ : il n'y a plus de chemin pour redescendre (et « 0 cm » ne dirait rien).
      if (etat.enHaut && etat.auDepart) return ['La voie revient trop haut.', 'Retire des pièces, puis descends.']
      if (etat.deTravers) return ['Presque ! Le bout arrive de travers.', 'Retire une pièce, essaie une autre courbe.']
      return [`Encore ${(juste ? cmJuste : cm)(etat.distance)} pour fermer la boucle.`, etages > 1 ? `${direADescendre(etages)}.` : etat.enHaut ? 'La voie est en haut.' : undefined]
  }
}

/** Ce que « Finir tout seul » répond quand il renonce : la première ligne du bandeau, la même pour toutes les causes. */
const RENONCE = 'Je n’y arrive pas.'
/** Et la seconde : la cause si la caisse l'explique, sinon un conseil sans chiffre. Une ligne, pas plus. */
const ECHECS: Record<Echec | 'tunnel', string> = {
  tunnel: 'Il manque un tunnel dans la caisse.',
  courbes: 'Il manque des courbes dans la caisse.',
  pieces: 'Il manque des pièces dans la caisse.',
  autre: 'Retire des pièces et réessaie.',
}

/** Durée pendant laquelle un second appui trop rapide est ignoré, quand les boutons viennent de changer de place. */
const GEL = DELAI_GARDE
/** Un enfant qui tape sans s'arrêter ne reste pas bloqué devant sa boucle fermée. */
const GEL_MAX = 2500

/** L'atelier : on pose les rails un par un, et la boucle se dessine en direct. */
export function Atelier() {
  const { cotes, inventaire, brouillon, brouillonAvant, ouvert, poser, retirer, remplacer, enleverRail, effacerBrouillon, reprendreBrouillon, historique, rejouerGeste, nommerBrouillon, garderBrouillon, fermerAtelier, marquage, noterDefi, defis } =
    useMagasin()
  // Le bouton « retour » du téléphone quitte l'atelier ; le circuit en cours y reste gardé.
  useRetour(true, fermerAtelier)
  const cat = useMemo(() => indexer(catalogue(cotes)), [cotes])
  const elements = useMemo(() => brouillon?.elements ?? [], [brouillon])
  const caisse = useMemo(() => caisseAtelier(inventaire, cat), [inventaire, cat])
  // Les pièces de la maison ont leur tiroir ; il n'existe que si la caisse en contient, et pas pendant un défi.
  const maison = useMemo(() => (brouillon?.defi ? [] : gestesMaison(caisse.inventaire)), [brouillon?.defi, caisse])
  const [tiroir, setTiroir] = useState<'rails' | 'maison'>('rails')
  const ouvertMaison = tiroir === 'maison' && maison.length > 0
  // Retoucher au milieu : le rail choisi, après lequel on pose (-1 : au départ) ; `null` au bout, comme d'habitude.
  const [vise, setVise] = useState<number | null>(null)
  const choisi = vise === null || elements.length === 0 ? null : Math.min(vise, elements.length - 1)
  const enChoix = choisi !== null
  // Le « retour » du téléphone revient d'abord au bout de la voie.
  useRetour(enChoix, () => setVise(null))
  const etat = useMemo(() => bilan(elements, cat, cotes.largeur, undefined, caisse.inventaire['tunnel'] ?? 0), [elements, cat, cotes.largeur, caisse])
  // Poser plus loin ne sépare pas deux voies qui se touchent, n'écarte pas un pilier et ne redescend pas une pièce
  // restée en l'air : la palette s'éteint. Un tunnel qui manque, lui, peut s'ajouter à la caisse.
  // Au milieu, on pose justement pour écarter les deux voies : la palette reste allumée, sauf sur le dernier rail.
  const bouche = (choisi === null || choisi === elements.length - 1) && ['chevauche', 'pilier', 'rampe', 'deborde', 'impossible'].includes(etat.etat)
  const choix = useMemo(() => {
    const tous = possibilites(elements, caisse.inventaire, cat, caisse.illimitee, ouvertMaison ? maison : undefined, choisi ?? undefined)
    return bouche ? tous.map((c) => ({ ...c, possible: false, raison: 'Retire d’abord une pièce' })) : tous
  }, [elements, caisse, cat, ouvertMaison, maison, bouche, choisi])
  // Retirer la seule dernière pièce ne suffit pas toujours (un brouillon d'avant) : le bandeau ne le promet pas.
  const plusieurs = useMemo(
    () => etat.etat === 'chevauche' && bilan(elements.slice(0, -dernierBloc(elements)), cat, cotes.largeur).etat === 'chevauche',
    [etat, elements, cat, cotes.largeur],
  )
  // Ce que « Finir tout seul » ou un bouton éteint a répondu ; s'efface au geste suivant.
  const [reponse, setReponse] = useState<{ texte: string; echec: boolean } | null>(null)
  // Le nombre de pièces que « Finir tout seul » vient d'ajouter : elles se retirent d'un seul geste.
  const [ajoutees, setAjoutees] = useState(0)
  const [cherche, setCherche] = useState(false)
  // Une aide ouverte prend la place de la palette ; le « retour » du téléphone la referme.
  const [panneau, setPanneau] = useState<'trou' | 'tour' | 'remplacer' | null>(null)
  const place = usePlaceDesAides(maison.length > 0)
  const cadranSeul = place === 'cadran'
  const aidesEnColonne = place === 'cadran' ? 1 : place
  const fermerPanneau = () => {
    setPanneau(null)
    requestAnimationFrame(() => page.current?.querySelector<HTMLElement>(`[data-aide="${panneau}"]`)?.focus({ preventScroll: true }))
  }
  useRetour(panneau !== null, fermerPanneau)
  /** Le rail qu'on tire hors du tapis : il pâlit sur le plan. */
  const [tire, setTire] = useState<[number, number] | undefined>(undefined)
  const minuterie = useRef<number | undefined>(undefined)
  const ouvrier = useRef<Worker | null>(null)
  useEffect(
    () => () => {
      window.clearTimeout(minuterie.current)
      ouvrier.current?.terminate()
    },
    [],
  )

  const circuit: Circuit = useMemo(() => ({ id: 'atelier', nom: 'atelier', elements }), [elements])
  const n = elements.length
  const ferme = etat.etat === 'ferme'
  const etagesAuBout = useMemo(() => etage(tracer(circuit, cat).fin.z, cat), [circuit, cat])
  const defi = brouillon?.defi
  /** Boucle fermée sur un défi : vide s'il est réussi, sinon ce qui lui manque. */
  const manqueDefi = useMemo(() => (defi && ferme ? manqueAuDefi(defi, circuit, cat, cotes.largeur) : null), [defi, ferme, circuit, cat, cotes.largeur])
  const defiReussi = manqueDefi === ''
  useEffect(() => {
    if (defi && defiReussi) noterDefi(defi)
  }, [defi, defiReussi, noterDefi])
  useCarillonDefi(Boolean(defi), defiReussi)
  const [principal, complement] = defiReussi ? ['Défi réussi !', 'Une étoile de plus.'] : manqueDefi ? [`Pas encore… ${manqueDefi}`, 'Retire des rails, puis change-les.'] : phrase(etat, plusieurs, panneau !== null, etagesAuBout)
  // La copie intacte d'un circuit ouvert par « Modifier » : rien à garder tant qu'on n'y a rien changé.
  const intact = n > 0 && brouillonEnCours(brouillon) === null

  /** La boucle est fermée et on ne retouche pas le milieu : la palette peut laisser la place. */
  const fini = ferme && !enChoix
  const boutonAvant = useRef<HTMLButtonElement>(null)
  const boutonChanger = useRef<HTMLButtonElement>(null)

  // Boucle fermée : la palette laisse la place au nom ; au clavier, on arrive sur « Garder ».
  // Les boutons changent alors de place : un second appui trop rapide ne doit rien déclencher.
  const garder = useRef<HTMLButtonElement>(null)
  const boutonRetirer = useRef<HTMLButtonElement>(null)
  const etaitFerme = useRef(fini)
  const etaitEnChoix = useRef(enChoix)
  const page = useRef<HTMLElement>(null)
  /** « Annuler » ou « Refaire » vient d'agir : le bouton à qui rendre le focus si l'écran a changé sous lui. */
  const rejoue = useRef<Sens | null>(null)
  const boutonsHistoire = useRef<Partial<Record<Sens, HTMLButtonElement | null>>>({})
  const bandeau = useRef<HTMLParagraphElement>(null)
  const degel = useRef<number | undefined>(undefined)
  // En fenêtre basse le bandeau reste collé en haut : la page doit savoir sa hauteur pour ne rien faire défiler dessous.
  useLayoutEffect(() => {
    const p = bandeau.current
    if (!p) return
    const racine = document.documentElement
    const mesurer = () => racine.style.setProperty('--bandeau', `${Math.ceil(p.getBoundingClientRect().height)}px`)
    mesurer()
    const veille = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(mesurer)
    veille?.observe(p)
    return () => {
      veille?.disconnect()
      racine.style.removeProperty('--bandeau')
    }
  }, [])
  /** Les boutons viennent de changer de place : un instant sans obéir. Un doigt qui continue de taper le prolonge, deux secondes et demie au plus. */
  const depuis = useRef(0)
  const geler = (encore = false) => {
    if (!encore) depuis.current = performance.now()
    const reste = encore ? Math.max(0, depuis.current + GEL_MAX - performance.now()) : Infinity
    const section = page.current
    section?.classList.add('gele')
    window.clearTimeout(degel.current)
    degel.current = window.setTimeout(() => section?.classList.remove('gele'), Math.min(delaiDappui(GEL), reste))
  }
  // Avant même que l'écran soit repeint : le second appui d'un doigt pressé arrive tout de suite.
  useLayoutEffect(() => {
    const passeAuChoix = enChoix !== etaitEnChoix.current
    if (fini === etaitFerme.current && !passeAuChoix) return
    const vientDeFinir = fini && !etaitFerme.current
    etaitFerme.current = fini
    etaitEnChoix.current = enChoix
    // Le bouton touché a disparu : le focus va à son voisin, jamais au corps de la page.
    if (passeAuChoix && !vientDeFinir) (enChoix ? boutonAvant : boutonChanger).current?.focus({ preventScroll: true })
    // Refaire a fermé la boucle : le focus reste sur « Refaire », un second appui ne doit pas tomber sur « Garder ».
    if (vientDeFinir && !rejoue.current) {
      // La copie refermée à l'identique n'a pas de « Garder » : le focus va à « Retirer », jamais au corps de la page.
      const cible = garder.current ?? boutonRetirer.current
      cible?.focus({ preventScroll: true })
      // Le bandeau vient de grandir : on le remesure, puis on sort de dessous ce qui vient d'apparaître, sans bouger si tout se voit déjà.
      if (bandeau.current) document.documentElement.style.setProperty('--bandeau', `${Math.ceil(bandeau.current.getBoundingClientRect().height)}px`)
      ;(garder.current?.form ?? cible)?.scrollIntoView({ block: 'nearest' })
    }
    // Fenêtre basse : le bandeau collé couvrait les premières pièces. Au clavier, c'est le bouton visé qui reste à l'écran.
    if (passeAuChoix && enChoix && !document.activeElement?.matches(':focus-visible')) page.current?.querySelector('.palette')?.scrollIntoView({ block: 'nearest' })
    geler()
  }, [fini, enChoix])
  useEffect(() => () => window.clearTimeout(degel.current), [])
  // La boucle qui s'ouvre ou se ferme redessine le plan et ses boutons : celui qu'on touchait a pu disparaître.
  useLayoutEffect(() => {
    const sens = rejoue.current
    rejoue.current = null
    if (sens && document.activeElement === document.body) boutonsHistoire.current[sens]?.focus({ preventScroll: true })
  }, [historique])

  const agir = (geste: () => void) => {
    setReponse(null)
    setAjoutees(0)
    setPanneau(null)
    geste()
  }
  /** Choisit un rail ; une paire se choisit par sa seconde moitié, là où l'on pose. */
  const choisir = (rang: number) => agir(() => setVise(rang < 0 ? -1 : blocDe(elements, rang)[1] - 1))
  const railChoisi = enChoix && choisi >= 0 ? blocDe(elements, choisi) : undefined
  const poserIci = (pieces: Element[]) => {
    if (choisi === null) return poser(pieces)
    poser(pieces, choisi)
    setVise(choisi + pieces.length)
  }
  /** « Boucher le trou » suit « Finir tout seul » : pas dans un défi, dont il donnerait la réponse, ni au milieu de la voie. */
  const aUnTrou = n > 0 && !ferme && !defi && !enChoix
  const trouOuvrable = aUnTrou && etat.etat === 'ouvert' && !cherche
  /** Un rail touché sur le plan, avec une vingtaine de pixels autour de la voie : la largeur d'un doigt d'enfant. */
  const toucher =
    n < 2 || cherche
      ? undefined
      : (ou: { x: number; y: number }, mmParPx: number) => {
          const rang = railPres(elements, cat, ou, Math.max(cotes.largeur * 1.5, 22 * mmParPx))
          if (rang !== null) choisir(rang)
          else if (trouOuvrable && dansLeTrou(elements, cat, ou, 22 * mmParPx)) setPanneau('trou')
        }
  // Sur une boucle fermée, la droite choisie s'échange sans la rouvrir (issue 67).
  const propositions = useMemo(
    () => (ferme && !defi && choisi !== null && choisi >= 0 ? remplacements(elements, choisi, cat, caisse.inventaire, cotes.largeur) : []),
    [ferme, defi, choisi, elements, cat, caisse, cotes.largeur],
  )
  const echanger = (r: Remplacement) => {
    agir(() => {
      remplacer(r.debut, r.combien, r.pieces)
      setVise(r.debut + r.pieces.length - 1)
    })
    clac()
    // Le panneau disparaît avec le bouton touché : le focus revient à « Remplacer par… », ou à son voisin s'il n'y est plus.
    requestAnimationFrame(() => (page.current?.querySelector<HTMLElement>('[data-aide="remplacer"]') ?? boutonAvant.current)?.focus({ preventScroll: true }))
    if (r.pont) setReponse({ texte: typo('Un pont ! Cale-le : il bouge.'), echec: false })
  }
  const enleverIci = (rang: number) => {
    const reste = enlever(elements, rang)
    enleverRail(rang)
    setVise(enChoix && reste.elements.length > 0 ? reste.choisi : null)
  }
  const retirerIci = () => {
    if (railChoisi) enleverIci(railChoisi[0])
  }
  /** Le rail sous le doigt, d'un peu plus près que pour le choisir : à côté de la voie, la page doit pouvoir défiler. */
  const railATirer = cherche
    ? undefined
    : (ou: { x: number; y: number }, mmParPx: number) => {
        const rang = railPres(elements, cat, ou, Math.max(cotes.largeur * 0.75, 16 * mmParPx))
        return rang === null ? null : { rang, pieces: elements.slice(...blocDe(elements, rang)) }
      }
  /** Un rail tiré hors du tapis retombe dans la caisse. « Annuler » le remet à sa place. */
  const jeter = (rang: number) =>
    agir(() => {
      const pieces = elements.slice(...blocDe(elements, rang))
      enleverIci(rang)
      clac()
      setReponse({ texte: typo(`Dans la caisse : ${nomPose(pieces) ?? 'ce rail'}.`), echec: false })
    })
  const conclure = (suite: Element[] | null, quoi: 'fin' | 'raccord' = 'fin') => {
    setCherche(false)
    // Il a répondu : plus rien à chercher, il ne reste pas à attendre.
    ouvrier.current?.terminate()
    ouvrier.current = null
    if (suite && suite.length > 0) {
      poser(suite, undefined, quoi)
      setAjoutees(suite.length)
      setReponse({ texte: `J’ai ajouté ${suite.length} ${suite.length > 1 ? 'pièces' : 'pièce'}.`, echec: false })
    } else if (!suite) {
      setReponse({ texte: ECHECS[etat.etat === 'tunnel' ? 'tunnel' : caisse.illimitee ? 'autre' : raisonEchec(elements, caisse.inventaire, cat)], echec: true })
    }
  }
  const finir = () => {
    if (cherche) return
    setReponse(null)
    setAjoutees(0)
    setCherche(true)
    // Sur place, si le navigateur refuse de chercher à l'écart : le temps de peindre « Je cherche… » d'abord.
    const surPlace = () => {
      minuterie.current = window.setTimeout(() => conclure(completer(elements, caisse.inventaire, cat, { largeur: cotes.largeur })), 30)
    }
    try {
      ouvrier.current?.terminate()
      const w = new Worker(new URL('../atelier.worker.ts', import.meta.url), { type: 'module' })
      ouvrier.current = w
      w.onmessage = (e: MessageEvent<Element[] | null>) => conclure(e.data)
      w.onerror = surPlace
      const demande: DemandeFin = { elements, inventaire: caisse.inventaire, cotes }
      w.postMessage(demande)
    } catch {
      surPlace()
    }
  }
  const reprendre = () => {
    agir(reprendreBrouillon)
    // Le bouton peut disparaître avec ce qu'il reprenait : le focus va au geste voisin.
    boutonRetirer.current?.focus({ preventScroll: true })
  }
  const revenir = (sens: Sens) => {
    const pas = cherche ? undefined : prochain(historique, brouillon, sens)
    if (!pas) return
    rejoue.current = sens
    agir(() => rejouerGeste(sens))
    // Au milieu, on suit le geste : le rail choisi est celui qui vient de revenir, ou celui d'avant.
    if (enChoix) setVise(n + (sens === 'annuler' ? pas.avant.length - pas.apres.length : pas.apres.length - pas.avant.length) > 0 ? railDuPas(pas, sens) : null)
    setReponse({ texte: typo(direPas(pas, sens)), echec: false })
  }
  // Ctrl+Z, Ctrl+Y et Ctrl+Maj+Z (Cmd sur Mac), sauf dans un champ : là, ils défont ce qu'on tape.
  const raccourci = useRef(revenir)
  useEffect(() => {
    raccourci.current = revenir
  })
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey === e.metaKey) return
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable]')) return
      const lettre = e.key.toLowerCase()
      const sens: Sens | null = lettre === 'z' ? (e.shiftKey ? 'refaire' : 'annuler') : lettre === 'y' && e.ctrlKey && !e.shiftKey ? 'refaire' : null
      if (!sens) return
      e.preventDefault()
      // Tenu enfoncé, il ne défait qu'un geste.
      if (!e.repeat) raccourci.current(sens)
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [])
  // À côté du plan, jamais sous la palette : rien ne descend sur un petit téléphone, et les deux boutons ne bougent pas.
  const histoire = (
    <div className="histoire" role="group" aria-label="Annuler ou refaire un geste">
      {(['annuler', 'refaire'] as const).map((sens) => (
        <button
          key={sens}
          type="button"
          className="bouton"
          ref={(b) => {
            boutonsHistoire.current[sens] = b
          }}
          aria-disabled={cherche || !prochain(historique, brouillon, sens)}
          aria-keyshortcuts={sens === 'annuler' ? 'Control+Z Meta+Z' : 'Control+Y Control+Shift+Z Meta+Shift+Z'}
          onKeyDown={sansRepetition}
          onClick={() => revenir(sens)}
        >
          <Icone nom={sens === 'annuler' ? 'retirer' : 'refaire'} />
          {sens === 'annuler' ? 'Annuler' : 'Refaire'}
        </button>
      ))}
    </div>
  )
  const cadran = panneau === null && n > 0 && <BoutonCadran elements={elements} cat={cat} court={aidesEnColonne > 0} muet={cadranSeul} ouvrir={() => !cherche && setPanneau('tour')} />
  const boucher = panneau === null && aUnTrou && (
    <button
      type="button"
      className="bouton"
      data-aide="trou"
      aria-disabled={!trouOuvrable}
      onClick={() => {
        if (trouOuvrable) agir(() => setPanneau('trou'))
        else if (!cherche) setReponse({ texte: 'Retire d’abord une pièce.', echec: false })
      }}
    >
      <DessinTrou />
      Boucher le trou
    </button>
  )
  // Le cadran d'abord : il se regarde en posant les rails. Le trou, lui, se touche aussi sur le plan.
  const colonne =
    aidesEnColonne > 0 ? (
      <ColonneAtelier serree={cadranSeul}>
        {(cadran || (aidesEnColonne > 1 && boucher)) && (
          <AidesAtelier colonne>
            {cadran}
            {aidesEnColonne > 1 && boucher}
          </AidesAtelier>
        )}
        {histoire}
      </ColonneAtelier>
    ) : (
      histoire
    )
  const dessous = aidesEnColonne < 2 && ((aidesEnColonne === 0 && cadran) || boucher) && (
    <AidesAtelier>
      {aidesEnColonne === 0 && cadran}
      {boucher}
    </AidesAtelier>
  )
  // Éteints sans `disabled` : au clavier, le bouton qu'on vient d'épuiser garde le focus.
  const rienARetirer = n === 0 || cherche || choisi === -1
  const combien = ajoutees || dernierBloc(elements)
  const effacement = useDeuxGestes(!rienARetirer)

  const lents = useAppuisLents((s) => s.lents)
  // Un tunnel ou un passage du circuit qu'on retouche, sans droite où aller : on le dit avant de garder.
  const decorsGardes = useMagasin((s) => s.decors)
  // Ceux qui le suivent se voient sur la boucle finie, là où la fiche les montrera.
  const { sansPlace, decors } = useMemo(() => {
    if (!brouillon || !ferme || intact) return { sansPlace: null, decors: undefined }
    const emportes = decorsEmportes({ decors: decorsGardes, cotes }, brouillon)
    return { sansPlace: emportes && direSansPlace(emportes.avant, emportes.suivis), decors: emportes?.suivis ?? decorsDu(decorsGardes, circuit, cat).liste }
  }, [brouillon, ferme, intact, decorsGardes, cotes, circuit, cat])

  /** La boucle inventée est finie : le petit train part aussitôt dessus, avant tout champ à remplir. */
  const boucle = fini && !intact && !defi
  const formulaire = (bouton?: ReactNode) => (
    <form
      className="garder"
      onSubmit={(e) => {
        e.preventDefault()
        garderBrouillon()
      }}
    >
      {/* Un défi réussi n'a pas de nom à donner : le champ, sous le doigt, ouvrait le clavier. Gardé, il se renomme sur sa fiche. */}
      {!defi && <label>
        <span>Son nom</span>
        <input
          type="text"
          value={brouillon?.nom ?? ''}
          maxLength={NOM_MAX}
          placeholder="Mon circuit"
          autoComplete="off"
          enterKeyHint="done"
          onChange={(e) => nommerBrouillon(e.target.value)}
        />
      </label>}
      {sansPlace && (
        <p className="note avec-picto sans-place" role="status">
          <Picto id={sansPlace.genre === 'tunnel' ? 'tunnel' : 'passage-a-niveau'} />
          <span>{typo(`Pas de droite libre pour ${sansPlace.quoi} : ${sansPlace.plusieurs ? 'ils ne suivront' : 'il ne suivra'} pas.`)}</span>
        </p>
      )}
      <button type="submit" className={defi ? 'bouton' : 'bouton principal'} ref={defi ? undefined : garder}>
        <Icone nom="coeur" />
        Garder ce circuit
      </button>
      {bouton}
      {/* La boîte est pleine : on le dit ici, et le circuit reste dans l'atelier au lieu de disparaître au prochain démarrage. */}
      <p className="boite-pleine" role="status">
        {marquage?.sens === 'plein' && marquage.id === ATELIER ? BOITE_PLEINE : ''}
      </p>
    </form>
  )

  return (
    <section className={`page atelier${maison.length > 0 ? ' a-tiroirs' : ''}`} ref={page} onPointerDown={() => fini && page.current?.classList.contains('gele') && geler(true)}>
      <div className="entete">
        <button type="button" className="retour" onClick={fermerAtelier}>
          <Icone nom="retour" />
          {ouvert ? 'Retour au circuit' : defis ? 'Retour aux défis' : 'Sortir de l’atelier'}
        </button>
        <ReperProfil avant={fermerAtelier} />
        <h1 className={defi ? 'titre-defi' : undefined}>
          {defi && (
            // La règle reste sous les yeux, même pour qui ne lit pas.
            <span className="image-defi" aria-hidden="true">
              <ImageDefi cle={defi} />
            </span>
          )}
          {defi ? typo(`Défi : ${titreDefi(defi)}`) : 'L’atelier'}
        </h1>
        {/* Sur le papier, le nom donné au circuit prend la place du titre de l'écran. */}
        {!defi && brouillon?.nom && <p className="nom-imprime">{typo(brouillon.nom)}</p>}
      </div>

      <p
        className={`avis etat ${ferme && !manqueDefi ? 'bravo' : 'ou' in etat || reponse?.echec ? 'alerte' : ''}`}
        role="status"
        data-etat={etat.etat}
        ref={bandeau}
      >
        {defiReussi && (
          <span className="etoile" aria-hidden="true">
            <Icone nom="etoile" />
          </span>
        )}
        {/* Même arrêté, ou sans tour à faire, le bandeau montre une image à qui ne lit pas. */}
        {boucle && (
          <span className="etoile" aria-hidden="true">
            <Icone nom="locomotive" />
          </span>
        )}
        <strong>
          {cherche && (
            <span className="baguette" aria-hidden="true">
              <Icone nom="baguette" />
            </span>
          )}
          {cherche ? 'Je cherche…' : reponse?.echec ? RENONCE : principal}
        </strong>
        {/* Une seule seconde ligne à la fois : la réponse à un geste, sinon le complément, sinon le compte. */}
        {cherche ? null : reponse ? (
          <span className="suite"> {reponse.texte}</span>
        ) : enChoix ? (
          // Au milieu, la seconde ligne dit où l'on est.
          <span className="suite compte">
            {' '}
            {choisi < 0 ? 'Au départ, avant le rail 1.' : `Rail ${choisi + 1} sur ${n}. On pose après.`}
          </span>
        ) : complement ? (
          <span className="suite"> {complement}</span>
        ) : n > 0 ? (
          <span className="suite compte">
            {' '}
            {typo(`${n} ${n > 1 ? 'pièces posées' : 'pièce posée'}.`)}
          </span>
        ) : null}
      </p>

      {defiReussi && !enChoix ? (
        <PlanAnime circuit={circuit} cat={cat} largeur={cotes.largeur} titre="Ton circuit, avec son petit train" fete atelier={{}} decors={decors}>
          {(plan, bouton) => (
            <>
              <div className="plan-et-gestes">
                <div className="tapis">{plan}</div>
                {colonne}
              </div>
              <div className="actions suite-defi">
                <button type="button" className="bouton principal" ref={garder} onClick={fermerAtelier}>
                  <Icone nom="etoile" />
                  Un autre défi
                </button>
                {bouton}
              </div>
            </>
          )}
        </PlanAnime>
      ) : boucle ? (
        <PlanAnime circuit={circuit} cat={cat} largeur={cotes.largeur} titre={`Ton circuit, avec son petit train${decors?.length ? ' et ses décors' : ''}`} fete atelier={{ toucher }} tire={tire} decors={decors}>
          {(plan, bouton) => (
            <>
              <div className="plan-et-gestes">
                <TapisAJeter rail={railATirer} jeter={jeter} tirer={setTire}>{plan}</TapisAJeter>
                {colonne}
              </div>
              {panneau ? bouton : formulaire(bouton)}
            </>
          )}
        </PlanAnime>
      ) : (
      <div className="plan-et-gestes">
        <TapisAJeter rail={railATirer} jeter={jeter} tirer={setTire}>
          <Plan2D
            circuit={circuit}
            cat={cat}
            largeur={cotes.largeur}
            titre={`Plan du circuit en construction, ${n} ${n > 1 ? 'pièces' : 'pièce'}`}
            tire={tire}
            etape={n > 0 && !ferme && !enChoix ? n - 1 : undefined}
            atelier={{
              ici: 'ou' in etat ? etat.ou : undefined,
              sansTunnel: etat.etat === 'tunnel',
              choisi: choisi === null ? undefined : { rang: choisi, debut: railChoisi?.[0] ?? 0 },
              toucher,
            }}
          />
        </TapisAJeter>
        {colonne}
      </div>
      )}

      {panneau === 'trou' && etat.etat === 'ouvert' ? (
        <BoucherTrou elements={elements} etat={etat} inventaire={caisse.inventaire} cat={cat} cotes={cotes} fermer={fermerPanneau} choisir={(suite) => agir(() => conclure(suite, 'raccord'))} />
      ) : panneau === 'remplacer' && propositions.length > 0 && railChoisi ? (
        <RemplacerRail propositions={propositions} bloc={railChoisi} choisir={echanger} fermer={fermerPanneau} />
      ) : panneau === 'tour' ? (
        <PourquoiCaFerme elements={elements} cat={cat} fermer={fermerPanneau} />
      ) : (
      <>
      {fini && intact ? (
        <p className="avis consigne">Pour changer ce circuit, retire des pièces par le bout, puis pose-en d’autres. Au milieu : touche un rail.</p>
      ) : (manqueDefi && !enChoix) || boucle ? null : fini ? (
        formulaire()
      ) : (
        <>
        {maison.length > 0 && (
          <div className="tiroirs" role="group" aria-label="Sortes de pièces">
            {(['rails', 'maison'] as const).map((t) => (
              <button key={t} type="button" className="bouton" aria-pressed={(t === 'maison') === ouvertMaison} onClick={() => setTiroir(t)}>
                {/* Un enfant qui ne lit pas reconnaît ce que chaque tiroir contient (issue 782). */}
                <Picto id={t === 'rails' ? 'droite-longue' : maison[0]!.element.piece} />
                {t === 'rails' ? 'Rails' : 'Autres rails'}
              </button>
            ))}
          </div>
        )}
        <div className="palette" role="group" aria-label="Pièces à poser">
          {choix.map((c) => (
            <button
              key={c.geste.cle}
              type="button"
              className="geste"
              aria-disabled={!c.possible || cherche}
              aria-label={`${c.geste.nom}${c.reste === null ? '' : `, il en reste ${c.reste}`}${c.raison ? `. ${c.raison}` : ''}`}
              onClick={() => {
                if (cherche) return
                if (c.possible) agir(() => poserIci(c.elements))
                // Le bouton éteint garde son nom ; la raison se dit en haut, quand on le touche.
                else if (c.raison) setReponse({ texte: `${c.raison}.`, echec: false })
              }}
            >
              <DessinGeste geste={c.geste} />
              {c.reste !== null && (
                <span className="reste" aria-hidden="true">
                  {c.reste}
                </span>
              )}
              <span className="quoi">{c.geste.court}</span>
            </button>
          ))}
        </div>
        </>
      )}

      <div className="actions outils">
        <button
          type="button"
          className={`bouton${!enChoix && ((ferme && intact) || manqueDefi) ? ' principal' : ''}`}
          ref={boutonRetirer}
          aria-disabled={rienARetirer}
          onClick={() => {
            if (!rienARetirer) agir(() => (enChoix ? retirerIci() : retirer(combien)))
          }}
        >
          <Icone nom="moins" />
          {enChoix
            ? railChoisi && railChoisi[1] - railChoisi[0] > 1
              ? 'Retirer ces deux rails'
              : 'Retirer ce rail'
            : ajoutees > 1
              ? `Retirer les ${ajoutees} pièces ajoutées`
              : combien > 1
                ? 'Retirer les deux dernières'
                : 'Retirer la dernière pièce'}
        </button>
        {enChoix ? (
          <>
            <button key="fin" type="button" className="bouton principal" onClick={() => agir(() => setVise(null))}>
              <Icone nom="pose" />
              J’ai fini
            </button>
            <div className="rangee">
              <button
                key="avant"
                ref={boutonAvant}
                type="button"
                className="bouton"
                aria-disabled={choisi < 0}
                onClick={() => choisi >= 0 && choisir(blocDe(elements, choisi)[0] - 1)}
              >
                <Icone nom="retour" />
                Rail d’avant
              </button>
              <button
                key="apres"
                type="button"
                className="bouton reprise"
                aria-disabled={choisi >= n - 1}
                onClick={() => choisi < n - 1 && choisir(choisi + 1)}
              >
                Rail d’après
                <Icone nom="suivant" />
              </button>
            </div>
            {/* Après les flèches : il vient et s'en va d'un rail à l'autre sans rien déplacer sous le doigt. */}
            {propositions.length > 0 && (
              <button type="button" className="bouton" data-aide="remplacer" onClick={() => agir(() => setPanneau('remplacer'))}>
                <Icone nom="deplacer" />
                {typo('Remplacer par…')}
              </button>
            )}
          </>
        ) : (
          <>
            {/* Il ne connaît pas la règle du défi, et la réponse ne se donne pas : « La solution » est là pour ça. */}
            {!ferme && !defi && (
              <button type="button" className="bouton" aria-disabled={cherche} onClick={finir}>
                <Icone nom="baguette" />
                Finir tout seul
              </button>
            )}
            <div className="rangee">
              <button
                type="button"
                className="bouton discret effacer"
                aria-disabled={rienARetirer}
                {...effacement.props}
                onClick={(e) => {
                  if (!rienARetirer) effacement.appuyer(e, () => agir(effacerBrouillon))
                }}
              >
                <Icone nom="poubelle" />
                {effacement.arme ? 'Oui, effacer' : 'Tout effacer'}
              </button>
              {n > 1 && !(defiReussi && !enChoix) && (
                // Toucher un rail du plan fait la même chose ; ce bouton le fait découvrir, et sert au clavier.
                <button
                  ref={boutonChanger}
                  type="button"
                  // Un circuit attend d'être repris : la rangée est pleine sur un petit téléphone. Le bouton reste
                  // alors pour le clavier et les lecteurs d'écran ; au doigt, on touche un rail du plan.
                  // Boucle finie, la palette est partie et la rangée peut prendre une ligne de plus : il se montre.
                  className={`bouton changer${brouillonAvant && !boucle ? ' au-clavier' : ''}`}
                  aria-disabled={cherche}
                  onClick={() => !cherche && choisir(Math.floor((n - 1) / 2))}
                >
                  <Icone nom="crayon" />
                  Changer un rail
                </button>
              )}
              {brouillonAvant && (
                // À côté de « Tout effacer », là où le regard est déjà : pas sous le pli, et rien ne bouge autour.
                <button type="button" className="bouton reprise" aria-disabled={cherche} onClick={() => !cherche && reprendre()}>
                  {/* Une flèche en rond : le chevron est celui de la sortie, tout en haut. */}
                  <Icone nom="tour" />
                  {defi ? 'Remettre mes rails' : 'Reprendre mon circuit'}
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {dessous}
      {/* Sous les outils : la note ne pousse aucun bouton hors de l'écran. */}
      {/* « Changer un rail » a laissé sa place à « Reprendre mon circuit » : on dit que le plan se touche. */}
      {n > 0 && !fini && !enChoix && (!lents || n > 1) && <p className="note">{typo(lents ? 'Pour enlever un rail, touche-le, puis « Retirer ce rail ».' : `Pour enlever un rail, tire-le hors du tapis.${n > 1 ? ' Ou touche-le, puis « Retirer ce rail ».' : ''}`)}</p>}
      {brouillonAvant && n > 1 && !fini && !enChoix && <p className="note">Pour changer un rail, touche-le sur le plan.</p>}
      {caisse.illimitee && !fini && <p className="note">La caisse est vide : tu peux poser toutes les pièces.</p>}
      </>
      )}
    </section>
  )
}
