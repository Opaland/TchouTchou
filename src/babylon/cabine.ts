/**
 * « Dans la locomotive » de la nouvelle vue : l'œil à la place du conducteur, le cadre de bois de sa cabine autour de
 * l'image, et la tête qui se tourne vers le quai quand des voyageurs montent. Les mêmes réglages que la vue de
 * toujours (`trois/scene.ts`), qui sert de référence.
 */
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import { VITESSES } from '../domaine/conduite'
import { aQuai } from '../domaine/gare'
import type { ModeleLoco } from '../domaine/locomotives'
import { CHAMP } from '../domaine/vue-douce'
import { auSol, U } from '../jeu/rendu/outils'
import { CAPOT, OEIL } from './poste'
import type { Train } from './train'

/** La durée du coup d'œil vers le quai, combien de temps on y reste, en secondes, et à combien de millimètres de l'arrêt il commence. */
const DUREE = 0.6
export const REGARD = 2.5
const TETE_TOURNEE = 70
/** De combien l'œil s'écarte du quai et monte, en millimètres. */
const RECUL_REGARD = 85
const HAUTEUR_REGARD = 75
/** La part du bas de l'image où monte le capot : debout, les commandes en couvrent près de trois dixièmes. */
const CAPOT_DEBOUT = 0.38
const CAPOT_COUCHE = 0.3
/** La part de l'image au-dessus de l'horizon, comme un écart à son milieu : debout, un peu plus de ciel caché, un peu plus de capot. */
const HORIZON_DEBOUT = 0.44
const HORIZON_COUCHE = 1 / 3
/** La part de sa fenêtre où le conducteur de la vapeur se penche, téléphone debout. */
const PENCHE_DEBOUT = 0.7

export interface RegardQuai {
  /** Secondes pendant lesquelles on regarde encore le quai. */
  aVoir: number
  /** De 0, on regarde la voie, à 1, on regarde le quai. */
  part: number
  montes: number
  vitesse: number
}

/** Ce que la tête du conducteur fait après `dt` secondes. `ecart` : du train à l'arrêt du quai, `null` sans gare. */
export function regardDuQuai(avant: RegardQuai, s: { dt: number; ecart: number | null; vitesse: number; montes: number; attendent: number }): RegardQuai {
  const repart = s.vitesse > avant.vitesse + 0.01
  let aVoir = repart ? 0 : Math.max(0, avant.aVoir - s.dt)
  if (s.montes > avant.montes) aVoir = REGARD
  const vient = s.ecart !== null && s.attendent > 0 && s.vitesse < avant.vitesse && s.ecart > -TETE_TOURNEE && aQuai(s.ecart)
  const vers = aVoir > 0 || vient ? 1 : 0
  const part = avant.part + Math.sign(vers - avant.part) * Math.min(Math.abs(vers - avant.part), s.dt / DUREE)
  return { aVoir, part, montes: s.montes, vitesse: s.vitesse }
}

type Point = [x: number, y: number]

/** Une découpe plate face à l'œil, faite de triangles colorés, sans lumière : elle garde ses teintes de bois quel que soit le soleil. */
function plat(scene: Scene, nom: string, matiere: StandardMaterial, dessin: (triangle: (couleur: string, ...points: Point[]) => void) => void): Mesh {
  const positions: number[] = []
  const teintes: number[] = []
  let couche = 0
  dessin((couleur, ...points) => {
    const c = Color3.FromHexString(couleur)
    // Chaque triangle passe un rien devant le précédent : à plat l'un sur l'autre, ils se disputeraient les points.
    couche -= 2e-4
    for (const [x, y] of points) {
      positions.push(x, y, couche)
      teintes.push(c.r, c.g, c.b, 1)
    }
  })
  const data = new VertexData()
  Object.assign(data, { positions, colors: teintes, indices: positions.filter((_, i) => i % 3 === 0).map((_, i) => i) })
  const mesh = new Mesh(nom, scene)
  data.applyToMesh(mesh)
  mesh.material = matiere
  mesh.isPickable = false
  // Toujours devant : rien du paysage ne le traverse.
  mesh.renderingGroupId = 1
  mesh.metadata = { ombre: false }
  mesh.alwaysSelectAsActiveMesh = true
  return mesh
}

