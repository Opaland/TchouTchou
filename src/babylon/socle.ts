/**
 * Le socle de toutes les scènes Babylon (le jeu, et la vue « En relief » en chantier) : le moteur, le niveau de rendu
 * choisi selon l'appareil, et la boucle qui dessine sans étouffer la page.
 */
import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { registre } from '../jeu/rendu/outils'
import { choisirQualite, mesurable, moinsFin, retenir, sansCarte, SEUILS, type Qualite } from '../jeu/rendu/qualite'
import { remplacerSansAttendre } from './tampons'

/** Au-delà de ce temps par image (en millisecondes), on fait des pauses, d'au plus `PAUSE_MAX`. */
const LENTE = 80
const PAUSE_MAX = 500

export function webglDisponible(): boolean {
  try {
    const c = document.createElement('canvas')
    const essai = c.getContext('webgl2') ?? c.getContext('webgl')
    // On rend tout de suite ce contexte d'essai : le navigateur n'en accorde qu'une poignée.
    essai?.getExtension('WEBGL_lose_context')?.loseContext()
    return Boolean(essai)
  } catch {
    return false
  }
}

export interface Tours {
  /** À chaque battement, même quand rien n'est dessiné : ce qui avance avec le temps (les règles du jeu). */
  chaqueTour?: (dt: number) => void
  /** Juste avant de dessiner, avec tout le temps passé depuis la dernière image. */
  dessiner: (dt: number) => void
  /** La toile a changé de taille. */
  taille: () => void
  /** L'appareil peine : le niveau de rendu vient de descendre d'un cran. */
  alleger: () => void
}

export interface Socle {
  moteur: Engine
  scene: Scene
  readonly qualite: Qualite
  /** Combien d'images ont été dessinées, et combien par seconde à la dernière mesure. */
  readonly images: number
  readonly ips: number
  tourner: (t: Tours) => void
  /** Ce que l'on voit vient de changer : la prochaine image n'attend pas la fin d'une pause. */
  redessiner: () => void
  arreter: () => void
  detruire: () => void
}

/** `toileNeuve` : la toile ne resservira pas, son contexte WebGL est rendu au navigateur avec la scène. */
export function creerSocle(toile: HTMLCanvasElement, { toileNeuve = false } = {}): Socle {
  const moteur = new Engine(toile, true, { stencil: true, preserveDrawingBuffer: false, loseContextOnDispose: toileNeuve })
  remplacerSansAttendre(moteur)
  const choix = choisirQualite(moteur)
  let { qualite } = choix
  // Économe : un point par point de la page. Sans carte graphique, moins encore : c'est là le plus gros du coût.
  const logiciel = sansCarte(moteur)
  const resolution = () => moteur.setHardwareScalingLevel(qualite === 'econome' ? (logiciel ? 1.6 : 1) : 1 / Math.min(window.devicePixelRatio || 1, qualite === 'maximum' ? 2 : 1.5))
  resolution()
  const scene = new Scene(moteur)
  // Rien ne se vise au survol : inutile de chercher sous le doigt à chaque mouvement.
  scene.skipPointerMovePicking = true
  registre(scene).vernis = qualite === 'maximum'
  registre(scene).sobre = qualite !== 'maximum'

  // Quand une image coûte cher (pas de carte graphique, vieux téléphone), la page doit encore répondre au doigt :
  // on laisse passer autant de temps sans dessiner qu'il en a fallu pour la dernière. Le temps, lui, avance.
  let dessinee = 0
  let cout = 0
  let travail = 0
  let aMesurer = false
  let attendu = 0
  let prete = false
  let images = 0
  let ips = 0
  let fenetre = { duree: 0, images: 0 }
  // La première mesure compte la préparation des effets : elle ne dit rien de l'appareil.
  let chauffe = true
  let guet: ResizeObserver | null = null

  /** `reel` : le temps qu'a pris une image, pauses non comprises. */
  const mesurer = (reel: number, alleger: () => void) => {
    if (!mesurable(reel, travail)) fenetre = { duree: 0, images: 0 }
    else {
      fenetre.duree += reel
      fenetre.images++
    }
    if (fenetre.duree < 4) return
    ips = fenetre.images / fenetre.duree
    const lent = !choix.imposee && !chauffe && ips < SEUILS[qualite]
    chauffe = false
    fenetre = { duree: 0, images: 0 }
    if (!lent) return
    qualite = moinsFin(qualite)
    // Pour toutes les scènes : l'appareil qui peine sur l'une peinera sur l'autre.
    retenir(qualite)
    resolution()
    alleger()
    chauffe = true
  }

  const tourner = (t: Tours) => {
    guet = new ResizeObserver(() => {
      // La toile vient d'être vidée : à redessiner tout de suite.
      dessinee = 0
      moteur.resize()
      t.taille()
    })
    guet.observe(toile)
    moteur.runRenderLoop(() => {
      // Onglet caché : rien à dessiner, rien à faire avancer.
      if (document.hidden) return
      const maintenant = performance.now()
      if (aMesurer) {
        aMesurer = false
        cout = maintenant - dessinee
        mesurer(cout / 1000, t.alleger)
      }
      const dt = Math.min(moteur.getDeltaTime() / 1000, 0.1)
      t.chaqueTour?.(dt)
      attendu += dt
      // Tant que tout n'est pas prêt, on enchaîne : chaque image fait avancer la préparation des matières.
      if (prete && cout > LENTE && maintenant - dessinee < 2 * Math.min(cout, PAUSE_MAX)) return
      dessinee = maintenant
      t.dessiner(attendu)
      attendu = 0
      scene.render()
      travail = (performance.now() - maintenant) / 1000
      images++
      aMesurer = true
    })
    scene.executeWhenReady(() => (prete = true))
  }

  const arreter = () => {
    guet?.disconnect()
    moteur.stopRenderLoop()
  }

  return {
    moteur,
    scene,
    get qualite() {
      return qualite
    },
    get images() {
      return images
    },
    get ips() {
      return ips
    },
    tourner,
    redessiner: () => {
      dessinee = 0
    },
    arreter,
    detruire: () => {
      arreter()
      scene.dispose()
      moteur.dispose()
    },
  }
}
