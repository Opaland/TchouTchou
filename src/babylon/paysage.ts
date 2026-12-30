/** Le pays de la nouvelle vue en relief : décors, jouets, collines et ciel de `decors.ts` et `coffret.ts`, animés par `vie.ts`. */
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Material } from '@babylonjs/core/Materials/material'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { Jouet } from '../domaine/coffret'
import type { Decor } from '../domaine/decor'
import { auSol, lineaire, peinture, tourner, U, unie } from '../jeu/rendu/outils'
import { poser } from './atelier'
import { jouet, reperesDesJouets } from './coffret'
import * as formes from './decors'
import { peindre, reteindre, versDroite } from './peindre'
import { reunir, type Lot, type Solide, type V3 } from './solides'
import { donnerVie, type Vie } from './vie'

export interface OptionsPaysage {
  decor: readonly Decor[]
  jouets: readonly Jouet[]
  /** Le milieu du circuit sur le plan, et son étendue, en millimètres : ils règlent le lointain et le ciel. */
  centre: { x: number; y: number }
  taille: number
  nuit: boolean
  /** Mouvements réduits : chacun reste à sa place. */
  calme: boolean
}

export interface Paysage {
  vie: Vie
  /** `metadata.ombre` : celui-là porte une ombre ; `metadata.menu` : trop petite pour un appareil modeste. */
  maillages: Mesh[]
  /** Le disque du soleil ou de la lune : il recule avec le ciel (`ciel` : l'échelle de la voûte). */
  eloigner: (ciel: number) => void
  reperes: { niveau: string; point: Vector3 }[]
  /** Met chaque objet là où la vie du pays dit qu'il est ; à appeler après avoir changé les voyageurs. */
  placer: () => void
  animer: (dt: number) => void
  /** Les nuages, le lointain et l'astre du ciel passent du jour à la nuit, ou l'inverse. Les matières communes s'éclairent ailleurs. */
  definirNuit: (nuit: boolean) => void
}

/** Du repère des formes à celui de la scène. */
const vers = ([x, y, z]: V3): Vector3 => auSol(x, -z, y)
/** Un angle autour de la verticale, en radians. */
const tour = (angle: number) => tourner((angle * 180) / Math.PI)
/** La distance du soleil et de la lune, juste devant la voûte du ciel (1200 à l'échelle 1), et leur étendue d'autrefois. */
const LOIN_DANS_LE_CIEL = 1000
const NUAGE_NUIT = '#5d6c94'

/** Les trois matières de peinture du pays. Mat pour l'herbe et les murs ; les jouets gardent leur vernis. */
export const PEINT = { decor: 'mat', jouet: 'laque' } as const

/**
 * La teinte du lointain. L'herbe dessinée du pré est plus sombre et moins vive que des collines unies : elles
 * suivent, pour rester au fond. Le jour, elles grisent un peu, comme dans la brume ; la nuit, elles s'éteignent.
 */
export function estomper(c: Color3, nuit: boolean): Color3 {
  if (nuit) return c.scale(0.55)
  const gris = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722
  return Color3.Lerp(c, new Color3(gris, gris, gris), 0.28)
}