/** Un rond de `pans` côtés autour de ce point. */
const rond = (triangle: (couleur: string, ...points: Point[]) => void, couleur: string, [x, y]: Point, rayon: number, pans: number) => {
  const bord = (i: number): Point => [x + rayon * Math.cos((i * 2 * Math.PI) / pans), y + rayon * Math.sin((i * 2 * Math.PI) / pans)]
  for (let i = 0; i < pans; i++) triangle(couleur, [x, y], bord(i), bord(i + 1))
}

/** Le cadran de vitesse, de rayon 1 : un tour de laiton, un fond crème et ses graduations. */
const cadran = (scene: Scene, m: StandardMaterial) =>
  plat(scene, 'cadran-de-cabine', m, (triangle) => {
    rond(triangle, '#8a5a2b', [0, 0], 1, 20)
    rond(triangle, '#f0c35a', [0, 0], 0.88, 20)
    rond(triangle, '#fff6e2', [0, 0], 0.74, 20)
    for (let i = 0; i <= 6; i++) rond(triangle, '#5a3a1a', [0.58 * Math.sin(((i - 3) * Math.PI) / 4.5), 0.58 * Math.cos(((i - 3) * Math.PI) / 4.5)], 0.06, 6)
  })

/** L'aiguille, dressée vers midi, et son pivot. */
const aiguille = (scene: Scene, m: StandardMaterial) =>
  plat(scene, 'aiguille-de-cabine', m, (triangle) => {
    triangle('#c2334d', [-0.08, -0.14], [0.08, -0.14], [0, 0.66])
    rond(triangle, '#5a3a1a', [0, 0], 0.13, 8)
  })

/** Le rayon du cadran, en demi-hauteurs d'image. */
const CADRAN = 0.115

/** Le cadre de la cabine, dans un carré de -1 à 1 : le linteau et ses angles arrondis, deux montants, un rebord ; leurs vis. */
const cadre = (scene: Scene, m: StandardMaterial) => plat(scene, 'cadre-de-cabine', m, (triangle) => {
  const pave = (couleur: string, x0: number, x1: number, y0: number, y1: number) => {
    triangle(couleur, [x0, y0], [x1, y0], [x1, y1])
    triangle(couleur, [x0, y0], [x1, y1], [x0, y1])
  }
  const [bois, clair, veine, laiton] = ['#c08c52', '#dcb47a', '#9c6a36', '#f0c35a']
  // Le linteau, les montants, le rebord : chacun avec son chant clair et deux veines.
  pave(bois, -1.02, 1.02, 0.9, 1.02)
  pave(clair, -0.93, 0.93, 0.885, 0.9)
  pave(veine, -0.7, -0.1, 0.945, 0.952)
  pave(veine, 0.15, 0.8, 0.97, 0.976)
  pave(bois, -1.02, 1.02, -1.02, -0.93)
  pave(clair, -0.93, 0.93, -0.93, -0.915)
  for (const c of [-1, 1]) {
    const de = (a: number, b: number): [number, number] => (c < 0 ? [-b, -a] : [a, b])
    pave(bois, ...de(0.93, 1.02), -0.93, 0.9)
    pave(clair, ...de(0.915, 0.93), -0.915, 0.885)
    pave(veine, ...de(0.964, 0.969), -0.5, 0.4)
    // L'angle arrondi, en haut : un quart de rond creusé entre le montant et le linteau.
    const coin = (a: number): [number, number] => [c * (0.84 + 0.09 * Math.sin(a)), 0.805 + 0.085 * Math.cos(a)]
    for (let i = 0; i < 6; i++) triangle(bois, [c * 0.93, 0.89], coin((i * Math.PI) / 12), coin(((i + 1) * Math.PI) / 12))
    // Les vis de laiton.
    for (const y of [0.945, -0.96]) {
      const rond = (i: number): [number, number] => [c * 0.962 + 0.014 * Math.cos((i * Math.PI) / 4), y + 0.011 * Math.sin((i * Math.PI) / 4)]
      for (let i = 0; i < 8; i++) triangle(laiton, [c * 0.962, y], rond(i), rond(i + 1))
    }
  }
})

