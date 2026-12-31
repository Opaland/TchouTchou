/**
 * La nature autour du circuit, pour la nouvelle vue en relief (issue 652) : la prairie et ses taches, l'herbe et les
 * fleurs qui plient sous le vent, l'eau qui se ride, un lac, la forêt et les crêtes du fond, des papillons et des
 * oiseaux. Tout est dessiné par le code. Les mouvements sont calculés par la carte graphique : une seule horloge à
 * avancer, qui ne bouge pas quand les mouvements sont réduits. Millimètres ; `semer` et `placerLeLac` parlent le plan.
 */
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { creerAlea } from '../domaine/alea'
import { avancerPartiel, echantillonner, emprise, tracer, type Catalogue, type Circuit } from '../domaine/circuit'
import type { Jouet } from '../domaine/coffret'
import type { Decor, GenreDecor } from '../domaine/decor'
import { peinture, U } from '../jeu/rendu/outils'
import { EAU } from './decors'
import { peindre, reteindre, versDroite } from './peindre'
import type { V3 } from './solides'

interface Point2 {
  x: number
  y: number
}

/** Une touffe d'herbe ou une fleur, sur le plan. */
export interface Brin extends Point2 {
  genre: 'herbe' | 'fleur'
  taille: number
  cap: number
  teinte: string
}

const HERBES = ['#57a84c', '#69b955', '#86c25a', '#4d9a48']
const PETALES = ['#ffffff', '#ffd54a', '#f48fb1', '#b48be8', '#ff8a65']
/** Le quai et l'enclos débordent du rond qu'ils annoncent. */
const DEBORDE: Partial<Record<GenreDecor, number>> = { gare: 90, ferme: 86 }

/** Le lac, derrière le circuit, plus loin que tout ce qui est posé. */
export function placerLeLac(c: Circuit, cat: Catalogue, largeur: number, centre: Point2, taille: number, poses: readonly (Point2 & { rayon: number })[] = []): Point2 & { rayon: number } {
  const rayon = Math.max(110, Math.min(220, taille * 0.18))
  const lac = { x: centre.x - taille * 0.45, y: emprise(c, cat, largeur).maxY + 270 + rayon, rayon }
  while (poses.some((p) => Math.hypot(p.x - lac.x, p.y - lac.y) <= lac.rayon + p.rayon + 30)) lac.y += 40
  return lac
}

/** Où poussent l'herbe et les fleurs : par touffes, hors de la voie, des décors, des jouets et du lac. */
export function semer(c: Circuit, cat: Catalogue, largeur: number, decor: readonly Decor[], jouets: readonly Jouet[], centre: Point2, taille: number): Brin[] {
  const hasard = creerAlea(652)
  const voie = echantillonner(c, cat, 12)
  const { poses } = tracer(c, cat)
  // Passage à niveau, aiguillage, arcs : ce qui dépasse du rail reste dégagé.
  const habits = c.elements.flatMap((el, i) => {
    const piece = cat.get(el.piece)
    if (!piece?.habit) return []
    const m = avancerPartiel(poses[i]!, el, cat, 0.5)
    return [{ x: m.x, y: m.y, rayon: (piece.longueur ?? 0) * 0.75 + 8 }]
  })
  const lac = placerLeLac(c, cat, largeur, centre, taille, [...decor, ...jouets])
  const pris = [...decor.map((d) => ({ x: d.x, y: d.y, rayon: (DEBORDE[d.genre] ?? d.rayon) + 6 })), ...jouets.map((j) => ({ x: j.x, y: j.y, rayon: j.rayon + 4 })), ...habits, { ...lac, rayon: lac.rayon + 25 }]
  const libre = (x: number, y: number) => pris.every((p) => Math.hypot(p.x - x, p.y - y) > p.rayon) && voie.every((p) => Math.hypot(p.x - x, p.y - y) > largeur / 2 + 14)

  const semer = (genre: Brin['genre'], combien: number, parTouffe: number, ecart: number): Brin[] => {
    const l: Brin[] = []
    for (let essai = 0; essai < combien * 4 && l.length < combien; essai++) {
      const a = hasard() * Math.PI * 2
      const r = Math.sqrt(hasard()) * taille * 1.05
      const [cx, cy] = [centre.x + Math.cos(a) * r, centre.y + Math.sin(a) * r]
      const teinte = genre === 'fleur' ? PETALES[Math.floor(hasard() * PETALES.length)]! : HERBES[Math.floor(hasard() * HERBES.length)]!
      for (let k = 0; k < parTouffe && l.length < combien; k++) {
        const [x, y] = [cx + (hasard() - 0.5) * ecart, cy + (hasard() - 0.5) * ecart]
        if (libre(x, y)) l.push({ genre, x, y, taille: 0.75 + hasard() * 0.6, cap: hasard() * Math.PI * 2, teinte })
      }
    }
    return l
  }
  return [...semer('herbe', 230, 4, 46), ...semer('fleur', 60, 5, 60)]
}

