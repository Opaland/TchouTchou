import * as THREE from 'three'
import { creerAlea } from '../domaine/alea'
import type { Decor } from '../domaine/decor'
import { fusionner } from './fusion'

/**
 * Le pays autour de la voie : gare, maisons, ferme, moulin, étang, collines,
 * nuages, ballon, avion, et la nuit. Pour rester léger sur un téléphone, tout
 * ce qui ne bouge pas est réuni en quelques gros objets, la teinte portée par
 * les sommets ; ce qui bouge (ailes du moulin, canards, nuages, ballon, avion)
 * fait un objet chacun.
 */
/** Hauteur ordinaire du saut des bêtes, en millimètres, et secondes entre deux petits bonds d'invitation. */
const SAUT = 28
const INVITATION = 8

/** Les coins du paysage qui répondent au doigt. */
export type CoinVivant = 'ferme' | 'moulin' | 'etang'

export interface Pays {
  groupe: THREE.Group
  /** Fait vivre ce qui bouge. `t` en secondes. */
  animer: (t: number, dt: number) => void
  definirNuit: (nuit: boolean) => void
  /** Un point par chose posée, et un par fenêtre : les parcours y regardent ce qui est peint. */
  reperes: { niveau: string; point: THREE.Vector3 }[]
  /** Combien de voyageurs attendent sur le quai de la gare (trois au plus se voient). `dEmblee` : ceux qui n'attendent pas ne sont pas là, au lieu de monter dans le train. */
  definirVoyageurs: (combien: number, dEmblee?: boolean) => void
  /** Combien de voyageurs sont réellement dessinés sur le quai. */
  voyageursVisibles: () => number
  /** Combien sont en train de monter dans le train. */
  voyageursEnMontee: () => number
  /** La flèche qui danse au-dessus du quai se voit-elle ? */
  signalVisible: () => boolean
  /** On a touché un coin du paysage : les bêtes sautent (de `haut` millimètres, plus haut quand elles sont loin), les ailes du moulin s'emballent, les canards filent. */
  reagir: (coin: CoinVivant, haut?: number) => void
  /** Ce qui bouge vraiment : hauteur des bêtes (mm), vitesse des ailes et des canards (radians par seconde). */
  mouvements: () => { betes: number; ailes: number; canards: number }
}

/** Une chose du pays, à sa place, pour la redessiner ailleurs que dans cette vue. */
export interface Figurine {
  decor: Decor
  objet: THREE.Object3D
}

export function creerPays(decor: Decor[], centre: THREE.Vector3, taille: number, calme = false): Pays {
  return construire(decor, centre, taille, calme)!
}

/** Les mêmes choses qu'« En relief », une par une et immobiles : le jeu les dessine avec son propre moteur. */
export function figurines(decor: Decor[]): Figurine[] {
  const liste: Figurine[] = []
  construire(decor, new THREE.Vector3(), 400, true, (d, objet) => liste.push({ decor: d, objet }))
  return liste
}