/** À quelle distance de l'œil se pose le cadre, en unités de la scène. */
const DISTANCE = 1

export interface Cabine {
  camera: FreeCamera
  /** Où tombe l'horizon, de 0 (en haut de l'image) à 1. */
  readonly horizon: number
  /** De 0, on regarde la voie, à 1, le quai. */
  readonly coupOeil: number
  readonly douce: boolean
  definirDouce: (douce: boolean) => void
  definirNuit: (nuit: boolean) => void
  montrer: (vrai: boolean) => void
  /** Après que le train a avancé. */
  placer: (dt: number, quai?: { point: Vector3; ecart: number; montes: number; attendent: number } | null) => void
}

export function creerCabine(scene: Scene, train: Train, modele: ModeleLoco, { aspect, calme = false }: { aspect: () => number; calme?: boolean }): Cabine {
  const camera = new FreeCamera('cabine', Vector3.Zero(), scene, false)
  camera.minZ = 0.5
  const peint = new StandardMaterial('cabine', scene)
  peint.disableLighting = true
  peint.emissiveColor = Color3.White()
  peint.backFaceCulling = false
  peint.fogEnabled = false
  const bois = cadre(scene, peint)
  const compteur = cadran(scene, peint)
  const fleche = aiguille(scene, peint)
  const poste = [bois, compteur, fleche]
  for (const m of poste) {
    m.parent = camera
    m.position.z = DISTANCE
  }
  // L'aiguille passe devant son cadran.
  fleche.position.z = DISTANCE * 0.98
  const [ox, oy, oz] = OEIL[modele]
  let douce = false
  let horizon = 1 / 3
  let cote = 1
  let penche = 1
  let regard: RegardQuai = { aVoir: 0, part: 0, montes: 0, vitesse: 0 }

  return {
    camera,
    get horizon() {
      return horizon
    },
    get coupOeil() {
      return regard.part
    },
    get douce() {
      return douce
    },
    definirDouce: (d) => {
      douce = d
    },
    definirNuit: (nuit) => {
      peint.emissiveColor = nuit ? new Color3(0.3, 0.32, 0.45) : Color3.White()
    },
    montrer: (vrai) => poste.forEach((m) => m.setEnabled(vrai)),
    placer: (dt, quai = null) => {
      camera.fov = ((douce ? CHAMP.douce : CHAMP.ordinaire) * Math.PI) / 180
      const loco = train.vehicules[0]!
      const monde = loco.racine.computeWorldMatrix(true)
      const sens = (v: Vector3) => Vector3.TransformNormal(v, monde).normalize()
      // La vapeur se conduit penché à la fenêtre, du côté de la courbe : la cheminée ne bouche pas la vue.
      const virage = train.parcours.courbure(train.distance + 70, 40)
      if (Math.abs(virage) > 0.002) cote = virage > 0 ? 1 : -1
      // En vue douce, il change de fenêtre en quatre secondes, sans se jeter de l'autre côté.
      penche += douce ? Math.sign(cote - penche) * Math.min(Math.abs(cote - penche), dt * 0.5) : (cote - penche) * Math.min(1, dt * 4)
      // Debout, l'image est étroite : penché de tout son long, il ne verrait plus rien de sa locomotive.
      const x = ox * penche * (aspect() < 1 ? PENCHE_DEBOUT : 1)
      // L'œil saute avec la caisse : resté en bas, il passerait au travers du toit.
      const saut = douce ? 0 : loco.caisse.position.y / U
      const oeil = Vector3.TransformCoordinates(new Vector3(oz * U, (oy + saut) * U, x * U), monde)
      const p = train.parcours.position(train.distance + 230)
      const gauche = sens(new Vector3(0, 0, 1))
      const devant = auSol(p.x, p.y, p.z).addInPlace(gauche.scale(x * U))
      const recul = Math.hypot(devant.x - oeil.x, devant.z - oeil.z)
      const demi = Math.tan(camera.fov / 2)
      const debout = aspect() < 1
      // Dans une rampe on ne suit la pente qu'à moitié : sinon le ciel ou le sol mange l'image.
      const hauteur = oeil.y + (devant.y + oy * U - oeil.y) * 0.4
      let pique = Math.atan2(oeil.y - hauteur + recul * demi * (debout ? HORIZON_DEBOUT : HORIZON_COUCHE), recul)
      // Le capot ne prend pas plus que sa part : en montée, le regard se relève avec le nez de la locomotive.
      const part = debout ? CAPOT_DEBOUT : CAPOT_COUCHE
      const capot = (CAPOT[modele] * Math.PI) / 180
      pique = Math.min(pique, -Math.asin(sens(new Vector3(1, 0, 0)).y) + capot - Math.atan((1 - 2 * part) * demi))
      // En vue douce, comme sur une voie à plat, même dans une rampe : l'horizon ne monte ni ne descend.
      if (douce) pique = Math.min(Math.atan(demi * (debout ? HORIZON_DEBOUT : HORIZON_COUCHE)), capot - Math.atan((1 - 2 * (part - 0.03)) * demi))
      const cible = new Vector3(devant.x, oeil.y - recul * Math.tan(pique), devant.z)
      horizon = 0.5 - Math.tan(pique) / demi / 2

      // Mouvements réduits ou vue douce, on ne tourne pas la tête de quelqu'un à sa place.
      regard = regardDuQuai(regard, { dt, ecart: quai?.ecart ?? null, vitesse: train.vitesse, montes: quai?.montes ?? 0, attendent: quai?.attendent ?? 0 })
      camera.position.copyFrom(oeil)
      const part2 = regard.part * regard.part * (3 - 2 * regard.part)
      if (quai && !calme && !douce && part2 > 0) {
        // Téléphone debout, l'image est étroite : il recule davantage, pour voir le train à quai et pas la seule locomotive.
        const large = 1 + Math.max(0, 1 - aspect()) * 2.6
        // De son siège il aurait les voyageurs contre la vitre : il se lève et recule, pour les voir par-dessus le toit.
        const recule = oeil.subtract(quai.point)
        recule.y = 0
        camera.position.addInPlace(recule.normalize().scale(RECUL_REGARD * U * large * part2))
        camera.position.y += HAUTEUR_REGARD * U * large * part2
        Vector3.LerpToRef(cible, quai.point, part2, cible)
      }
      camera.setTarget(cible)
      bois.scaling.set(DISTANCE * demi * aspect(), DISTANCE * demi, 1)
      const r = DISTANCE * demi * CADRAN
      compteur.position.set(DISTANCE * demi * aspect() - r * 1.7, -DISTANCE * demi + r * 1.75, DISTANCE)
      fleche.position.set(compteur.position.x * 0.98, compteur.position.y * 0.98, DISTANCE * 0.98)
      compteur.scaling.setAll(r)
      fleche.scaling.setAll(r * 0.98)
      fleche.rotation.z = ((1 - (2 * Math.min(1, train.vitesse / VITESSES.vite))) * 2 * Math.PI) / 3
      // Parti voir le quai, il n'est plus derrière sa vitre.
      for (const m of poste) m.visibility = 1 - part2
    },
  }
}
