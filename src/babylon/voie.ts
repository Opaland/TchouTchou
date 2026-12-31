/** La voie d'un circuit dans le nouveau moteur : rails aux couleurs de la légende, garde-corps, piliers et tunnel. */
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { avancerPartiel, dejaPoses, enBiais, longueurElement, milieu as milieuDe, tracer, type Catalogue, type Circuit, type Pose } from '../domaine/circuit'
import { NIVEAUX, niveaux } from '../domaine/relief'
import type { Appui } from '../domaine/validation'
import { auSol, bloc, lineaire, peinture, tourner, U, type Peint } from '../jeu/rendu/outils'
import { CREUX, DESSUS, FENTE, RAIL, tisser, tissuVide, type Coupe, type Station, type Tissu } from '../jeu/rendu/voie'
import { LARGEUR_VOIE } from '../domaine/validation'
import type { Habit } from '../domaine/pieces'
import { construireHabit } from './habits'
import { peindre, versDroite } from './peindre'
import { bornes, type Solide } from './solides'

const RAINURE = lineaire('#7a5a2a')
const JOINT = lineaire(FENTE)
const TRAVERSE = lineaire('#5a3d1a')
/** Demi-largeur de la fente entre deux rails, en millimètres. */
const DEMI_FENTE = 1.2
/** Un trait en travers tous les 36 mm environ : ils défilent, et donnent la vitesse. */
const ENTRE_TRAITS = 36

/** Au-delà de ce nombre de pièces, la voie se dessine plus simplement. */
const GEANT = 150

/** Ferme la planche, debout en travers de la voie : du sol jusqu'au contour de la coupe. */
function boucher(t: Tissu, bout: Station, coupe: Coupe): void {
  const { pose: p } = bout
  const c = (p.cap * Math.PI) / 180
  const { r, g, b } = bout.couleur(DESSUS)
  const base = t.positions.length / 3
  coupe.forEach(([lat, haut], i) => {
    for (const h of [0, haut]) {
      t.positions.push((p.x - Math.sin(c) * lat) * U, (p.z + h) * U, (p.y + Math.cos(c) * lat) * U)
      t.uvs.push(lat / 160, h / 50)
      t.couleurs.push(r, g, b, 1)
    }
    if (i > 0) t.indices.push(base + 2 * i - 2, base + 2 * i, base + 2 * i - 1, base + 2 * i - 1, base + 2 * i, base + 2 * i + 1)
  })
}

