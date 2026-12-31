/** Le paysage : la prairie et ses collines, l'eau, les arbres, l'herbe et les fleurs. */
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { creerAlea } from '../../domaine/alea'
import { poseSur, type Reseau } from '../domaine/reseau'
import { lineaire, maillage, peinture, registre, tourne, rouleau, figer, U } from './outils'
import { relief } from './textures'
import type { Qualite } from './qualite'
import type { Bornes } from './decor'
import type { Theme } from '../theme'
import { objetsDuTheme, planetes, SOLS } from './theme'

type Point = { x: number; z: number }

interface Mare extends Point {
  r: number
}

export interface Paysage {
  /** Ce qui porte une ombre. */
  ombres: Mesh[]
  /** Ce qui se reflète dans l'eau. */
  reflets: Mesh[]
  eaux: Mesh[]
  /** Ce qui est posé autour : les trois sortes près de la voie, puis les rochers, le semis du sol et les petits objets. */
  genres: string[]
  /** Allégé : une touffe d'herbe sur trois. Économe : ni herbe ni fleurs, et des collines moins boisées. */
  regler: (qualite: Qualite) => void
  animer: (dt: number) => void
}

const lisse = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function bruit(x: number, z: number): number {
  const h = (i: number, j: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453
    return s - Math.floor(s)
  }
  const [i, j] = [Math.floor(x), Math.floor(z)]
  const [fx, fz] = [lisse(0, 1, x - i), lisse(0, 1, z - j)]
  return (h(i, j) * (1 - fx) + h(i + 1, j) * fx) * (1 - fz) + (h(i, j + 1) * (1 - fx) + h(i + 1, j + 1) * fx) * fz
}

const rive = (m: Mare, x: number, z: number) => {
  const a = Math.atan2(z - m.z, x - m.x)
  return m.r * (1 + 0.16 * Math.sin(3 * a + 1) + 0.09 * Math.sin(5 * a))
}