/** Des triangles peints, chaque sommet avec ce que son mouvement demande. */
function ebauche() {
  const lot = { positions: [] as number[], normales: [] as number[], teintes: [] as string[] }
  const extra: number[] = []
  const triangle = (teinte: string, sommets: [V3, V3, V3], normales: [V3, V3, V3], mouvement: number[][] = []) => {
    lot.positions.push(...sommets.flat())
    lot.normales.push(...normales.flat())
    lot.teintes.push(teinte)
    extra.push(...mouvement.flat())
  }
  return { lot, extra, triangle }
}

const HAUT: [V3, V3, V3] = [[0, 1, 0], [0, 1, 0], [0, 1, 0]]

/** Trois brins par touffe, une tige et deux pétales en losange par fleur. Le second nombre du sommet : ce qu'il plie. */
function vegetation(brins: readonly Brin[]) {
  const e = ebauche()
  for (const b of brins) {
    const pied: V3 = [b.x, 0, -b.y]
    const phase = (b.x * 0.021 + b.y * 0.013) % (Math.PI * 2)
    const sur = (a: number, r: number, h: number): V3 => [pied[0] + Math.cos(a) * r, h, pied[2] + Math.sin(a) * r]
    const [ferme, bout] = [[phase, 0], [phase, 1]]
    if (b.genre === 'herbe') {
      for (let k = 0; k < 3; k++) {
        const a = b.cap + (k * Math.PI * 2) / 3
        const h = (k === 0 ? 17 : 12) * b.taille
        e.triangle(b.teinte, [sur(a + 1.57, 2.4 * b.taille, 0), sur(a - 1.57, 2.4 * b.taille, 0), sur(a, 6 * b.taille, h)], HAUT, [ferme, ferme, bout])
      }
      continue
    }
    const h = 13 * b.taille
    const tige = sur(0, 0, h)
    e.triangle('#4d9a48', [sur(b.cap, 1.2, 0), sur(b.cap + Math.PI, 1.2, 0), tige], HAUT, [ferme, ferme, bout])
    const r = 4.6 * b.taille
    const petale = (a: number) => sur(b.cap + a, r, h + 0.6)
    e.triangle(b.teinte, [petale(0), petale(Math.PI / 2), petale(Math.PI)], HAUT, [bout, bout, bout])
    e.triangle(b.teinte, [petale(Math.PI), petale(-Math.PI / 2), petale(0)], HAUT, [bout, bout, bout])
  }
  return e
}

