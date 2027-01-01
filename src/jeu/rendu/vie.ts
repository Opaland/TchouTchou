/**
 * La vie autour des gares, dessinée : les formes d'« En relief » (`babylon/decors.ts`), animées par `babylon/vie.ts`.
 * Ce qui ne bouge pas est fondu en quelques objets ; ce qui bouge est un modèle répété : une mare ou une vache de
 * plus ne coûte aucun appel à la carte graphique.
 */
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import type { Scene } from '@babylonjs/core/scene'
import type { Decor } from '../../domaine/decor'
import { poser } from '../../babylon/atelier'
import { bete, construireDecor, MOYEU, placeDe, type Espece } from '../../babylon/decors'
import { peindre, versDroite } from '../../babylon/peindre'
import { reunir, type Lot, type Solide } from '../../babylon/solides'
import { donnerVie, type Vie } from '../../babylon/vie'
import { brouter, RONDS, rondsDansLEau, TROUPEAU, voixDe, type CoinDeVie, type VoixDuCoin } from '../domaine/vie-gares'
import { auSol, peinture, tourne, tourner, U } from './outils'

/** Ce qui vit dans le pays de la fiche, et la gare dont il salue les trains. */
export interface DecorVivant {
  gare: string
  decor: Decor
}

export interface VieDuJeu {
  /** Ce qui ne bouge pas. */
  fixes: Mesh[]
  /** Ce qui porte une ombre, fixe ou non. */
  ombres: Mesh[]
  /** Un train est à quai : les bêtes sautent, le moulin s'emballe, les canards filent. */
  saluer: (gare: string) => void
  /** Ce que le doigt touche dans la scène : le coin le mieux visé répond, si `permis` à cette distance. `ecran` : un point de la scène, en pixels. */
  toucher: (x: number, y: number, ecran: (p: Vector3) => { x: number; y: number }, permis?: (d: number) => boolean) => VoixDuCoin | null
  animer: (dt: number) => void
  /** Pour les parcours : chaque coin et ses quatre bords au sol, combien de fois il a répondu, et jusqu'où ses bêtes sautent (mm). */
  coins: () => Array<{ gare: string; genre: string; ou: Vector3; bords: Vector3[]; reponses: number; saut: number; ailes: number }>
  /** Pour les parcours : ce qui vient de la fiche, avec les sommets peints autour de sa place. */
  choses: (annonces: ReadonlySet<Decor>) => Array<{ sorte: string; x: number; y: number; sommets: number }>
}

/** Un coin, d'où qu'il vienne. */
interface Coin {
  gare: string
  genre: CoinDeVie['genre'] | 'ferme' | 'animal'
  decor: Decor
  echelle: number
  hauteur: number
  /** Les canards d'un coin du jeu sont plus gros que ceux de la fiche : vus d'en haut, ils ne faisaient que 7 pixels. */
  canard: number
  vie: Vie
  reponses: number
}

/** Un modèle et les places où il se répète. */
interface Modele {
  maillages: Mesh[]
  tampon: Float32Array
  sommets: number
}

const BETES: ReadonlySet<Coin['genre']> = new Set(['vaches', 'moutons', 'animal'])
const CANARD = 1.9
/** Le saut de joie des bêtes, en millimètres : vu d'en haut, celui d'« En relief » passerait inaperçu. */
const JOIE = 62
/** L'appui compte jusqu'à cette distance du coin, en pixels. */
const DOIGT = 44
/** Le dessus de l'eau d'une mare, et ses demi-largeurs, dans `babylon/decors.ts`. */
const EAU = { haut: 1.5, x: 54, z: 44 }

const agrandir = (solides: Solide[], k: number): Solide[] => {
  for (const s of solides) for (let i = 0; i < s.positions.length; i++) s.positions[i]! *= k
  return solides
}