/** Toute la voie en un seul objet : un circuit de deux cents rails ne coûte qu'un dessin. */
export function tissu(circuit: Circuit, cat: Catalogue, largeur: number): Tissu {
  const t = tissuVide()
  const { poses } = tracer(circuit, cat)
  const niv = niveaux(circuit, cat)
  const k = largeur / LARGEUR_VOIE
  const planche: Coupe = RAIL.map(([lat, h]) => [lat * k, h])
  // Le trait est peint sur le bois : il s'arrête au bord de chaque rainure.
  const traits: Coupe[] = [[-18.8, -16.5], [-9.5, 9.5], [16.5, 18.8]].map((bords) => bords.map((lat): [number, number] => [lat * k, DESSUS + 0.3]))
  // Un géant se regarde de loin : des courbes moins finement découpées, une coupe sans ses chanfreins et un trait d'un seul tenant l'allègent de plus de moitié.
  const geant = circuit.elements.length > GEANT
  if (geant) planche.splice(0, planche.length, ...planche.filter(([, h]) => h !== 10.5))
  if (geant) traits.splice(0, traits.length, traits[1]!)
  let parcouru = 0
  circuit.elements.forEach((el, i) => {
    const longueur = longueurElement(el, cat)
    if (!(longueur > 0)) return
    const debut = parcouru
    parcouru += longueur
    // Les Y d'un croisement portent deux voies qui se coupent : tout leur bois vient de `habiller`.
    if (enBiais(el)) return
    const bois = lineaire(NIVEAUX[niv[i]!].couleur)
    const a = (d: number, couleur: Station['couleur']): Station => ({ pose: avancerPartiel(poses[i]!, el, cat, d / longueur), s: debut + d, piece: i, couleur })
    const corps = (h: number) => (h === CREUX ? RAINURE : bois)
    // Une droite n'a besoin que de ses deux bouts ; courbes et rampes sont découpées finement.
    const pas = cat.get(el.piece)?.genre === 'droite' ? 1 : Math.max(2, Math.ceil(longueur / (geant ? 24 : 8)))
    const milieu = Array.from({ length: pas + 1 }, (_, j) => a(DEMI_FENTE + ((longueur - 2 * DEMI_FENTE) * j) / pas, corps))
    tisser(t, [a(0, () => JOINT), ...milieu, a(longueur, () => JOINT)], planche)
    // Aux deux bouts du chemin, le bois est plein : une voie qui ne se referme pas n'a pas l'air d'un tuyau.
    if (i === 0) boucher(t, a(0, () => bois), planche)
    if (i === circuit.elements.length - 1) boucher(t, a(longueur, () => bois), planche)
    // Rampes et pont ont un garde-corps : de loin comme de la cabine, on lit un pont.
    if (niv[i] !== 'sol') {
      const bord = lineaire(NIVEAUX[niv[i]!].bord)
      for (const cote of [-1, 1]) {
        const c = cote * (largeur / 2 + 1.2)
        tisser(t, milieu.map((s) => ({ ...s, couleur: () => bord })), [[c - 1.2, 2], [c - 1.2, DESSUS + 5], [c + 1.2, DESSUS + 5], [c + 1.2, 2]])
      }
    }
    const encre = Color3.Lerp(bois, TRAVERSE, 0.3)
    const n = Math.max(1, Math.round(longueur / ENTRE_TRAITS))
    for (let j = 0; j < n; j++) {
      const d = ((j + 0.5) * longueur) / n
      for (const trait of traits) tisser(t, [a(d - 1.8, () => encre), a(d + 1.8, () => encre)], trait)
    }
  })
  return t
}

/** Un pilier sous une jonction, avec son pied plus large. */
export function pilier(scene: Scene, couleur: Peint, p: Pick<Appui, 'x' | 'y' | 'z' | 'cap'>, largeur: number): Mesh[] {
  return [
    { taille: [largeur + 8, p.z, 30], milieu: p.z / 2 },
    { taille: [largeur + 16, 5, 38], milieu: 2.5 },
  ].map(({ taille, milieu }) => {
    const m = bloc(scene, couleur, taille.map((v) => v * U) as [number, number, number])
    m.position.copyFrom(auSol(p.x, p.y, milieu))
    m.rotation.y = tourner(p.cap)
    return m
  })
}

/** Longueur du passage, le long de la voie du dessous. */
const PASSAGE = 110
const PAROI = 8
/** Le toit s'arrête un peu sous le rail : les rampes redescendent dès le sommet, il les percerait. */
const JEU_SOUS_RAIL = 5

/**
 * Le tunnel du coffret sous un pont : deux joues de part et d'autre de la voie du dessous, et un
 * toit. Son passage suit `axe` : le train d'en bas roule entre les joues, sans rien traverser.
 */
export function tunnel(scene: Scene, couleur: Peint, p: Pick<Appui, 'x' | 'y' | 'z' | 'axe'>, largeur: number): Mesh[] {
  const haut = p.z - JEU_SOUS_RAIL
  const ecart = largeur / 2 + 14
  const place = new TransformNode('tunnel', scene)
  place.position.copyFrom(auSol(p.x, p.y))
  place.rotation.y = tourner(p.axe)
  const morceau = (h: number, prof: number, y: number, z: number) => bloc(scene, couleur, [PASSAGE * U, h * U, prof * U], { y: y * U, z: z * U, parent: place })
  return [...[-1, 1].map((cote) => morceau(haut, PAROI, haut / 2, cote * ecart)), morceau(5, 2 * ecart + PAROI, haut - 2.5, 0)]
}

/** Une pièce particulière du circuit : ce qu'elle est, et le milieu de son rail. */
export interface PiecePosee {
  habit: Habit
  longueur: number
  pose: Pose
  /** Un Y de croisement : pas de rail dessous, il fait la voie à lui seul. */
  croise?: true
}

