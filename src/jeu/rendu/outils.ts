/** Briques communes du rendu : unités, matières (bois peint, métal, verre) et formes aux arêtes adoucies. */
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import type { Material } from '@babylonjs/core/Materials/material'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Meshes/instancedMesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { motif, relief, type Motif } from './textures'

/** Une unité de la scène vaut un centimètre : le plan (x, y en mm) devient le sol (x, z). */
export const U = 0.1

export const auSol = (x: number, y: number, z = 0) => new Vector3(x * U, z * U, y * U)

/** Un cap du plan (degrés, sens trigonométrique) vers la rotation d'un objet dont l'avant est +x. */
export const tourner = (cap: number) => (-cap * Math.PI) / 180

export const lineaire = (couleur: string) => Color3.FromHexString(couleur).toLinearSpace()

/** Ce que la météo change sur les matières. */
export interface EtatMatieres {
  neige: number
  mouille: number
  nuit: number
}

export type Genre = 'peint' | 'laque' | 'bois' | 'mat' | 'metal' | 'vitre' | 'lampe' | 'braise' | 'sol' | 'voie' | 'eau' | 'nuage'

interface Registre {
  matieres: Map<string, PBRMaterial>
  plates: Map<string, StandardMaterial>
  etat: EtatMatieres
  vernis: boolean
  /** Moins de facettes : hors du niveau le plus fin, chaque sommet se paie à chaque image. */
  sobre: boolean
  /** Combien de lumières il y a dans la scène : une matière née plus tard compte comme les autres, et partage leur calcul. */
  lumieres: number
}

const registres = new WeakMap<Scene, Registre>()

export function registre(scene: Scene): Registre {
  let r = registres.get(scene)
  if (!r) registres.set(scene, (r = { matieres: new Map(), plates: new Map(), etat: { neige: 0, mouille: 0, nuit: 0 }, vernis: false, sobre: false, lumieres: 8 }))
  return r
}