/** Les sapins du fond, leurs deux crêtes, et le lac avec sa rive. */
function horizon(centre: Point2, taille: number, lac: Point2 & { rayon: number }) {
  const e = ebauche()
  const hasard = creerAlea(216)
  const [cx, cz] = [centre.x, -centre.y]
  const rond = (x: number, z: number, a: number, r: number, h: number): V3 => [x + Math.cos(a) * r, h, z + Math.sin(a) * r]
  // Sapins en bouquets, derrière et sur les côtés : jamais devant l'œil à l'ouverture (angles comptés sur le plan).
  let sapins = 0
  for (let essai = 0; sapins < 110 && essai < 400; essai++) {
    const a = -0.5 + hasard() * (Math.PI + 1)
    const r = taille * (1.25 + hasard() * 0.6)
    const [bx, by] = [centre.x + Math.cos(a) * r, centre.y + Math.sin(a) * r]
    for (let k = 0; k < 7 && sapins < 110; k++) {
      const [x, y] = [bx + (hasard() - 0.5) * 190, by + (hasard() - 0.5) * 190]
      if (Math.hypot(x - lac.x, y - lac.y) < lac.rayon + 60) continue
      const h = 65 + hasard() * 75
      const teinte = ['#2f7d4a', '#3b8f55', '#27693f', '#4a9a52'][Math.floor(hasard() * 4)]!
      const sommet: V3 = [x, h, -y]
      for (let i = 0; i < 5; i++) {
        const [u, v] = [(i * Math.PI * 2) / 5, ((i + 1) * Math.PI * 2) / 5]
        const n = (q: number): V3 => [Math.cos(q) * 0.83, 0.55, Math.sin(q) * 0.83]
        e.triangle(teinte, [rond(x, -y, v, h * 0.3, 0), rond(x, -y, u, h * 0.3, 0), sommet], [n(v), n(u), n((u + v) / 2)])
      }
      sapins++
    }
  }
  // Les crêtes : un ruban tourné vers le dedans, plus bleu et plus pâle au second rang.
  const PANS = 40
  for (const [rayon, bas, haut, teinte, decalage] of [[3.35, 0.09, 0.14, '#5f9478', 0], [3.75, 0.2, 0.2, '#8fb0bd', 0.5]] as const) {
    const hauteurs = Array.from({ length: PANS }, (_, i) => taille * (bas + haut * (0.5 + 0.3 * Math.sin(i * 0.93 + decalage * 7) + 0.2 * hasard())))
    for (let i = 0; i < PANS; i++) {
      const j = (i + 1) % PANS
      const angle = (k: number) => ((k + decalage) * Math.PI * 2) / PANS
      const pied = (k: number) => rond(cx, cz, angle(k), taille * rayon, 0)
      const cime = (k: number) => rond(cx, cz, angle(k), taille * rayon, hauteurs[k]!)
      const n = (k: number): V3 => [-Math.cos(angle(k)) * 0.6, 0.8, -Math.sin(angle(k)) * 0.6]
      e.triangle(teinte, [pied(i), pied(j), cime(j)], [n(i), n(j), n(j)])
      e.triangle(teinte, [pied(i), cime(j), cime(i)], [n(i), n(j), n(i)])
    }
  }
  // La rive de sable du lac : un anneau irrégulier, juste au-dessus du pré.
  const bord = bordDuLac(lac)
  for (let i = 0; i < bord.length; i++) {
    const [a, b] = [bord[i]!, bord[(i + 1) % bord.length]!]
    const dehors = (p: V3): V3 => [lac.x + (p[0] - lac.x) * 1.14, 0.3, -lac.y + (p[2] + lac.y) * 1.14]
    e.triangle('#d9c79a', [a, dehors(b), dehors(a)], HAUT)
    e.triangle('#d9c79a', [a, b, dehors(b)], HAUT)
  }
  return e
}

function bordDuLac(lac: Point2 & { rayon: number }): V3[] {
  return Array.from({ length: 24 }, (_, i) => {
    const a = (i * Math.PI) / 12
    const r = lac.rayon * (1 + 0.16 * Math.sin(3 * a + 1) + 0.07 * Math.sin(7 * a))
    return [lac.x + Math.cos(a) * r * 1.35, 0.6, -lac.y + Math.sin(a) * r * 0.8]
  })
}