/** `pris` : les places de la vie autour des gares, où rien ne pousse. `nu` : ni étangs, ni arbres ni fleurs près de la voie — le circuit de la famille apporte les siens. */
export function paysage(scene: Scene, r: Reseau, b: Bornes, gares: Point[], pris: readonly Mare[] = [], nu = false, theme: Theme = 'campagne'): Paysage {
  const sorte = SOLS[theme]
  const objets = theme === 'campagne' ? null : objetsDuTheme(scene, theme)
  const alea = creerAlea(11)
  const voie: Point[] = []
  for (const s of r.segments.values()) for (let d = 0; d <= s.longueur; d += 20) {
    const p = poseSur(s, d)
    voie.push({ x: p.x * U, z: p.y * U })
  }
  const pres = (x: number, z: number) => voie.reduce((m, p) => Math.min(m, Math.hypot(p.x - x, p.z - z)), Infinity)
  const gareProche = (x: number, z: number) => gares.reduce((m, p) => Math.min(m, Math.hypot(p.x - x, p.z - z)), Infinity)
  /** L'écart au bord du coin de vie le plus proche ; négatif dedans. */
  const coinProche = (x: number, z: number) => pris.reduce((m, p) => Math.min(m, Math.hypot(p.x - x, p.z - z) - p.r), Infinity)
  const plaine = b.rayon + 55

  // L'eau va là où il reste de la place : un étang près des rails, un lac plus loin.
  const mares: Mare[] = []
  const creuser = (dMin: number, dMax: number, rMax: number) => {
    let meilleure: Mare | null = null
    for (let i = 0; i < 700; i++) {
      const a = (i * 2.39996) % (Math.PI * 2)
      const d = dMin + (dMax - dMin) * ((i * 0.618) % 1)
      const [x, z] = [b.cx + Math.cos(a) * d, b.cz + Math.sin(a) * d]
      const libre = Math.min(pres(x, z) - 7, gareProche(x, z) - 17, coinProche(x, z) - 3, ...mares.map((m) => Math.hypot(m.x - x, m.z - z) - m.r * 1.6)) / 1.28
      const taille = Math.min(libre, rMax)
      // À taille égale, le fond de la scène : on le voit d'en haut.
      if (taille > 7 && (!meilleure || taille + (z - b.cz) * 0.01 > meilleure.r + (meilleure.z - b.cz) * 0.01)) meilleure = { x, z, r: taille }
    }
    if (meilleure) mares.push(meilleure)
  }
  if (!nu && sorte.eau) {
    creuser(0, b.rayon + 20, 17)
    creuser(b.rayon + 20, b.rayon + 50, 30)
  }
  const dansLEau = (x: number, z: number, marge: number) => mares.some((m) => Math.hypot(m.x - x, m.z - z) < rive(m, x, z) + marge)

  const hauteur = (x: number, z: number) => {
    const d = Math.hypot(x - b.cx, z - b.cz)
    let h = sorte.relief * (lisse(plaine, plaine + 130, d) * (6 + 46 * bruit(x / 75, z / 75) + 14 * bruit(x / 26, z / 26)) + lisse(plaine + 180, plaine + 330, d) * 45 * bruit(x / 120, z / 120))
    for (const m of mares) {
      const de = Math.hypot(m.x - x, m.z - z)
      const bord = rive(m, x, z)
      h *= lisse(bord, bord + 40, de)
      h -= 2.2 * (1 - lisse(bord * 0.55, bord + 1.6, de))
    }
    return h
  }

  // Le sol : un quadrillage serré au milieu, large au loin.
  const { sobre } = registre(scene)
  const n = sobre ? 90 : 150
  const etendue = plaine + 340
  const positions: number[] = []
  const uvs: number[] = []
  const couleurs: number[] = []
  const indices: number[] = []
  const herbes = sorte.tons.map(lineaire)
  const sable = lineaire(sorte.sable)
  const roche = lineaire(sorte.roche)
  const loin = lineaire(sorte.loin)
  const coord = (i: number) => {
    const u = (i / n) * 2 - 1
    return Math.sign(u) * Math.pow(Math.abs(u), 1.55) * etendue
  }
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const [x, z] = [b.cx + coord(i), b.cz + coord(j)]
      const h = hauteur(x, z)
      positions.push(x, h - 0.05, z)
      uvs.push(x / 34, z / 34)
      const t = bruit(x / 17, z / 17) * 3
      const k = Math.min(2, Math.floor(t))
      let c = herbes[k]!.scale(1 - (t - k)).add(herbes[k + 1]!.scale(t - k))
      c = c.scale(1 - lisse(8, 30, h)).add(loin.scale(lisse(8, 30, h)))
      const caillou = lisse(34, 62, h + 12 * bruit(x / 14, z / 14))
      c = c.scale(1 - caillou).add(roche.scale(caillou))
      for (const m of mares) {
        const s = 1 - lisse(rive(m, x, z) - 0.5, rive(m, x, z) + 3, Math.hypot(m.x - x, m.z - z))
        c = c.scale(1 - s).add(sable.scale(s))
      }
      // Sous la voie, la terre tassée.
      if (Math.hypot(x - b.cx, z - b.cz) < plaine) {
        const terre = 0.55 * (1 - lisse(2.2, 4.2, pres(x, z)))
        c = c.scale(1 - terre).add(sable.scale(terre * 0.7))
      }
      couleurs.push(c.r, c.g, c.b, 1)
      if (i < n && j < n) {
        const q = j * (n + 1) + i
        indices.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1)
      }
    }
  }
  const normales: number[] = []
  VertexData.ComputeNormals(positions, indices, normales)
  if (normales[1]! < 0) {
    for (let k = 0; k < normales.length; k++) normales[k] = -normales[k]!
  }
  const sol = maillage(scene, 'sol', positions, normales, uvs, indices)
  sol.setVerticesData('color', couleurs)
  sol.material = peinture(scene, '#ffffff', { genre: 'sol', motif: sorte.motif })
  sol.receiveShadows = true
  sol.isPickable = false

  // L'eau : presque un miroir, ridée.
  const eaux = mares.map((m, i) => {
    const eau = MeshBuilder.CreateDisc(`eau-${i}`, { radius: m.r * 1.3, tessellation: 64 }, scene)
    eau.rotation.x = Math.PI / 2
    eau.position.set(m.x, -0.55, m.z)
    const matiere = new PBRMaterial(`eau-${i}`, scene)
    matiere.albedoColor = lineaire('#1d5966')
    matiere.metallic = 0.25
    matiere.roughness = 0.06
    matiere.environmentIntensity = 1.3
    const vagues = relief(scene, 'vagues', 0.35, m.r / 7, `${i}`)
    matiere.bumpTexture = vagues
    matiere.alpha = 0.93
    matiere.maxSimultaneousLights = 8
    eau.material = matiere
    eau.isPickable = false
    return eau
  })

  // Les arbres : un modèle de chaque sorte, répété.
  const ecorce = peinture(scene, '#7a5232', { genre: 'bois', motif: 'ecorce' })
  const teinte = (c: string) => peinture(scene, c, { genre: 'mat' })
  const cabosser = (m: Mesh, force: number) => {
    const p = m.getVerticesData('position')!
    for (let i = 0; i < p.length; i += 3) {
      const k = 1 + (bruit(p[i]! * 2.1 + p[i + 1]! * 1.7, p[i + 2]! * 2.3 - p[i + 1]!) - 0.5) * force
      p[i] = p[i]! * k
      p[i + 2] = p[i + 2]! * k
    }
    m.setVerticesData('position', p)
    m.convertToFlatShadedMesh()
    return m
  }
  const modele = (pieces: Mesh[]) => {
    const liste = figer(pieces)
    for (const m of liste) {
      m.isPickable = false
      m.alwaysSelectAsActiveMesh = true
    }
    return liste
  }
  const houppe = (c: string, d: number, x: number, y: number, z: number, fin = true) => {
    const m = MeshBuilder.CreateIcoSphere('houppe', { radius: d / 2, subdivisions: fin ? 2 : 1, flat: false }, scene)
    cabosser(m, 0.3)
    m.position.set(x, y, z)
    m.material = teinte(c)
    return m
  }
  const sapin = (fin = true) => {
    const pieces = [rouleau(scene, ecorce, 1.3, 2.6, { y: 1.3, pans: fin ? 8 : 4 })]
    for (const [y, d, h, c] of [[3.6, 7, 3.6, '#2c6b3c'], [5.6, 5.6, 3.4, '#327844'], [7.6, 4.1, 3.2, '#3a864b']] as const) {
      pieces.push(cabosser(tourne(scene, teinte(c), [[0, 0], [d / 2, 0], [d * 0.34, h * 0.28], [d * 0.18, h * 0.65], [0, h]], { y: y - 1.2, pans: fin ? 12 : 7 }), 0.22))
    }
    return modele(pieces)
  }
  const feuillu = (fin = true) => modele([
    rouleau(scene, ecorce, 1.5, 4, { y: 2, pans: fin ? 8 : 4, haut: 1 }),
    houppe('#57973f', 5.4, 0, 5.6, 0, fin), houppe('#67a848', 3.8, 1.9, 6.6, 0.7, fin), houppe('#4b8a39', 3.9, -1.8, 5.2, -0.8, fin), houppe('#72b14e', 3.2, -0.3, 7.7, -0.4, fin),
  ])
  const pommier = (fin = true) => modele([
    rouleau(scene, ecorce, 1.4, 3.4, { y: 1.7, pans: 8 }),
    houppe('#4f9a44', 5.6, 0, 5, 0, fin), houppe('#5ca84a', 3.6, 1.6, 5.8, -0.9, fin),
    ...Array.from({ length: 9 }, (_, i) => {
      const pomme = MeshBuilder.CreateIcoSphere('pomme', { radius: 0.38, subdivisions: 1, flat: false }, scene)
      pomme.position.set(Math.cos(i * 2.4) * 2.7, 4.4 + Math.sin(i * 1.9) * 1.4, Math.sin(i * 2.4) * 2.7)
      pomme.material = peinture(scene, '#d63a2f')
      return pomme
    }),
  ])

  const matrice = (x: number, y: number, z: number, t: number, angle: number) =>
    Matrix.Compose(new Vector3(t, t, t), Quaternion.RotationAxis(Vector3.Up(), angle), new Vector3(x, y, z))
  const poser = (liste: Mesh[], matrices: Matrix[]) => {
    if (matrices.length === 0) return liste.forEach((m) => m.setEnabled(false))
    const tampon = new Float32Array(matrices.length * 16)
    matrices.forEach((m, i) => m.copyToArray(tampon, i * 16))
    for (const m of liste) m.thinInstanceSetBuffer('matrix', tampon.slice(), 16, true)
  }

  const prises: Point[] = []
  const proches: Matrix[][] = [[], [], []]
  for (let essai = 0, k = 0; essai < 1500 && k < (nu ? 0 : 62); essai++) {
    const a = alea() * Math.PI * 2
    const d = Math.sqrt(alea()) * (plaine + 12)
    const [x, z] = [b.cx + Math.cos(a) * d, b.cz + Math.sin(a) * d]
    if (pres(x, z) < 9.5 || gareProche(x, z) < 19 || coinProche(x, z) < 4 || dansLEau(x, z, 4) || prises.some((p) => Math.hypot(p.x - x, p.z - z) < 7.5)) continue
    prises.push({ x, z })
    proches[k % 5 < 2 ? 0 : k % 5 < 4 ? 1 : 2]!.push(matrice(x, hauteur(x, z) - 0.2, z, 0.8 + alea() * 0.55, alea() * 6))
    k++
  }
  const bosquets = objets ? objets.proches.map(([, pieces]) => modele(pieces())) : [sapin(!sobre), feuillu(!sobre), pommier(!sobre)]
  bosquets.forEach((liste, i) => poser(liste, proches[i]!))

  // La forêt des collines, en touffes.
  const loinSapins: Matrix[] = []
  const loinFeuillus: Matrix[] = []
  // Sous terre, le lointain est un mur qui fait le tour.
  if (objets?.mur) {
    const d = plaine + 22
    const pans = Math.ceil((Math.PI * 2 * d) / 15)
    for (let i = 0; i < pans; i++) {
      const a = (i / pans) * Math.PI * 2
      ;(i % 4 === 1 ? loinFeuillus : loinSapins).push(matrice(b.cx + Math.cos(a) * d, -0.2, b.cz + Math.sin(a) * d, 1.04, -a - Math.PI / 2))
    }
  }
  // Ailleurs qu'à la campagne, des objets plus gros et moins serrés.
  const [auLoin, serres] = objets ? [objets.mur ? 0 : 90, 0.42] : [520, 0.5]
  for (let essai = 0; essai < 2600 && loinSapins.length + loinFeuillus.length < auLoin; essai++) {
    const a = alea() * Math.PI * 2
    const d = plaine + 8 + alea() * 190
    const [x, z] = [b.cx + Math.cos(a) * d, b.cz + Math.sin(a) * d]
    if (bruit(x / 45, z / 45) < serres || dansLEau(x, z, 3)) continue
    ;(bruit(x / 20, z / 20) < 0.55 ? loinSapins : loinFeuillus).push(matrice(x, hauteur(x, z) - 0.8, z, 0.9 + alea() * 0.8, alea() * 6))
  }
  const forets = objets ? objets.loin.map(([, pieces]) => modele(pieces())) : [sapin(false), feuillu(false)]
  poser(forets[0]!, loinSapins)
  poser(forets[1]!, loinFeuillus)

  // Des rochers au bord de l'eau et dans la prairie.
  const rocher = modele([cabosser(MeshBuilder.CreateIcoSphere('roc', { radius: 1, subdivisions: 2 }, scene), 0.7)].map((m) => {
    m.material = teinte('#9a958a')
    return m
  }))
  const rocs: Matrix[] = []
  for (const m of mares) for (let i = 0; i < 16; i++) {
    const a = alea() * Math.PI * 2
    const d = rive(m, m.x + Math.cos(a), m.z + Math.sin(a)) + alea() * 1.2 - 0.6
    rocs.push(matrice(m.x + Math.cos(a) * d, -0.25, m.z + Math.sin(a) * d, 0.5 + alea() * 0.9, alea() * 6))
  }
  poser(rocher, rocs)

  // L'herbe et les fleurs : des milliers de petits brins, seulement près des yeux.
  const touffe = (() => {
    const p: number[] = []
    const nor: number[] = []
    const uv: number[] = []
    const ind: number[] = []
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05
      const [cx, cz] = [Math.cos(a) * 0.35, Math.sin(a) * 0.35]
      const h = 0.55 + (i % 3) * 0.25
      p.push(cx - Math.sin(a) * 0.13, 0, cz + Math.cos(a) * 0.13, cx + Math.sin(a) * 0.13, 0, cz - Math.cos(a) * 0.13, cx * 2.1, h, cz * 2.1)
      for (let k = 0; k < 3; k++) nor.push(cx * 0.4, 1, cz * 0.4)
      uv.push(0, 0, 1, 0, 0.5, 1)
      ind.push(i * 3, i * 3 + 1, i * 3 + 2)
    }
    const m = maillage(scene, 'touffe', p, nor, uv, ind)
    const matiere = peinture(scene, objets?.touffes.couleur ?? '#86b04a', { genre: 'mat' })
    matiere.backFaceCulling = false
    m.material = matiere
    return m
  })()
  const fleurs = objets ? objets.petits.teintes.map((c) => modele(objets.petits.pieces(c))) : ['#f8f4e8', '#ffd23f', '#e8577e'].map((c) => {
    const tige = rouleau(scene, teinte('#5f9238'), 0.1, 0.8, { y: 0.4, pans: 4 })
    const tete = MeshBuilder.CreateIcoSphere('corolle', { radius: 0.32, subdivisions: 1 }, scene)
    tete.scaling.y = 0.45
    tete.position.y = 0.85
    tete.material = teinte(c)
    return modele([tige, tete])
  })
  const semer = (nombre: number, rayon: number, marge: number, faire: (x: number, z: number) => void) => {
    for (let essai = 0, k = 0; essai < nombre * 2.5 && k < nombre; essai++) {
      const a = alea() * Math.PI * 2
      const d = Math.sqrt(alea()) * rayon
      const [x, z] = [b.cx + Math.cos(a) * d, b.cz + Math.sin(a) * d]
      if (pres(x, z) < marge || gareProche(x, z) < 12 || coinProche(x, z) < 0.4 || dansLEau(x, z, 0.6)) continue
      faire(x, z)
      k++
    }
  }
  const brins: Matrix[] = []
  semer(objets?.touffes.nombre ?? 9000, plaine + 5, 3.3, (x, z) => brins.push(matrice(x, hauteur(x, z) - 0.1, z, 0.7 + alea() * 0.7, alea() * 6)))
  poser([touffe], brins)
  touffe.isPickable = false
  touffe.alwaysSelectAsActiveMesh = true
  touffe.receiveShadows = true
  const pres_fleurs: Matrix[][] = [[], [], []]
  semer(nu ? 0 : 150, plaine, 4, (x, z) => {
    const k = Math.floor(bruit(x / 9, z / 9) * 3) % 3
    for (let i = 0; i < 4; i++) pres_fleurs[k]!.push(matrice(x + alea() * 4 - 2, -0.1, z + alea() * 4 - 2, 0.7 + alea() * 0.5, alea() * 6))
  })
  fleurs.forEach((liste, i) => poser(liste, pres_fleurs[i]!))

  if (theme === 'espace') for (const m of planetes(scene, b.cx, b.cz, plaine + 260)) m.isPickable = false

  let heure = 0
  return {
    ombres: bosquets.flat().concat(rocher),
    reflets: [...bosquets.flat(), ...forets.flat(), ...rocher],
    eaux,
    genres: [...(objets ? objets.proches.map(([nom]) => nom) : ['sapin', 'feuillu', 'pommier']), 'rocher', ...(brins.length ? ['herbe'] : []), objets?.petits.nom ?? 'fleurs'],
    regler(qualite) {
      const densite = qualite === 'maximum' ? 1 : qualite === 'allege' ? 0.3 : 0
      // Un mur à trous n'est plus un mur.
      const bois = objets?.mur || qualite === 'maximum' ? 1 : qualite === 'allege' ? 0.6 : 0.25
      for (const [i, liste] of forets.entries()) for (const m of liste) m.thinInstanceCount = Math.floor([loinSapins, loinFeuillus][i]!.length * bois)
      touffe.thinInstanceCount = Math.floor(brins.length * densite)
      // Un semis vide reste éteint : rallumé, il peindrait un exemplaire isolé à l'origine.
      touffe.setEnabled(densite > 0 && brins.length > 0)
      fleurs.forEach((liste, i) => liste.forEach((m) => m.setEnabled(densite > 0 && pres_fleurs[i]!.length > 0)))
    },
    animer(dt) {
      heure += dt
      for (const e of eaux) {
        const v = (e.material as PBRMaterial).bumpTexture as ReturnType<typeof relief>
        v.uOffset = heure * 0.025
        v.vOffset = heure * 0.017
      }
    },
  }
}