/** Les ailes et les têtes tournent autour d'un axe de côté. */
const COTE = new Vector3(0, 0, 1)
const HAUT = Vector3.Up()
/** Une chose agrandie, tournée puis posée ; `avant` : ce qui lui arrive d'abord dans son propre repère. */
function placer(x: number, y: number, z: number, cap: number, echelle: number, avant?: Matrix): Matrix {
  const m = Matrix.Compose(new Vector3(echelle, echelle, echelle), Quaternion.RotationAxis(HAUT, tourner(cap)), auSol(x, y, z))
  return avant ? avant.multiply(m) : m
}

/** `fige` : personne ne bouge, chacun est à sa place. */
export function creerVie(scene: Scene, coins: readonly CoinDeVie[], pays: readonly DecorVivant[], fige: boolean): VieDuJeu {
  const vieDe = (d: Decor) => donnerVie([d], [0, 0, 0], 0, fige)
  const decorDe = (c: CoinDeVie): Decor => ({ genre: c.genre === 'vaches' || c.genre === 'moutons' ? 'animal' : c.genre, x: c.x, y: c.y, cap: c.cap, rayon: c.rayon, variante: 0 })
  const tous: Coin[] = [
    ...coins.map((c) => ({ gare: c.gare, genre: c.genre, decor: decorDe(c), echelle: c.echelle, hauteur: c.hauteur, canard: CANARD })),
    ...pays.map(({ gare, decor }) => ({ gare, genre: decor.genre as Coin['genre'], decor, echelle: 1, hauteur: 30, canard: 1 })),
  ].map((c) => ({ ...c, vie: vieDe(c.decor), reponses: 0 }))

  const matiereDe = (lot: Lot) => peinture(scene, lot.matiere?.couleur ?? '#ffffff', { genre: lot.matiere?.sorte === 'vitre' ? 'vitre' : lot.matiere ? 'eau' : 'mat' })
  const dessiner = (nom: string, solides: Solide[]) => reunir(solides).map((lot) => {
    const matiere = matiereDe(lot)
    const m = peindre(scene, `${nom}-${matiere.name}`, lot, matiere, { placer: versDroite, teintes: !lot.matiere })
    m.metadata = { ombre: lot.ombre }
    return m
  })

  const fixes = dessiner('vie', tous.flatMap(({ genre, decor, echelle }) => {
    if (genre === 'vaches' || genre === 'moutons' || genre === 'animal') return []
    const { lieu, tour } = placeDe(decor)
    return poser(agrandir(construireDecor(decor).fixe, echelle), lieu, tour)
  }))
  for (const m of fixes) m.freezeWorldMatrix()

  const modeles: Modele[] = []
  /** Un modèle répété `n` fois ; sans personne à montrer, rien n'est construit. */
  const repeter = (n: number, maillages: () => Mesh[]): Modele | null => {
    if (n === 0) return null
    const liste = maillages()
    const tampon = new Float32Array(n * 16)
    for (let i = 0; i < n; i++) Matrix.IdentityReadOnly.copyToArray(tampon, i * 16)
    for (const m of liste) {
      m.isPickable = false
      m.alwaysSelectAsActiveMesh = true
      m.thinInstanceSetBuffer('matrix', tampon, 16, false)
    }
    const modele = { maillages: liste, tampon, sommets: liste.reduce((s, m) => s + m.getTotalVertices(), 0) }
    modeles.push(modele)
    return modele
  }
  /** Toutes les pièces d'un modèle qui bouge portent l'ombre, ou aucune : un seul objet. */
  const dUnBloc = (solides: Solide[], ombre: boolean) => solides.map((s) => ({ ...s, ombre }))

  const moulins = tous.filter((c) => c.genre === 'moulin')
  const mares = tous.filter((c) => c.genre === 'etang')
  const fermes = tous.filter((c) => c.genre === 'ferme')
  const betes = tous.flatMap((coin): Array<{ coin: Coin; espece: Espece; x: number; y: number; cap: number }> => {
    if (coin.genre === 'animal') return [{ coin, espece: coin.decor.variante % 2 ? 'brune' : 'blanche', ...coin.decor }]
    if (coin.genre !== 'vaches' && coin.genre !== 'moutons') return []
    return TROUPEAU.map((b, i) => ({ coin, espece: coin.genre === 'moutons' ? 'mouton' : i % 2 ? 'brune' : 'tachetee', x: coin.decor.x + b.x * coin.echelle, y: coin.decor.y + b.y * coin.echelle, cap: b.cap }))
  })

  // Les ailes tournent sans cesse : leur ombre se referait à chaque image.
  const ailes = repeter(moulins.length, () => dessiner('ailes', dUnBloc(construireDecor({ genre: 'moulin', variante: 0 }).ailes, false)))
  const formes = construireDecor({ genre: 'etang', variante: 0 }).canards
  // Deux robes : le premier est blanc, les autres sont jaunes.
  const canards = [
    { rangs: [0], modele: repeter(mares.length, () => dessiner('canard', dUnBloc(formes[0]!.forme, false))) },
    { rangs: formes.map((_, i) => i).slice(1), modele: repeter(mares.length * (formes.length - 1), () => dessiner('canard', dUnBloc(formes[1]!.forme, false))) },
  ]
  const ronds = repeter(mares.length * RONDS, () => [tourne(scene, peinture(scene, '#d3f0fb', { genre: 'eau' }), [[0.86, 0], [1, 0]])])
  const enclos = repeter(fermes.length, () => dessiner('betes', dUnBloc(construireDecor({ genre: 'ferme', variante: 0 }).betes, true)))
  const troupeaux = (['blanche', 'brune', 'tachetee', 'mouton'] as const).map((espece) => {
    const siennes = betes.filter((b) => b.espece === espece)
    const forme = bete(espece)
    return {
      siennes,
      forme,
      corps: repeter(siennes.length, () => dessiner('bete', dUnBloc(forme.corps, true))),
      tete: repeter(siennes.length, () => dessiner('tete', dUnBloc(forme.tete, true))),
    }
  })

  const ecrire = (m: Modele | null, i: number, matrice: Matrix) => m && matrice.copyToArray(m.tampon, i * 16)
  let heure = 0

  const mettreEnPlace = () => {
    const pose: number[] = []
    moulins.forEach(({ decor: d, echelle: e, vie }, i) => {
      const moyeu = Matrix.RotationAxis(COTE, vie.instant.ailes).multiply(Matrix.Translation(MOYEU[0] * U, MOYEU[1] * U, -MOYEU[2] * U))
      ecrire(ailes, i, placer(d.x, d.y, 0, d.cap, e, moyeu))
    })
    const tailles = rondsDansLEau(heure)
    mares.forEach(({ decor: d, echelle: e, canard, vie }, i) => {
      for (const { rangs, modele } of canards) {
        rangs.forEach((rang, k) => {
          const { lieu: [x, y, z], tour } = vie.instant.canards[rang]!
          ecrire(modele, i * rangs.length + k, placer(d.x + (x - d.x) * e, d.y + (-z - d.y) * e, y * e, (tour * 180) / Math.PI, e * canard))
        })
      }
      tailles.forEach((k, j) => {
        // Arrivé à la rive, le rond s'enfonce au lieu de disparaître d'un coup.
        const y = EAU.haut + 0.35 - 2 * Math.max(0, (k - 0.86) / 0.14)
        ecrire(ronds, i * RONDS + j, Matrix.Scaling(EAU.x * U * k, 1, EAU.z * U * k).multiply(placer(d.x, d.y, y * e, d.cap, e)))
      })
    })
    fermes.forEach(({ decor: d, vie }, i) => {
      pose.push(vie.instant.betes)
      ecrire(enclos, i, placer(d.x, d.y, vie.instant.betes, d.cap, 1))
    })
    for (const { siennes, forme: { cou, taille }, corps, tete } of troupeaux) {
      siennes.forEach(({ coin, x, y, cap }, i) => {
        const saut = coin.vie.instant.vaches
        // Qui saute de joie ne broute pas. Immobile, l'une broute et les autres regardent.
        const k = saut > 0 ? 0 : brouter(fige ? 1.5 : heure, betes.findIndex((b) => b.coin === coin && b.x === x && b.y === y))
        // L'ombre suit chaque saut, mais la tête seulement par paliers : à mâcher sans cesse, elle la referait à chaque image.
        pose.push(saut, Math.round(k * 2))
        const penchee = Matrix.Translation(-cou[0] * U, -cou[1] * U, 0)
          .multiply(Matrix.RotationAxis(COTE, -0.95 * k))
          .multiply(Matrix.Translation((cou[0] + 1.1 * taille * k) * U, (cou[1] - 2.9 * taille * k) * U, 0))
        ecrire(corps, i, placer(x, y, saut, cap, coin.echelle))
        ecrire(tete, i, placer(x, y, saut, cap, coin.echelle, penchee))
      })
    }
    const cle = pose.join()
    for (const { maillages } of modeles) for (const m of maillages) {
      m.thinInstanceBufferUpdated('matrix')
      const donnees = m.metadata as { ombre?: boolean; pose?: string } | null
      if (donnees?.ombre) donnees.pose = cle
    }
  }
  mettreEnPlace()

  const repondre = (c: Coin) => {
    if (fige) return
    c.reponses++
    for (const coin of ['ferme', 'vache', 'moulin', 'etang'] as const) c.vie.reagir(coin, JOIE)
  }
  const milieu = (c: Coin) => auSol(c.decor.x, c.decor.y, c.hauteur / 2)

  return {
    fixes,
    ombres: [...fixes, ...modeles.flatMap((m) => m.maillages)].filter((m) => (m.metadata as { ombre?: boolean } | null)?.ombre),
    saluer: (gare) => tous.filter((c) => c.gare === gare).forEach(repondre),
    toucher(x, y, ecran, permis = () => true) {
      let vise: { coin: Coin; d: number } | null = null
      for (const coin of tous) {
        const p = ecran(milieu(coin))
        const d = Math.hypot(p.x - x, p.y - y)
        if (d < DOIGT && (!vise || d < vise.d)) vise = { coin, d }
      }
      if (!vise || !permis(vise.d)) return null
      repondre(vise.coin)
      // Même immobile (« moins d'animations »), il se fait entendre, comme « En relief ».
      return voixDe(vise.coin.genre)
    },
    animer(dt) {
      if (fige || tous.length === 0) return
      heure += dt
      for (const { vie } of tous) vie.animer(heure, dt)
      mettreEnPlace()
    },
    coins: () => tous.map((c) => ({ gare: c.gare, genre: c.genre, ou: milieu(c), bords: [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => auSol(c.decor.x + x! * c.decor.rayon, c.decor.y + y! * c.decor.rayon)), reponses: c.reponses, saut: c.genre === 'ferme' ? c.vie.instant.betes : BETES.has(c.genre) ? c.vie.instant.vaches : 0, ailes: c.vie.instant.ailes })),
    choses(annonces) {
      const peints = fixes.filter((m) => m.isEnabled()).map((m) => m.getVerticesData(VertexBuffer.PositionKind)!)
      return pays.map(({ decor: d }) => {
        const pres = (x: number, z: number) => Math.hypot(x / U - d.x, z / U - d.y) <= d.rayon + 30
        let sommets = 0
        for (const p of peints) for (let i = 0; i < p.length; i += 3) if (pres(p[i]!, p[i + 2]!)) sommets++
        for (const m of modeles) for (let i = 0; i < m.tampon.length; i += 16) if (pres(m.tampon[i + 12]!, m.tampon[i + 14]!)) sommets += m.sommets
        return { sorte: `${annonces.has(d) ? 'decor' : 'paysage'}:${d.genre}`, x: d.x, y: d.y, sommets }
      })
    },
  }
}