/** La neige se pose sur ce qui regarde le ciel, la pluie assombrit et fait luire : un ajout au calcul de Babylon. */
class Meteo extends MaterialPluginBase {
  private etat: EtatMatieres
  private part: number
  constructor(m: PBRMaterial, etat: EtatMatieres, part: number) {
    super(m, 'Meteo', 200, { METEO: false })
    this.etat = etat
    this.part = part
    this._enable(true)
  }
  override getClassName() {
    return 'Meteo'
  }
  override prepareDefines(defines: MaterialDefines) {
    ;(defines as MaterialDefines & { METEO: boolean }).METEO = true
  }
  override getUniforms() {
    return {
      ubo: [{ name: 'meteoNeige', size: 1, type: 'float' }, { name: 'meteoMouille', size: 1, type: 'float' }],
      fragment: 'uniform float meteoNeige; uniform float meteoMouille;',
    }
  }
  override bindForSubMesh(ubo: UniformBuffer) {
    ubo.updateFloat('meteoNeige', this.etat.neige * this.part)
    ubo.updateFloat('meteoMouille', this.etat.mouille)
  }
  override getCustomCode(type: string) {
    if (type !== 'fragment') return null
    return {
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
        float grainNeige = fract(sin(dot(floor(vPositionW.xz * 2.3), vec2(12.9898, 78.233))) * 43758.5453);
        float couvert = smoothstep(0.35, 0.85, normalW.y) * meteoNeige * (0.86 + 0.14 * grainNeige);
        surfaceAlbedo = mix(surfaceAlbedo * (1.0 - 0.35 * meteoMouille), vec3(0.66, 0.71, 0.82), couvert);
      `,
    }
  }
}

interface Reglage {
  genre?: Genre
  motif?: Motif
  /** Répétitions de la texture. */
  echelle?: number
  /** Une matière à part pour les trains : de loin et à la nuit tombée, on l'éclaircit sans toucher au décor. */
  train?: boolean
}

const BASE: Record<Genre, { rugosite: number; metal: number; neige: number; motif?: Motif }> = {
  peint: { rugosite: 0.34, metal: 0, neige: 0.6, motif: 'bois' },
  // Le vernis lisse des jouets d'« En relief » : la teinte est dans les sommets, sans fil du bois.
  laque: { rugosite: 0.45, metal: 0, neige: 0.6 },
  bois: { rugosite: 0.5, metal: 0, neige: 0.8, motif: 'bois' },
  mat: { rugosite: 0.82, metal: 0, neige: 1 },
  metal: { rugosite: 0.28, metal: 0.95, neige: 0.25 },
  vitre: { rugosite: 0.08, metal: 0.2, neige: 0 },
  lampe: { rugosite: 0.3, metal: 0, neige: 0 },
  braise: { rugosite: 0.8, metal: 0, neige: 0 },
  sol: { rugosite: 0.92, metal: 0, neige: 1, motif: 'herbe' },
  voie: { rugosite: 0.46, metal: 0, neige: 0.3, motif: 'bois' },
  eau: { rugosite: 0.18, metal: 0, neige: 0 },
  nuage: { rugosite: 1, metal: 0, neige: 0 },
}

/** Mouillée, une matière est plus lisse : elle luit. */
export const mouillee = (rugosite: number, mouille: number) => rugosite * (1 - 0.6 * mouille)
/** Combien de lumières une matière compte à la fois. */
export const lumieres = ({ sobre, lumieres }: Registre) => Math.min(sobre ? 3 : 8, lumieres)

/** Une matière par couleur, genre et motif, et par scène. */
export function peinture(scene: Scene, couleur: string, o: Reglage = {}): PBRMaterial {
  const reg = registre(scene)
  const genre = o.genre ?? 'peint'
  const base = BASE[genre]
  const nom = o.motif ?? base.motif
  const cle = `${genre}/${couleur}/${nom ?? ''}/${o.echelle ?? 1}${o.train ? '/train' : ''}`
  let m = reg.matieres.get(cle)
  if (m) return m
  m = new PBRMaterial(cle, scene)
  m.albedoColor = lineaire(couleur)
  m.metallic = base.metal
  // Née sous la pluie, elle luit déjà ; hors du niveau le plus fin, elle compte autant de lumières que les autres.
  m.roughness = mouillee(base.rugosite, reg.etat.mouille)
  m.maxSimultaneousLights = lumieres(reg)
  if (nom) m.albedoTexture = motif(scene, nom, o.echelle)
  if (genre === 'sol' || nom === 'tuiles' || nom === 'planches') {
    m.bumpTexture = relief(scene, nom!, nom === 'tuiles' ? 5 : genre === 'sol' ? 1.6 : 2.5, o.echelle)
  }
  if (reg.vernis && (genre === 'peint' || genre === 'laque')) {
    m.clearCoat.isEnabled = true
    m.clearCoat.intensity = 0.7
    m.clearCoat.roughness = 0.12
  }
  new Meteo(m, reg.etat, base.neige)
  m.metadata = { genre, rugosite: base.rugosite, train: o.train }
  reg.matieres.set(cle, m)
  return m
}

/** Une couleur sans lumière ni ombre : les formes des gares, qu'il faut reconnaître par tous les temps. */
export function unie(scene: Scene, couleur: string): StandardMaterial {
  const reg = registre(scene)
  let m = reg.plates.get(couleur)
  if (!m) {
    m = new StandardMaterial(`unie-${couleur}`, scene)
    m.diffuseColor = Color3.Black()
    m.specularColor = Color3.Black()
    m.emissiveColor = Color3.FromHexString(couleur)
    m.disableLighting = true
    m.backFaceCulling = false
    m.fogEnabled = false
    reg.plates.set(couleur, m)
  }
  return m
}

/** Un maillage fait à la main ; le sens de chaque triangle se déduit de la normale voulue. */
export function maillage(scene: Scene, nom: string, positions: number[], normals: number[], uvs: number[], indices: number[]): Mesh {
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i]! * 3, indices[i + 1]! * 3, indices[i + 2]! * 3]
    const u = [positions[a]! - positions[b]!, positions[a + 1]! - positions[b + 1]!, positions[a + 2]! - positions[b + 2]!]
    const v = [positions[c]! - positions[b]!, positions[c + 1]! - positions[b + 1]!, positions[c + 2]! - positions[b + 2]!]
    const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!]
    const vers = n[0]! * (normals[a]! + normals[b]! + normals[c]!) + n[1]! * (normals[a + 1]! + normals[b + 1]! + normals[c + 1]!) + n[2]! * (normals[a + 2]! + normals[b + 2]! + normals[c + 2]!)
    if (vers < 0) [indices[i + 1], indices[i + 2]] = [indices[i + 2]!, indices[i + 1]!]
  }
  const data = new VertexData()
  Object.assign(data, { positions, normals, uvs, indices })
  const m = new Mesh(nom, scene)
  data.applyToMesh(m)
  return m
}

interface Place {
  x?: number
  y?: number
  z?: number
  parent?: TransformNode
}

export type Peint = string | Material

function placer(m: Mesh, couleur: Peint, o: Place): Mesh {
  m.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0)
  if (o.parent) m.parent = o.parent
  m.material = typeof couleur === 'string' ? peinture(m.getScene(), couleur) : couleur
  m.receiveShadows = true
  return m
}

/** Le nombre de pans d'une forme ronde, réduit quand le rendu est sobre. */
const pansDe = (scene: Scene, pans: number, plancher: number) => (registre(scene).sobre && pans > plancher ? Math.max(plancher, Math.round(pans / 2)) : pans)

/** Un bloc aux arêtes arrondies, comme un morceau de bois poncé. */
export function bloc(scene: Scene, couleur: Peint, taille: [number, number, number], o: Place & { rayon?: number } = {}): Mesh {
  const demi = taille.map((t) => t / 2)
  const r = Math.min(o.rayon ?? 0.22, ...demi.map((d) => d * 0.9))
  const { sobre } = registre(scene)
  const coupes = demi.map((d) => (sobre ? [-d, -d + r, d - r, d] : [-d, -d + r * 0.45, -d + r, d - r, d - r * 0.45, d]))
  const n6 = coupes[0]!.length
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  for (let axe = 0; axe < 3; axe++) {
    const [i, j] = [(axe + 1) % 3, (axe + 2) % 3]
    for (const cote of [-1, 1]) {
      const base = positions.length / 3
      for (let a = 0; a < n6; a++) {
        for (let b = 0; b < n6; b++) {
          const p = [0, 0, 0]
          p[axe] = cote * demi[axe]!
          p[i] = coupes[i]![a]!
          p[j] = coupes[j]![b]!
          const q = p.map((v, k) => Math.max(-demi[k]! + r, Math.min(demi[k]! - r, v)))
          const d = p.map((v, k) => v - q[k]!)
          const l = Math.hypot(...d) || 1
          const n = d.map((v) => v / l)
          positions.push(...q.map((v, k) => v + n[k]! * r))
          normals.push(...n)
          // Le fil du bois suit la longueur, quelle que soit la face.
          uvs.push(axe === 0 ? p[2]! / 6 : p[0]! / 6, axe === 1 ? p[2]! / 6 : p[1]! / 6)
          if (a < n6 - 1 && b < n6 - 1) {
            const k = base + a * n6 + b
            indices.push(k, k + n6, k + 1, k + 1, k + n6, k + n6 + 1)
          }
        }
      }
    }
  }
  return placer(maillage(scene, 'bloc', positions, normals, uvs, indices), couleur, o)
}

export function rouleau(scene: Scene, couleur: Peint, diametre: number, hauteur: number, o: Place & { pans?: number; haut?: number } = {}): Mesh {
  const pans = pansDe(scene, o.pans ?? 24, 9)
  const m = MeshBuilder.CreateCylinder('rouleau', { diameterBottom: diametre, diameterTop: o.haut ?? diametre, height: hauteur, tessellation: pans }, scene)
  if (pans < 9) m.convertToFlatShadedMesh()
  return placer(m, couleur, o)
}

/** Une forme de révolution, à partir de son profil [rayon, hauteur]. */
export function tourne(scene: Scene, couleur: Peint, profil: Array<[number, number]>, o: Place & { pans?: number } = {}): Mesh {
  const m = MeshBuilder.CreateLathe('tourne', { shape: profil.map(([r, h]) => new Vector3(r, h, 0)), tessellation: pansDe(scene, o.pans ?? 24, 9), sideOrientation: Mesh.DOUBLESIDE }, scene)
  return placer(m, couleur, o)
}

export function anneau(scene: Scene, couleur: Peint, diametre: number, epaisseur: number, o: Place & { pans?: number } = {}): Mesh {
  const m = MeshBuilder.CreateTorus('anneau', { diameter: diametre, thickness: epaisseur, tessellation: pansDe(scene, o.pans ?? 20, 10) }, scene)
  return placer(m, couleur, o)
}

export function boule(scene: Scene, couleur: Peint, diametre: number, o: Place = {}): Mesh {
  return placer(MeshBuilder.CreateSphere('boule', { diameter: diametre, segments: registre(scene).sobre ? 5 : 10 }, scene), couleur, o)
}

/** Une toiture à deux pentes, avec ses pignons : faîtage le long de x. */
export function pignon(scene: Scene, couleur: Peint, long: number, large: number, haut: number, o: Place = {}): Mesh {
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const face = (pts: number[][], n: number[]) => {
    const base = positions.length / 3
    const l = Math.hypot(...n)
    for (const p of pts) {
      positions.push(...p)
      normals.push(...n.map((v) => v / l))
      uvs.push((p[0]! + p[2]! * 0.01) / 5, (p[1]! + Math.abs(p[2]!)) / 4)
    }
    for (let k = 1; k < pts.length - 1; k++) indices.push(base, base + k, base + k + 1)
  }
  const [x, z] = [long / 2, large / 2]
  face([[-x, 0, -z], [x, 0, -z], [x, haut, 0], [-x, haut, 0]], [0, z, -haut])
  face([[-x, 0, z], [-x, haut, 0], [x, haut, 0], [x, 0, z]], [0, z, haut])
  face([[x, 0, -z], [x, 0, z], [x, haut, 0]], [1, 0, 0])
  face([[-x, 0, -z], [-x, haut, 0], [-x, 0, z]], [-1, 0, 0])
  face([[-x, 0, -z], [-x, 0, z], [x, 0, z], [x, 0, -z]], [0, -1, 0])
  return placer(maillage(scene, 'pignon', positions, normals, uvs, indices), couleur, o)
}

/**
 * Fond ensemble les maillages de même matière, pour peu d'appels à la carte graphique. Les positions sont
 * relatives à `parent`, qui doit être à l'origine au moment de l'appel.
 */
export function figer(maillages: Mesh[], parent?: TransformNode): Mesh[] {
  const groupes = new Map<number, Mesh[]>()
  for (const m of maillages) {
    const cle = m.material!.uniqueId
    groupes.set(cle, [...(groupes.get(cle) ?? []), m])
  }
  return [...groupes.values()].map((g) => {
    const matiere = g[0]!.material
    for (const m of g) m.computeWorldMatrix(true)
    const fondu = Mesh.MergeMeshes(g, true, true)!
    fondu.material = matiere
    fondu.name = `fondu-${matiere!.name}`
    fondu.receiveShadows = true
    if (parent) fondu.parent = parent
    return fondu
  })
}

/** La forme seule de plusieurs objets posés, d'un seul tenant : ni couleur ni motif, juste de quoi porter une ombre. */
export function silhouette(scene: Scene, nom: string, maillages: Mesh[]): Mesh {
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []
  for (const m of maillages) {
    const base = positions.length / 3
    const w = m.computeWorldMatrix(true)
    const p = m.getVerticesData('position')!
    const n = m.getVerticesData('normal')!
    for (let i = 0; i < p.length; i += 3) {
      positions.push(...Vector3.TransformCoordinates(new Vector3(p[i], p[i + 1], p[i + 2]), w).asArray())
      normals.push(...Vector3.TransformNormal(new Vector3(n[i], n[i + 1], n[i + 2]), w).normalize().asArray())
    }
    const ind = m.getIndices()!
    // Un objet en miroir tourne ses triangles à l'envers.
    const [b, c] = w.determinant() < 0 ? [2, 1] : [1, 2]
    for (let i = 0; i < ind.length; i += 3) indices.push(base + ind[i]!, base + ind[i + b]!, base + ind[i + c]!)
  }
  const data = new VertexData()
  Object.assign(data, { positions, normals, indices })
  const un = new Mesh(nom, scene)
  data.applyToMesh(un)
  un.material = maillages[0]!.material
  return un
}

/** La forme d'une gare, à plat dans un carré d'une unité : la couleur ne dit jamais tout. */
export function embleme(scene: Scene, forme: string, couleur: string, taille: number): Mesh {
  const points: Array<[number, number]> =
    forme === 'carre' ? [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    : forme === 'triangle' ? [[0, 1.15], [-1.1, -0.8], [1.1, -0.8]]
    : forme === 'losange' ? [[0, 1.3], [-0.9, 0], [0, -1.3], [0.9, 0]]
    : forme === 'etoile' ? Array.from({ length: 10 }, (_, i) => {
        const a = (i * Math.PI) / 5 + Math.PI / 2
        const r = i % 2 ? 0.5 : 1.3
        return [r * Math.cos(a), r * Math.sin(a)] as [number, number]
      })
    : Array.from({ length: 20 }, (_, i) => [Math.cos((i * Math.PI) / 10), Math.sin((i * Math.PI) / 10)] as [number, number])
  const positions = [0, 0, 0, ...points.flatMap(([x, y]) => [(x * taille) / 2, (y * taille) / 2, 0])]
  const indices = points.flatMap((_, i) => [0, ((i + 1) % points.length) + 1, i + 1])
  const data = new VertexData()
  data.positions = positions
  data.indices = indices
  data.normals = positions.map((_, i) => (i % 3 === 2 ? -1 : 0))
  const m = new Mesh(`embleme-${forme}`, scene)
  data.applyToMesh(m)
  m.material = unie(scene, couleur)
  return m
}

/** Ce qui se lit (panneau de gare, numéro, signe d'un voyageur) : sa largeur, et la part de l'image qu'il ne dépasse pas de près. */
export interface Repere {
  taille: number
  part: number
}

export function marquerRepere(m: Mesh, taille: number, part: number): void {
  m.metadata = { repere: { taille, part } satisfies Repere }
}

/** La braise, les lampes et les fenêtres s'allument selon l'heure. */
export function allumer(scene: Scene, nuit: number): void {
  peinture(scene, '#ff7a1e', { genre: 'braise' }).emissiveColor = new Color3(1, 0.28, 0.04).scale(0.6 + nuit)
  peinture(scene, '#fff2c4', { genre: 'lampe' }).emissiveColor = new Color3(1, 0.78, 0.4).scale(0.15 + 1.6 * nuit)
  for (const m of registre(scene).matieres.values()) {
    if ((m.metadata as { genre: Genre }).genre === 'vitre') m.emissiveColor = new Color3(1, 0.66, 0.28).scale(nuit > 0.3 ? nuit * 0.9 : 0)
  }
}