/** Papillons près des fleurs, oiseaux haut dans le ciel. Par sommet : déphasage, battement, rayon du tour (cm), vitesse. */
function vols(brins: readonly Brin[], centre: Point2, taille: number) {
  const e = ebauche()
  const aile = (teinte: string, corps: V3, envergure: number, mouvement: (bat: number) => number[]) => {
    const [x, y, z] = corps
    for (const cote of [-1, 1]) {
      e.triangle(teinte, [[x + envergure * 0.35, y, z], [x - envergure * 0.35, y, z], [x - envergure * 0.15, y, z + cote * envergure]], HAUT, [mouvement(0), mouvement(0), mouvement(envergure * U * 0.8)])
    }
  }
  const fleurs = brins.filter((b) => b.genre === 'fleur')
  for (let i = 0; i < 7 && fleurs.length > 0; i++) {
    const f = fleurs[Math.floor((i * fleurs.length) / 7)]!
    aile(['#ffb300', '#ff7043', '#ffffff', '#7e57c2'][i % 4]!, [f.x, 30 + (i % 3) * 9, -f.y], 8, (bat) => [i * 1.7, bat, 4 + (i % 3) * 1.5, 0.9 + (i % 2) * 0.4])
  }
  for (let i = 0; i < 4; i++) {
    aile('#3d4a57', [centre.x + i * 34, taille * 0.55 + i * 12, -centre.y - i * 26], 17, (bat) => [i * 0.22, bat * 0.6, taille * U * (0.75 + i * 0.03), 0.16])
  }
  return e
}

/** Ce qu'un ajout au calcul de Babylon demande toujours, avec son horloge. */
abstract class Ajout extends MaterialPluginBase {
  constructor(
    m: PBRMaterial,
    nom: string,
    protected readonly horloge: { t: number },
    private readonly attribut?: string,
  ) {
    super(m, nom, 210, { [nom.toUpperCase()]: false })
    this._enable(true)
  }
  override getClassName() {
    return this.name
  }
  override prepareDefines(defines: MaterialDefines) {
    ;(defines as unknown as Record<string, boolean>)[this.name.toUpperCase()] = true
  }
  override getAttributes(attributs: string[]) {
    if (this.attribut) attributs.push(this.attribut)
  }
  override getUniforms() {
    const u = `temps${this.name}`
    return { ubo: [{ name: u, size: 1, type: 'float' }], vertex: `uniform float ${u};`, fragment: `uniform float ${u};` }
  }
  override bindForSubMesh(ubo: UniformBuffer) {
    ubo.updateFloat(`temps${this.name}`, this.horloge.t)
  }
}

/** Le vent : le bout des brins se penche, par vagues qui courent sur le pré. */
class Vent extends Ajout {
  override getCustomCode(type: string) {
    if (type !== 'vertex') return null
    return {
      CUSTOM_VERTEX_DEFINITIONS: 'attribute vec2 vent;',
      CUSTOM_VERTEX_UPDATE_POSITION: `
        float rafale = sin(tempsVent * 1.9 - positionUpdated.x * 0.09 - positionUpdated.z * 0.05) + 0.4 * sin(tempsVent * 3.7 + vent.x);
        positionUpdated.x += rafale * 0.45 * vent.y;
        positionUpdated.z += rafale * 0.18 * vent.y;
      `,
    }
  }
}

/** Les vols : chacun tourne autour de son point, et ses ailes battent. */
class Vols extends Ajout {
  override getCustomCode(type: string) {
    if (type !== 'vertex') return null
    return {
      CUSTOM_VERTEX_DEFINITIONS: 'attribute vec4 vol;',
      CUSTOM_VERTEX_UPDATE_POSITION: `
        float tourVol = tempsVols * vol.w + vol.x;
        positionUpdated.x += cos(tourVol) * vol.z;
        positionUpdated.z += sin(tourVol * 1.3) * vol.z * 0.8;
        positionUpdated.y += vol.y * sin(tempsVols * (vol.w > 0.5 ? 13.0 : 5.0) + vol.x * 3.0) + sin(tourVol * 2.3) * 0.6;
      `,
    }
  }
}