function construire(decor: Decor[], centre: THREE.Vector3, taille: number, calme: boolean, recueillir?: (d: Decor, objet: THREE.Object3D) => void): Pays | null {
  const groupe = new THREE.Group()
  const cube = new THREE.BoxGeometry(1, 1, 1)
  const boule = new THREE.SphereGeometry(1, 14, 10)
  // Les petites boules n'ont pas besoin d'être aussi rondes : bêtes et nuages, puis fleurs et pommes, plus petites encore.
  const perle = new THREE.SphereGeometry(1, 7, 5)
  const grain = new THREE.SphereGeometry(1, 6, 4)
  const feuillage = new THREE.SphereGeometry(1, 10, 7)
  const cone = new THREE.ConeGeometry(1, 1, 10)
  const pyramide = new THREE.ConeGeometry(1, 1, 4)
  const rond = new THREE.CylinderGeometry(1, 1, 1, 12)
  const fut = new THREE.CylinderGeometry(0.72, 1, 1, 12)
  const arche = new THREE.TorusGeometry(80, 13, 7, 14, Math.PI)
  // Prisme à trois faces, une arête en l'air une fois couché : le toit de la grange.
  const prisme = new THREE.CylinderGeometry(1, 1, 1, 3).rotateY(-Math.PI / 6)

  const teintes = new Map<string, THREE.MeshStandardMaterial>()
  const mat = (couleur: string): THREE.MeshStandardMaterial => {
    let m = teintes.get(couleur)
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.85 })
      teintes.set(couleur, m)
    }
    return m
  }
  // Fenêtres, lampes : éteintes le jour, allumées la nuit.
  const fenetre = new THREE.MeshStandardMaterial({ color: '#bfe3f2', emissive: '#ffcf4a', emissiveIntensity: 0, roughness: 0.4 })
  const eau = new THREE.MeshStandardMaterial({ color: '#4aa3d8', roughness: 0.25 })

  const piece = (geo: THREE.BufferGeometry, m: THREE.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number, ombre = false): THREE.Mesh => {
    const o = new THREE.Mesh(geo, m)
    o.scale.set(sx, sy, sz)
    o.position.set(x, y, z)
    o.castShadow = ombre
    return o
  }
  /** Boîte posée : `y` est sa base. */
  const bloc = (m: THREE.Material, l: number, h: number, p: number, x: number, y: number, z: number, ombre = false) => piece(cube, m, l, h, p, x, y + h / 2, z, ombre)

  const ailes: THREE.Object3D[] = []
  /** Les voyageurs du quai. `part` : secondes écoulées depuis qu'il monte dans le train (0 : il ne monte pas ; négatif : il attend son tour). */
  const voyageurs: { o: THREE.Object3D; x: number; z: number; attend: boolean; part: number }[] = []
  /** Les bonshommes sont plus gros que nature : sur un téléphone, à leur taille de jouet, ils ne faisaient que 15 pixels de haut. */
  const GROS = 1.75
  const HAUT_SIGNAL = 80
  let signal: THREE.Object3D | null = null
  const MONTEE = 1
  /** Ils montent l'un après l'autre, à ce nombre de secondes d'intervalle. */
  const CHACUN_SON_TOUR = 0.5
  /** Ce qui bouge se fond une fois toutes les teintes connues : ces mises en place attendent la fin. */
  const mobiles: (() => void)[] = []
  const commune = new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true })
  /** Les voyageurs du quai : à part, pour les éclairer la nuit. */
  const habits = commune.clone()
  const fondre = (o: THREE.Object3D) => fusionner(o, { peintes: new Set(teintes.values()), commune })
  /** Tout ce qui ne bouge pas, réuni à la fin en quelques objets. */
  const fixe = new THREE.Group()
  const reperes: Pays['reperes'] = []
  /** Hauteur du point regardé par les parcours, et fenêtres, dans le repère de chaque chose. */
  const VISEES: Record<Decor['genre'], { point: [number, number, number]; fenetres: [number, number, number][] }> = {
    maison: { point: [0, 17, 0], fenetres: [[9, 14, -20.4], [23.4, 14, 0]] },
    gare: { point: [0, 18, 2], fenetres: [[-26, 15, -16.4], [26, 15, -16.4]] },
    ferme: { point: [-20, 17, 14], fenetres: [[-20, 25, -9.4]] },
    moulin: { point: [0, 37, 0], fenetres: [[0, 42, -19.4]] },
    etang: { point: [0, 1.6, 0], fenetres: [] },
    tunnel: { point: [0, 93, 0], fenetres: [] },
    arbre: { point: [0, 40, 0], fenetres: [] },
    fleurs: { point: [0, 3.5, 0], fenetres: [] },
    animal: { point: [0, 16, 0], fenetres: [] },
    // La route et ses barrières se dessinent avec la voie : ici, seulement de quoi la repérer.
    passage: { point: [0, 12, 0], fenetres: [] },
  }
  /** Ce qu'il reste d'élan à chaque coin touché, de 1 (à l'instant) à 0. */
  const elan: Record<CoinVivant, number> = { ferme: 0, moulin: 0, etang: 0 }
  let troupeau: THREE.Object3D | null = null
  let hautDuSaut = SAUT
  let angleCanards = 0
  const vitesseAiles = () => 0.9 + elan.moulin * 9
  /** Vitesses relevées sur les objets eux-mêmes, d'une image à la suivante. */
  const tourne = { ailes: 0, canards: 0 }
  const angleDe = (c: { o: THREE.Object3D; cx: number; cz: number }) => Math.atan2((c.o.position.z - c.cz) / 0.8, c.o.position.x - c.cx)
  const vitesseCanards = () => 0.25 + elan.etang * 3
  const canards: { o: THREE.Object3D; cx: number; cz: number; r: number; phase: number }[] = []

  const maison = (variante: number): THREE.Group => {
    const g = new THREE.Group()
    const murs = ['#fff1d6', '#f7c9b0', '#cfe3f7', '#ffe08a'][variante % 4]!
    const toit = ['#d63a2f', '#2a5fb0', '#8a4a2b', '#d63a2f'][(variante >> 2) % 4]!
    g.add(bloc(mat(murs), 44, 34, 38, 0, 0, 0, true))
    const t = piece(pyramide, mat(toit), 36, 24, 36, 0, 46, 0, true)
    t.rotation.y = Math.PI / 4
    g.add(t, bloc(mat('#8a4a2b'), 9, 17, 1.5, -9, 0, -19.4), bloc(fenetre, 10, 10, 1.5, 9, 14, -19.4), bloc(fenetre, 1.5, 10, 10, 22.4, 14, 0), bloc(mat(toit), 6, 14, 6, 10, 44, 6))
    return g
  }

  const gare = (): THREE.Group => {
    const g = new THREE.Group()
    // Le quai longe la voie (côté -z), le bâtiment est derrière.
    g.add(
      bloc(mat('#c9c4b8'), 118, 6, 26, 0, 0, -45),
      bloc(mat('#f2b632'), 118, 0.6, 3, 0, 6, -55),
      bloc(mat('#fff1d6'), 86, 36, 34, 0, 0, 2, true),
      bloc(mat('#4d5d73'), 100, 5, 62, 0, 36, -10, true),
      bloc(mat('#4d5d73'), 22, 16, 22, 0, 41, 2, true),
      bloc(mat('#8a4a2b'), 12, 20, 1.5, 0, 6, -15.4),
      bloc(fenetre, 14, 11, 1.5, -26, 15, -15.4),
      bloc(fenetre, 14, 11, 1.5, 26, 15, -15.4),
      bloc(mat('#f4dc3a'), 30, 8, 1.5, 0, 43, -9.4),
      bloc(mat('#8a4a2b'), 22, 2, 7, -36, 11, -40),
      bloc(mat('#22302a'), 2, 30, 2, 50, 6, -42),
    )
    const horloge = piece(rond, mat('#ffffff'), 5, 1.2, 5, 0, 49, -9.4)
    horloge.rotation.x = Math.PI / 2
    g.add(horloge, piece(perle, fenetre, 4, 4, 4, 50, 38, -42), bloc(mat('#22302a'), 3, 28, 3, 48, 36, -37), bloc(mat('#22302a'), 3, 28, 3, -48, 36, -37))
    return g
  }

  const animal = (corps: string, tete: string, taille2: number): THREE.Group => {
    const g = new THREE.Group()
    g.add(
      piece(perle, mat(corps), 8 * taille2, 6 * taille2, 5.5 * taille2, 0, 9 * taille2, 0),
      piece(perle, mat(tete), 3.6 * taille2, 3.6 * taille2, 3.4 * taille2, 8.5 * taille2, 12 * taille2, 0),
      bloc(mat('#3a2a20'), 10 * taille2, 5 * taille2, 6 * taille2, 0, 0, 0),
    )
    return g
  }

  const ferme = (): THREE.Group => {
    const g = new THREE.Group()
    g.add(bloc(mat('#c0392b'), 54, 34, 44, -20, 0, 14, true))
    const toit = piece(prisme, mat('#5b4636'), 16, 58, 28, -20, 42, 14, true)
    toit.rotation.z = Math.PI / 2
    g.add(toit, bloc(mat('#ffffff'), 18, 22, 1.5, -20, 0, -8.4), bloc(fenetre, 9, 8, 1.5, -20, 25, -8.4))
    // L'enclos et ses bêtes.
    for (const [x, z, l, p] of [[30, -40, 80, 2.5], [30, 30, 80, 2.5], [-10, -5, 2.5, 70], [70, -5, 2.5, 70]] as const) {
      g.add(bloc(mat('#e8d6b0'), l, 3, p, x, 6, z))
    }
    const vache = animal('#ffffff', '#3a2a20', 1.25)
    vache.position.set(38, 0, -18)
    vache.add(piece(perle, mat('#3a2a20'), 4.5, 3, 4, -3, 15, 3.5))
    const vache2 = animal('#b0703c', '#ffffff', 1.15)
    vache2.position.set(52, 0, 12)
    vache2.rotation.y = 2.2
    const cochon = animal('#f4a7b9', '#f4a7b9', 0.8)
    cochon.position.set(18, 0, 10)
    cochon.rotation.y = -1
    // Les bêtes répondent au doigt, toutes ensemble : elles ne se fondent pas dans le décor fixe.
    const betes = new THREE.Group()
    betes.add(vache, vache2, cochon)
    g.userData.betes = betes
    for (const [x, z, r] of [[26, -26, 0.5], [60, -24, 2.6], [44, 20, 4]] as const) {
      const mouton = animal('#fdfdf6', '#2b2b2b', 0.75)
      mouton.position.set(x, 0, z)
      mouton.rotation.y = r
      betes.add(mouton)
    }
    return g
  }

  const moulin = (): THREE.Group => {
    const g = new THREE.Group()
    g.add(piece(fut, mat('#fff8ea'), 22, 74, 22, 0, 37, 0, true), piece(cone, mat('#d63a2f'), 21, 22, 21, 0, 85, 0, true), bloc(mat('#8a4a2b'), 9, 16, 1.5, 0, 0, -21.6), bloc(fenetre, 7, 8, 1.5, 0, 42, -18.4))
    const helice = new THREE.Group()
    helice.position.set(0, 66, -22)
    for (let i = 0; i < 4; i++) {
      const bras = new THREE.Group()
      bras.rotation.z = (i * Math.PI) / 2
      bras.add(bloc(mat('#8a4a2b'), 2.4, 46, 1.6, 0, 0, 0), bloc(mat('#ffffff'), 13, 34, 1, 5.5, 10, 0.6, true))
      helice.add(bras)
    }
    helice.add(piece(perle, mat('#f2b632'), 4, 4, 4, 0, 0, 0))
    // Les ailes tournent : elles ne se fondent pas dans le décor fixe.
    g.userData.mobile = helice
    return g
  }

  const etang = (x: number, z: number): THREE.Group => {
    const g = new THREE.Group()
    g.add(piece(rond, mat('#d9c79a'), 60, 1, 50, 0, 0.5, 0), piece(rond, eau, 54, 1, 44, 0, 1, 0))
    for (const [rx, rz] of [[-40, 22], [-34, 30], [44, -18]] as const) {
      g.add(bloc(mat('#4f9a4a'), 1.6, 20, 1.6, rx, 0, rz), bloc(mat('#6b4a2b'), 3, 8, 3, rx, 18, rz))
    }
    g.add(piece(rond, mat('#5fb060'), 8, 0.6, 8, 14, 1.8, 16), piece(perle, mat('#f48fb1'), 3, 2.4, 3, 14, 3.4, 16))
    for (let i = 0; i < 3; i++) {
      const canard = new THREE.Group()
      canard.add(piece(perle, mat(i === 0 ? '#ffffff' : '#f2d02b'), 5, 3.6, 3.6, 0, 4, 0), piece(perle, mat(i === 0 ? '#ffffff' : '#f2d02b'), 2.6, 2.6, 2.6, 4, 7.6, 0), piece(cone, mat('#f2932b'), 1.2, 3, 1.2, 7, 7.4, 0))
      canard.children[2]!.rotation.z = -Math.PI / 2
      const r = 18 + i * 9
      const phase = i * 2.1
      if (recueillir) {
        // Immobile : là où il se tient à l'ouverture, dans le repère de son étang.
        canard.position.set(Math.cos(phase) * r, 0.5, Math.sin(phase) * r * 0.8)
        canard.rotation.y = -phase - Math.PI / 2
        g.add(canard)
        continue
      }
      mobiles.push(() => {
        const o = fondre(canard)
        canards.push({ o, cx: x, cz: z, r, phase })
        groupe.add(o)
      })
    }
    return g
  }

  const arbre = (variante: number): THREE.Group => {
    const g = new THREE.Group()
    const h = 62 + (variante % 46)
    if (variante % 3 === 0) {
      // Un pommier rond, avec ses pommes.
      g.add(piece(rond, mat('#8a6234'), 5, h * 0.45, 5, 0, h * 0.22, 0), piece(feuillage, mat('#4fae4f'), h * 0.36, h * 0.34, h * 0.36, 0, h * 0.68, 0, true))
      for (const [a, b] of [[0.4, 0.5], [2.4, 0.9], [4.4, 0.6], [5.6, 1.1]] as const) {
        g.add(piece(grain, mat('#d63a2f'), 3.4, 3.4, 3.4, Math.cos(a) * h * 0.33, h * (0.52 + b * 0.2), Math.sin(a) * h * 0.33))
      }
    } else {
      g.add(piece(rond, mat('#8a6234'), 5, h * 0.3, 5, 0, h * 0.15, 0), piece(cone, mat(variante % 2 ? '#2f8f4e' : '#3fa45a'), h * 0.4, h * 0.6, h * 0.4, 0, h * 0.52, 0, true), piece(cone, mat(variante % 2 ? '#2f8f4e' : '#3fa45a'), h * 0.3, h * 0.5, h * 0.3, 0, h * 0.86, 0, true))
    }
    return g
  }

  const tunnel = (): THREE.Group => {
    const g = new THREE.Group()
    const feuilles = [mat('#3fa45a'), mat('#2f8f4e'), mat('#57b860')]
    for (let i = 0; i < 5; i++) {
      const arc = new THREE.Mesh(arche, feuilles[i % 3])
      arc.rotation.y = Math.PI / 2
      arc.position.x = (i - 2) * 23
      arc.castShadow = true
      g.add(arc)
    }
    // Quelques fleurs piquées dans le feuillage.
    for (let i = 0; i < 9; i++) {
      const a = 0.35 + (i * 2.4) / 8
      g.add(piece(grain, mat(['#ffffff', '#f48fb1', '#ffd54a'][i % 3]!), 4, 4, 4, ((i * 37) % 100) - 50, Math.sin(a) * 92, Math.cos(a) * 92))
    }
    return g
  }

  // Toutes les fleurs en un seul objet instancié.
  const bouquets = decor.filter((d) => d.genre === 'fleurs')
  const fleurs = new THREE.InstancedMesh(grain, new THREE.MeshStandardMaterial({ roughness: 0.8 }), bouquets.length * 6)
  const pose = new THREE.Object3D()
  const couleursFleurs = ['#ffffff', '#f48fb1', '#ffd54a', '#e2483d', '#b48be8'].map((c) => new THREE.Color(c))
  bouquets.forEach((d, i) => {
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05 + d.variante
      const r = k === 0 ? 0 : 7 + ((d.variante + k * 13) % 5)
      pose.position.set(d.x + Math.cos(a) * r, 3.5 + (k % 2) * 2, -d.y + Math.sin(a) * r)
      pose.scale.setScalar(3 + ((d.variante + k) % 3) * 0.6)
      pose.updateMatrix()
      fleurs.setMatrixAt(i * 6 + k, pose.matrix)
      fleurs.setColorAt(i * 6 + k, couleursFleurs[(d.variante + k) % couleursFleurs.length]!)
    }
  })
  groupe.add(fleurs)

  /**
   * La vache posée à la main, comme sur le bouton et le plan : blanche ou brune, à cornes et museau rose. Bien plus
   * grosse que dans l'enclos, pour se voir sur un téléphone ; centrée, elle tient dans la place qui lui est réservée.
   */
  const vachePosee = (variante: number): THREE.Group => {
    const [corps, tete, t] = ([['#ffffff', '#3a2a20', 2.8], ['#b0703c', '#b0703c', 2.7]] as const)[variante % 2]!
    const g = animal(corps, tete, t)
    for (const z of [-2, 2]) {
      g.add(piece(grain, mat('#22302a'), 1.4, 1.4, 1.4, 11.4 * t, 13.4 * t, z * t))
      const corne = piece(cone, mat('#e8d6b0'), 0.9 * t, 3.2 * t, 0.9 * t, 8 * t, 16.2 * t, z * 1.2 * t)
      corne.rotation.x = Math.sign(z) * 0.6
      g.add(corne)
    }
    g.add(piece(perle, mat('#f4a7b9'), 1.8 * t, 1.6 * t, 2.4 * t, 11.6 * t, 10.8 * t, 0))
    // La tête et le museau dépassent devant : la bête recule d'autant.
    for (const o of g.children) o.position.x -= 2.7 * t
    return g
  }

  if (recueillir) {
    bouquets.forEach((d, i) => {
      const bouquet = new THREE.Group()
      const pose = new THREE.Matrix4()
      const teinte = new THREE.Color()
      for (let k = 0; k < 6; k++) {
        const o = new THREE.Mesh(grain)
        fleurs.getMatrixAt(i * 6 + k, pose)
        fleurs.getColorAt(i * 6 + k, teinte)
        pose.decompose(o.position, o.quaternion, o.scale)
        o.material = mat(`#${teinte.getHexString()}`)
        bouquet.add(o)
      }
      recueillir(d, bouquet)
    })
  }

  for (const d of decor) {
    if (d.genre === 'fleurs' || d.genre === 'passage') continue
    const o =
      d.genre === 'maison' ? maison(d.variante)
      : d.genre === 'gare' ? gare()
      : d.genre === 'ferme' ? ferme()
      : d.genre === 'moulin' ? moulin()
      : d.genre === 'etang' ? etang(d.x, -d.y)
      : d.genre === 'tunnel' ? tunnel()
      : d.genre === 'animal' ? vachePosee(d.variante)
      : arbre(d.variante)
    o.position.set(d.x, 0, -d.y)
    o.rotation.y = (d.cap * Math.PI) / 180
    if (recueillir) {
      for (const k of ['betes', 'mobile']) if (o.userData[k]) o.add(o.userData[k] as THREE.Object3D)
      recueillir(d, o)
      continue
    }
    fixe.add(o)
    if (d.genre === 'gare') {
      // Les voyageurs attendent sur le quai : ils apparaissent et montent, donc ne sont pas fondus avec le reste.
      const quai = new THREE.Group()
      quai.position.copy(o.position)
      quai.rotation.copy(o.rotation)
      ;[['#d63a2f', -22], ['#2a5fb0', 4], ['#f2b632', 28]].forEach(([teinte, x], i) => {
        // De gros bonshommes de coffre à jouets : un fût de couleur, une tête ronde, deux yeux tournés vers la voie.
        const corps = new THREE.Group()
        corps.add(
          piece(fut, mat(teinte as string), 8, 20, 8, 0, 10, 0, true),
          piece(perle, mat('#f3c9a5'), 6.5, 6.5, 6.5, 0, 25.5, 0, true),
          piece(grain, mat('#22302a'), 1, 1, 1, -2.4, 26.5, -5.8),
          piece(grain, mat('#22302a'), 1, 1, 1, 2.4, 26.5, -5.8),
        )
        // Fondu en un seul objet : la scène a un budget, et un téléphone modeste le sent.
        const v = fusionner(corps, { peintes: new Set(teintes.values()), commune: habits })
        v.position.set(x as number, 6, -47 - (i % 2) * 4)
        v.scale.setScalar(GROS)
        quai.add(v)
        voyageurs.push({ o: v, x: x as number, z: v.position.z, attend: true, part: 0 })
      })
      // Le signal du quai : une flèche orange (l'enseigne est jaune) qui danse au-dessus de ceux qui attendent. Elle dit « arrête-toi là » sans un mot.
      const fleche = new THREE.Group()
      fleche.add(piece(cone, mat('#ff6a1f'), 10, 15, 10, 0, 0, 0, true))
      fleche.rotation.x = Math.PI
      fleche.position.set(4, HAUT_SIGNAL, -47)
      quai.add(fleche)
      signal = fleche
      groupe.add(quai)
      const vers = new THREE.Matrix4().makeRotationY(o.rotation.y).setPosition(d.x, 0, -d.y)
      reperes.push({ niveau: 'voyageur-pied', point: new THREE.Vector3(4, 6, -47).applyMatrix4(vers) }, { niveau: 'voyageur-tete', point: new THREE.Vector3(4, 6 + 32 * GROS, -47).applyMatrix4(vers) })
      reperes.push({ niveau: 'quai', point: new THREE.Vector3(4, 26, -47).applyMatrix4(new THREE.Matrix4().makeRotationY(o.rotation.y).setPosition(d.x, 0, -d.y)) })
    }
    const betes = o.userData.betes as THREE.Group | undefined
    if (betes) {
      mobiles.push(() => {
        const pre = new THREE.Group()
        pre.position.copy(o.position)
        pre.rotation.copy(o.rotation)
        troupeau = fondre(betes)
        pre.add(troupeau)
        groupe.add(pre)
      })
    }
    const helice = o.userData.mobile as THREE.Group | undefined
    if (helice) {
      mobiles.push(() => {
        const tournant = fondre(helice)
        const socle = new THREE.Group()
        socle.position.copy(o.position)
        socle.rotation.copy(o.rotation)
        socle.add(tournant)
        ailes.push(tournant)
        groupe.add(socle)
      })
    }
  }
  if (recueillir) return null

  for (const d of decor) {
    const vers = new THREE.Matrix4().makeRotationY((d.cap * Math.PI) / 180).setPosition(d.x, 0, -d.y)
    const visee = VISEES[d.genre]
    reperes.push({ niveau: d.genre, point: new THREE.Vector3(...visee.point).applyMatrix4(vers) })
    if (d.genre === 'ferme') reperes.push({ niveau: 'betes', point: new THREE.Vector3(38, 12, -10).applyMatrix4(vers) })
    for (const f of visee.fenetres) reperes.push({ niveau: 'fenetre', point: new THREE.Vector3(...f).applyMatrix4(vers) })
  }

  // Au loin : collines, montagnes enneigées. Assez loin pour ne jamais toucher la voie.
  const lointain = new THREE.Group()
  lointain.position.copy(centre)
  fixe.add(lointain)
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.3
    const r = taille * (1.9 + ((i * 7) % 5) * 0.16)
    const l = taille * (0.42 + ((i * 3) % 4) * 0.1)
    lointain.add(piece(boule, mat(['#5fb060', '#6cbd68', '#4fa458'][i % 3]!), l, l * 0.42, l, Math.cos(a) * r, 0, Math.sin(a) * r))
  }
  for (const [a, h] of [[2.3, 1], [2.75, 0.72], [5.1, 0.85]] as const) {
    const r = taille * 3.1
    const haut = taille * 1.15 * h
    lointain.add(piece(cone, mat('#7f93a8'), haut * 0.75, haut, haut * 0.75, Math.cos(a) * r, haut / 2, Math.sin(a) * r), piece(cone, mat('#ffffff'), haut * 0.75 * 0.36, haut * 0.36, haut * 0.75 * 0.36, Math.cos(a) * r, haut * 0.823, Math.sin(a) * r))
  }

  // Le ciel : nuages qui dérivent, ballon, avion, soleil ; étoiles et lune la nuit.
  const blanc = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, fog: false })
  const nuages = new THREE.Group()
  nuages.position.copy(centre)
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + 0.4
    const r = taille * (1.5 + (i % 3) * 0.55)
    const n = new THREE.Group()
    const s = taille * (0.1 + (i % 3) * 0.03)
    n.add(piece(perle, blanc, s * 1.5, s * 0.6, s, 0, 0, 0), piece(perle, blanc, s, s * 0.7, s * 0.8, s * 0.9, s * 0.2, 0), piece(perle, blanc, s * 0.9, s * 0.55, s * 0.7, -s, s * 0.1, 0))
    n.position.set(Math.cos(a) * r, taille * (0.42 + (i % 4) * 0.1), Math.sin(a) * r)
    n.rotation.y = -a + Math.PI / 2
    nuages.add(n)
  }

  const formeBallon = new THREE.Group()
  const cb = taille * 0.11
  formeBallon.add(piece(boule, mat('#e2483d'), cb, cb * 1.15, cb, 0, 0, 0), piece(boule, mat('#ffd54a'), cb * 1.01, cb * 0.4, cb * 1.01, 0, 0, 0), bloc(mat('#8a4a2b'), cb * 0.4, cb * 0.32, cb * 0.4, 0, -cb * 1.75, 0), bloc(mat('#8a4a2b'), cb * 0.05, cb * 0.7, cb * 0.05, 0, -cb * 1.5, 0))
  const ballonBase = new THREE.Vector3(centre.x - taille * 0.85, taille * 0.5, centre.z - taille * 0.75)

  const avion = new THREE.Group()
  const ca = taille * 0.05
  const formeAvion = new THREE.Group()
  formeAvion.add(piece(boule, mat('#f2b632'), ca * 2, ca * 0.5, ca * 0.5, 0, 0, 0), bloc(mat('#d63a2f'), ca * 0.8, ca * 0.1, ca * 3.4, ca * 0.2, 0, 0), bloc(mat('#d63a2f'), ca * 0.5, ca * 0.1, ca * 1.3, -ca * 1.7, ca * 0.1, 0), bloc(mat('#d63a2f'), ca * 0.5, ca * 0.6, ca * 0.1, -ca * 1.7, ca * 0.1, 0))

  // Toutes les teintes sont connues : on réunit le décor fixe, puis chaque chose qui bouge.
  groupe.add(fondre(fixe))
  for (const poser of mobiles) poser()
  const nuagesFondus = fusionner(nuages)
  const ballon = fondre(formeBallon)
  ballon.position.copy(ballonBase)
  const corpsAvion = fondre(formeAvion)
  avion.add(corpsAvion)
  groupe.add(nuagesFondus, ballon, avion)
  const placerAvion = (t: number) => {
    const a = t * 0.16
    const r = taille * 1.25
    avion.position.set(centre.x + Math.cos(a) * r, taille * 0.62, centre.z + Math.sin(a) * r)
    // Le nez (local +x) suit la tangente du cercle.
    avion.rotation.y = -a - Math.PI / 2
    corpsAvion.rotation.x = -0.25
  }
  placerAvion(0)

  const astre = (couleur: string, a: number, hauteur: number): THREE.Mesh => {
    const o = new THREE.Mesh(boule, new THREE.MeshBasicMaterial({ color: couleur, fog: false }))
    o.scale.setScalar(taille * 0.32)
    o.position.set(centre.x + Math.cos(a) * taille * 6, taille * hauteur, centre.z + Math.sin(a) * taille * 6)
    return o
  }
  const soleil = astre('#ffe27a', 4.0, 2.2)
  const lune = astre('#fff6d0', 4.4, 1.9)
  const sommets: number[] = []
  const hasard = creerAlea(1912)
  for (let i = 0; i < 260; i++) {
    // Tirage à graine fixe : les mêmes étoiles chaque nuit.
    const a = hasard() * Math.PI * 2
    const elevation = 0.06 + hasard() * 1.3
    const r = taille * 7
    sommets.push(centre.x + Math.cos(a) * Math.cos(elevation) * r, Math.sin(elevation) * r, centre.z + Math.sin(a) * Math.cos(elevation) * r)
  }
  const etoiles = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sommets, 3)),
    new THREE.PointsMaterial({ color: '#ffffff', size: 2.2 * Math.min(window.devicePixelRatio, 2), sizeAttenuation: false, fog: false }),
  )
  groupe.add(soleil, lune, etoiles)

  const definirNuit = (nuit: boolean) => {
    // La lampe du quai les éclaire : sans elle, on ne voyait plus qui attend.
    habits.color.setScalar(nuit ? 2.4 : 1)
    etoiles.visible = nuit
    lune.visible = nuit
    soleil.visible = !nuit
    fenetre.emissiveIntensity = nuit ? 1.6 : 0
    fenetre.color.set(nuit ? '#ffe9a8' : '#bfe3f2')
    blanc.color.set(nuit ? '#5d6c94' : '#ffffff')
  }
  definirNuit(false)

  const pays: Pays = {
    groupe,
    reperes,
    definirNuit,
    definirVoyageurs(combien, dEmblee = false) {
      voyageurs.forEach((v, i) => {
        const attend = i < combien
        // Celui qui cesse d'attendre monte dans le train : il avance vers la voie en rapetissant. Sans animation, il n'est plus là.
        if (v.attend && !attend && !calme && !dEmblee) v.part = -1e-6 - i * CHACUN_SON_TOUR
        else if (attend || calme || dEmblee) v.part = 0
        v.attend = attend
        if (signal) signal.visible = combien > 0
        if (v.part === 0) {
          v.o.visible = attend
          v.o.scale.setScalar(GROS)
          v.o.position.set(v.x, 6, v.z)
        }
      })
    },
    voyageursEnMontee: () => voyageurs.filter((v) => v.part !== 0).length,
    voyageursVisibles: () => voyageurs.filter((v) => v.o.visible && v.part === 0).length,
    signalVisible: () => signal?.visible ?? false,
    reagir(coin, haut = SAUT) {
      if (coin === 'ferme') hautDuSaut = Math.max(SAUT, Math.min(3 * SAUT, haut))
      // En mouvements réduits rien ne s'anime : aucun élan à prendre.
      if (!calme) elan[coin] = 1
    },
    mouvements: () => ({ betes: troupeau?.position.y ?? 0, ...tourne }),
    animer(t, dt) {
      const avant = { aile: ailes[0]?.rotation.z ?? 0, canard: canards[0] ? angleDe(canards[0]) : 0 }
      for (const a of ailes) a.rotation.z += dt * vitesseAiles()
      angleCanards += dt * vitesseCanards()
      if (troupeau) {
        // Touchées : trois sauts, de moins en moins hauts. Sinon, un petit bond de temps en temps : elles invitent à les toucher.
        const seul = (t + INVITATION - 2.5) % INVITATION
        troupeau.position.y =
          elan.ferme > 0 ? Math.abs(Math.sin((1 - elan.ferme) * Math.PI * 3)) * hautDuSaut * elan.ferme
          : seul < 0.45 ? Math.sin((seul / 0.45) * Math.PI) * 14
          : 0
      }
      elan.ferme = Math.max(0, elan.ferme - dt / 1.6)
      elan.moulin = Math.max(0, elan.moulin - dt / 4)
      elan.etang = Math.max(0, elan.etang - dt / 3)
      if (signal && !calme) signal.position.y = HAUT_SIGNAL + Math.sin(t * 4) * 5
      voyageurs.forEach((v, i) => {
        if (v.part !== 0) {
          v.part += dt
          const k = Math.max(0, Math.min(1, v.part / MONTEE))
          v.o.position.set(v.x, 6 + Math.sin(k * Math.PI) * 9, v.z - k * 26)
          v.o.scale.setScalar(GROS * (1 - k * 0.75))
          if (k >= 1) {
            v.part = 0
            v.o.visible = false
          }
        } else if (v.attend) {
          // En attendant, ils sautillent chacun à son rythme : on les remarque de loin.
          v.o.position.y = 6 + Math.abs(Math.sin(t * 3.2 + i * 1.9)) * 5
        }
      })
      nuagesFondus.rotation.y += dt * 0.012
      ballon.position.set(ballonBase.x + Math.sin(t * 0.07) * taille * 0.15, ballonBase.y + Math.sin(t * 0.5) * taille * 0.02, ballonBase.z)
      placerAvion(t)
      for (const c of canards) {
        const a = angleCanards + c.phase
        c.o.position.set(c.cx + Math.cos(a) * c.r, 0.5, c.cz + Math.sin(a) * c.r * 0.8)
        c.o.rotation.y = -a - Math.PI / 2
      }
      if (dt > 0) {
        tourne.ailes = ((ailes[0]?.rotation.z ?? 0) - avant.aile) / dt
        const pas = canards[0] ? angleDe(canards[0]) - avant.canard : 0
        tourne.canards = Math.atan2(Math.sin(pas), Math.cos(pas)) / dt
      }
    },
  }
  // Une première pose : sans animation (mouvements réduits), chacun est à sa place.
  pays.animer(0, 0)
  return pays
}