/** `routes` : les passages à niveau posés à la main, qui habillent leur droite comme la pièce de la caisse. */
export function piecesPosees(circuit: Circuit, cat: Catalogue, routes: readonly Pose[] = []): PiecePosee[] {
  const { poses } = tracer(circuit, cat)
  const deja = dejaPoses(circuit.elements)
  const habiller = (piece: string, pose: Pose, croise = false): PiecePosee[] => {
    const type = cat.get(piece)
    return type?.habit ? [{ habit: type.habit, longueur: type.longueur ?? 0, pose, ...(croise ? { croise: true as const } : {}) }] : []
  }
  return [...circuit.elements.flatMap((el, i) => (deja.has(i) ? [] : habiller(el.piece, milieuDe(poses[i]!, el, cat), enBiais(el)))), ...routes.flatMap((r) => habiller('passage-a-niveau', r))]
}

/**
 * La hauteur donnée au rail de chaque pièce. Ici les rainures sont creusées pour de bon : une plaque ou une branche
 * aussi haute que le rail les boucherait, et les roues passeraient à travers. Leur dessus reste sous le fond des rainures.
 */
const RAIL_DE: Partial<Record<Habit, number>> = { plaque: CREUX - 0.5, 'y-un': CREUX - 1.5, 'y-deux': CREUX - 1.5, 'aiguillage-gauche': CREUX + 0.5, 'aiguillage-droit': CREUX + 0.5 }
/** Le bois nu de ces pièces, à la teinte que prend celui de la voie sous son fil. */
const BOIS_NU: Record<string, string> = { '#e6c88f': '#dcb26c' }

const former = (p: PiecePosee, largeur: number) => construireHabit(p.habit, p.longueur, largeur, p.croise ? DESSUS - 0.3 : (RAIL_DE[p.habit] ?? DESSUS), p.croise, p.pose.z <= 1)

/** Les coins de chaque pièce, à l'échelle de la scène : une route ou une plaque dépasse de la voie, et doit tenir dans l'image. */
export function coinsDesPieces(pieces: readonly PiecePosee[], largeur: number): Vector3[] {
  return pieces.flatMap((piece) => {
    const { min, max } = bornes(former(piece, largeur))
    const a = (piece.pose.cap * Math.PI) / 180
    return [min[0], max[0]].flatMap((x) =>
      [min[2], max[2]].map((z) => auSol(piece.pose.x + x * Math.cos(a) + z * Math.sin(a), piece.pose.y + x * Math.sin(a) - z * Math.cos(a), piece.pose.z + max[1])),
    )
  })
}

/** Routes et barrières, clochettes, arcs, plaques et aiguillages : tout ce qui dépasse du rail, en un seul objet. */
export function habiller(scene: Scene, pieces: readonly PiecePosee[], largeur: number): Mesh | null {
  const tas: Pick<Solide, 'positions' | 'normales'> & { teintes: string[] } = { positions: [], normales: [], teintes: [] }
  for (const piece of pieces) {
    const { pose } = piece
    const a = (pose.cap * Math.PI) / 180
    const [c, s] = [Math.cos(a), Math.sin(a)]
    for (const { positions: p, normales: n, matiere } of former(piece, largeur)) {
      // Du repère de la pièce (z à droite) à celui du plan, y vers le bas de la feuille.
      for (let i = 0; i < p.length; i += 3) {
        tas.positions.push(pose.x + p[i]! * c + p[i + 2]! * s, pose.z + p[i + 1]!, -pose.y - p[i]! * s + p[i + 2]! * c)
        tas.normales.push(n[i]! * c + n[i + 2]! * s, n[i + 1]!, -n[i]! * s + n[i + 2]! * c)
      }
      for (let i = 0; i < p.length; i += 9) tas.teintes.push(BOIS_NU[matiere.couleur] ?? matiere.couleur)
    }
  }
  if (tas.positions.length === 0) return null
  return peindre(scene, 'pieces', tas, peinture(scene, '#ffffff', { genre: 'laque' }), { placer: versDroite })
}