/** Les rides : l'eau n'est plus un disque d'une seule teinte, des vaguelettes claires y courent. */
class Rides extends Ajout {
  override getCustomCode(type: string) {
    if (type !== 'fragment') return null
    return {
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
        vec2 q = vPositionW.xz;
        float v1 = sin(q.x * 1.9 + q.y * 0.7 + tempsRides * 2.1 + sin(q.y * 0.8) * 1.5);
        float v2 = sin(q.y * 2.6 - q.x * 0.9 - tempsRides * 1.6 + sin(q.x * 0.6) * 1.8);
        normalW = normalize(normalW + vec3(v1 * 0.14, 0.0, v2 * 0.14));
        surfaceAlbedo = mix(surfaceAlbedo * (0.88 + 0.12 * v1 * v2), vec3(0.55, 0.74, 0.86), smoothstep(1.35, 1.85, v1 + v2));
      `,
    }
  }
}

/** La prairie : de grandes taches d'herbe plus drue ou plus sèche, des pâquerettes, et un lointain qui pâlit. */
class Prairie extends MaterialPluginBase {
  constructor(
    m: PBRMaterial,
    private readonly ou: { x: number; z: number; rayon: number },
  ) {
    super(m, 'Prairie', 210, { PRAIRIE: false })
    this._enable(true)
  }
  override getClassName() {
    return 'Prairie'
  }
  override prepareDefines(defines: MaterialDefines) {
    ;(defines as unknown as Record<string, boolean>).PRAIRIE = true
  }
  override getUniforms() {
    return { ubo: [{ name: 'prairieOu', size: 3, type: 'vec3' }], fragment: 'uniform vec3 prairieOu;' }
  }
  override bindForSubMesh(ubo: UniformBuffer) {
    ubo.updateFloat3('prairieOu', this.ou.x, this.ou.z, this.ou.rayon)
  }
  override getCustomCode(type: string) {
    if (type !== 'fragment') return null
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
        float hasardPre(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float bruitPre(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hasardPre(i), hasardPre(i + vec2(1.0, 0.0)), f.x), mix(hasardPre(i + vec2(0.0, 1.0)), hasardPre(i + vec2(1.0, 1.0)), f.x), f.y);
        }
      `,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
        float grandes = bruitPre(vPositionW.xz / 23.0) * 0.7 + bruitPre(vPositionW.xz / 8.0) * 0.3;
        surfaceAlbedo *= mix(vec3(0.6, 0.78, 0.66), vec3(1.0), smoothstep(0.22, 0.46, grandes));
        surfaceAlbedo *= mix(vec3(1.0), vec3(1.42, 1.17, 0.74), smoothstep(0.56, 0.8, grandes));
        surfaceAlbedo *= 0.9 + 0.2 * bruitPre(vPositionW.xz / 2.3);
        vec2 case_ = floor(vPositionW.xz / 2.6);
        float graine = hasardPre(case_);
        if (graine > 0.93 && bruitPre(vPositionW.xz / 13.0 + 7.0) > 0.55) {
          vec2 au = fract(vPositionW.xz / 2.6) - 0.5 - (vec2(hasardPre(case_ + 3.1), hasardPre(case_ + 5.7)) - 0.5) * 0.5;
          surfaceAlbedo = mix(surfaceAlbedo, graine > 0.965 ? vec3(0.85, 0.87, 0.8) : vec3(0.9, 0.62, 0.05), 1.0 - smoothstep(0.1, 0.17, length(au)));
        }
        float auLoin = smoothstep(prairieOu.z, prairieOu.z * 3.0, length(vPositionW.xz - prairieOu.xy));
        surfaceAlbedo = mix(surfaceAlbedo, vec3(0.17, 0.37, 0.22), auLoin * 0.7);
      `,
    }
  }
}

export interface OptionsNature {
  circuit: Circuit
  cat: Catalogue
  largeur: number
  decor: readonly Decor[]
  jouets: readonly Jouet[]
  /** Le milieu du circuit sur le plan et son étendue, en millimètres, comme pour le paysage. */
  centre: Point2
  taille: number
  /** Le pré, dont la matière reçoit ses taches. */
  sol: Mesh
  nuit: boolean
  calme: boolean
}

export interface Nature {
  /** Aucun ne porte d'ombre ; `vols` se cache la nuit. */
  maillages: Mesh[]
  animer: (dt: number) => void
  definirNuit: (nuit: boolean) => void
  /** Les secondes écoulées pour le vent, l'eau et les vols. */
  temps: () => number
}

const auSoir = (c: Color3) => Color3.Lerp(c.scale(0.4), new Color3(0.012, 0.02, 0.05), 0.35)

export function creerNature(scene: Scene, o: OptionsNature): Nature {
  const { circuit, cat, largeur, decor, jouets, centre, taille } = o
  const horloge = { t: 0 }
  const lac = placerLeLac(circuit, cat, largeur, centre, taille, [...decor, ...jouets])
  const brins = semer(circuit, cat, largeur, decor, jouets, centre, taille)

  const montrer = (nom: string, lot: Parameters<typeof peindre>[2], matiere: PBRMaterial, teintes = true) => {
    const m = peindre(scene, nom, lot, matiere, { placer: versDroite, teintes })
    m.metadata = { ombre: false, menu: true }
    m.freezeWorldMatrix()
    return m
  }

  // Une matière à part pour chacun, rangée avec les autres : la nuit l'éclaire comme le reste du pays.
  const herbe = peinture(scene, '#fffffe', { genre: 'mat' })
  herbe.backFaceCulling = false
  new Vent(herbe, 'Vent', horloge, 'vent')
  const verdure = vegetation(brins)
  const plantes = montrer('vegetation', verdure.lot, herbe)
  plantes.setVerticesData('vent', verdure.extra, false, 2)

  const fond = horizon(centre, taille, lac)
  const loin = montrer('horizon', fond.lot, peinture(scene, '#ffffff', { genre: 'mat' }))

  const eau = peinture(scene, EAU.couleur, { genre: 'eau' })
  new Rides(eau, 'Rides', horloge)
  const nappe = ebauche()
  const bord = bordDuLac(lac)
  bord.forEach((p, i) => nappe.triangle(EAU.couleur, [[lac.x, 0.9, -lac.y], bord[(i + 1) % bord.length]!, p], HAUT))
  const leLac = montrer('lac', nappe.lot, eau, false)

  const plumes = peinture(scene, '#fffffd', { genre: 'mat' })
  plumes.backFaceCulling = false
  new Vols(plumes, 'Vols', horloge, 'vol')
  const volants = vols(brins, centre, taille)
  const ailes = montrer('vols', volants.lot, plumes)
  ailes.setVerticesData('vol', volants.extra, false, 4)
  // La carte graphique les déplace : leur boîte d'origine ne dit pas où ils sont.
  ailes.alwaysSelectAsActiveMesh = true

  new Prairie(o.sol.material as PBRMaterial, { x: centre.x * U, z: centre.y * U, rayon: taille * U })

  const definirNuit = (nuit: boolean) => {
    reteindre(loin, fond.lot.teintes, nuit ? auSoir : (c) => c)
    ailes.setEnabled(!nuit)
  }
  if (o.nuit) definirNuit(true)

  return {
    maillages: [plantes, loin, leLac, ailes],
    temps: () => horloge.t,
    animer(dt) {
      if (!o.calme) horloge.t += dt
    },
    definirNuit,
  }
}