export function creerPaysage(scene: Scene, o: OptionsPaysage): Paysage {
  const milieu: V3 = [o.centre.x, 0, -o.centre.y]
  const vie = donnerVie(o.decor, milieu, o.taille, o.calme)
  const { instant } = vie
  const maillages: Mesh[] = []
  const nuages = new Map<PBRMaterial, string>()
  const lointains: { mesh: Mesh; teintes: string[] }[] = []

  const matiereDe = (lot: Lot, genre: 'mat' | 'laque', deQuai: boolean): Material => {
    const { matiere } = lot
    if (!matiere) return peinture(scene, '#ffffff', { genre, train: deQuai })
    if (matiere.sorte === 'nuage') {
      const m = peinture(scene, matiere.couleur, { genre: 'nuage' })
      m.fogEnabled = false
      nuages.set(m, matiere.couleur)
      return m
    }
    return peinture(scene, matiere.couleur, { genre: matiere.sorte === 'eau' ? 'eau' : 'vitre' })
  }
  /** Des solides réunis en un objet par matière. `quai` : les voyageurs, que leur lampe éclaire la nuit. */
  const montrer = (nom: string, solides: Solide[], parent: TransformNode | null, { genre = PEINT.decor as 'mat' | 'laque', quai = false, menu = false, loin = false } = {}): void => {
    for (const lot of reunir(solides)) {
      const m = peindre(scene, nom, lot, matiereDe(lot, genre, quai), { placer: versDroite, teintes: lot.matiere === null })
      if (loin && !lot.matiere) lointains.push({ mesh: m, teintes: lot.teintes })
      m.metadata = { ombre: lot.ombre, menu }
      m.parent = parent
      if (!parent) m.freezeWorldMatrix()
      maillages.push(m)
    }
  }
  const noeud = (nom: string, parent: TransformNode | null = null, lieu: V3 = [0, 0, 0], angle = 0) => {
    const n = new TransformNode(nom, scene)
    n.parent = parent
    n.position.copyFrom(vers(lieu))
    n.rotation.y = tour(angle)
    return n
  }

  const fixe: Solide[] = []
  const troupeau: Solide[] = []
  let betes: TransformNode | null = null
  const ailes: TransformNode[] = []
  const canards: TransformNode[] = []
  let voyageurs: TransformNode[] = []
  let signal: TransformNode | null = null
  for (const d of o.decor) {
    const forme = formes.construireDecor(d)
    const { lieu, tour: angle } = formes.placeDe(d)
    fixe.push(...poser(forme.fixe, lieu, angle))
    troupeau.push(...poser(forme.vache, lieu, angle))
    for (const c of forme.canards) {
      const n = noeud('canard')
      montrer('canard', c.forme, n)
      canards.push(n)
    }
    if (forme.betes.length > 0) {
      const pre = noeud('ferme', null, lieu, angle)
      betes = noeud('betes', pre)
      montrer('betes', forme.betes, betes)
    }
    if (forme.ailes.length > 0) {
      const n = noeud('ailes', noeud('moulin', null, lieu, angle), formes.MOYEU)
      // Elles tournent sans cesse : leur ombre se referait à chaque image.
      montrer('ailes', forme.ailes, n, { menu: true })
      ailes.push(n)
    }
    if (d.genre === 'gare') {
      const quai = noeud('quai', null, lieu, angle)
      voyageurs = formes.ATTENTE.map((_, i) => {
        const n = noeud('voyageur', quai)
        montrer('voyageur', formes.voyageur(i), n, { genre: 'laque', quai: true })
        return n
      })
      signal = noeud('signal', quai)
      montrer('signal', formes.fleche(), signal, { genre: 'laque', quai: true, menu: true })
    }
  }
  montrer('decors', fixe, null)
  // Les vaches posées à la main : un seul objet, quel que soit leur nombre.
  const vaches = noeud('vaches')
  montrer('vaches', troupeau, vaches)
  montrer('lointain', poser(formes.lointain(o.taille), milieu), null, { loin: true })
  montrer('jouets', o.jouets.flatMap((j) => jouet(j)), null, { genre: PEINT.jouet })
  const ronde = noeud('ronde', null, milieu)
  montrer('nuages', formes.nuages(o.taille), ronde)
  const ballon = noeud('ballon')
  montrer('ballon', formes.ballon(o.taille), ballon)
  const avion = noeud('avion')
  montrer('avion', formes.avion(o.taille), avion)

  // Le soleil ou la lune : un disque de lumière, toujours au fond du ciel, où que soit l'œil.
  let disque: Mesh | null = null
  const definirNuit = (nuit: boolean) => {
    for (const [m, couleur] of nuages) {
      m.albedoColor = lineaire(nuit ? NUAGE_NUIT : couleur)
      // Un nuage laisse passer la lumière : sans cela, son ventre prend le vert du pré, et le noir de la nuit.
      m.emissiveColor = lineaire(nuit ? NUAGE_NUIT : '#dfe9f5').scale(nuit ? 0.35 : 0.6)
      m.directIntensity = m.environmentIntensity = nuit ? 1 : 0.5
    }
    for (const { mesh, teintes } of lointains) reteindre(mesh, teintes, (c) => estomper(c, nuit))
    const forme = formes.astre(nuit ? 'lune' : 'soleil', 1)
    const neuf = peindre(scene, 'astre', reunir([forme])[0]!, unie(scene, forme.matiere.couleur), { echelle: LOIN_DANS_LE_CIEL / 6, placer: versDroite, teintes: false })
    neuf.receiveShadows = false
    neuf.infiniteDistance = true
    if (disque) neuf.scaling.copyFrom(disque.scaling)
    disque?.dispose()
    disque = neuf
  }
  definirNuit(o.nuit)

  const placer = () => {
    if (betes) betes.position.y = instant.betes * U
    vaches.position.y = instant.vaches * U
    for (const a of ailes) a.rotation.z = instant.ailes
    canards.forEach((n, i) => {
      n.position.copyFrom(vers(instant.canards[i]!.lieu))
      n.rotation.y = tour(instant.canards[i]!.tour)
    })
    voyageurs.forEach((n, i) => {
      const { visible, lieu, taille } = instant.voyageurs[i]!
      n.setEnabled(visible)
      n.position.copyFrom(vers(lieu))
      n.scaling.setAll(taille)
    })
    if (signal) {
      signal.setEnabled(instant.signal.visible)
      signal.position.copyFrom(vers(instant.signal.lieu))
    }
    ronde.rotation.y = tour(instant.nuages)
    ballon.position.copyFrom(vers(instant.ballon))
    avion.position.copyFrom(vers(instant.avion.lieu))
    avion.rotation.y = tour(instant.avion.tour)
  }
  placer()

  let temps = 0
  return {
    vie,
    maillages,
    eloigner: (ciel) => disque?.scaling.setAll(ciel),
    reperes: [...formes.reperesDuPays(o.decor), ...reperesDesJouets(o.jouets)].map(({ niveau, point }) => ({ niveau, point: vers(point) })),
    placer,
    definirNuit,
    animer(dt) {
      if (o.calme) return
      temps += dt
      vie.animer(temps, dt)
      placer()
    },
  }
}
