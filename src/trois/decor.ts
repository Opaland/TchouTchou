import * as THREE from 'three'
import { poser, VITRE } from '../babylon/atelier'
import * as formes from '../babylon/decors'
import { reunir, type Solide, type V3 } from '../babylon/solides'
import { donnerVie, type Vie } from '../babylon/vie'
import type { Decor } from '../domaine/decor'
import { mailler } from './lots'

/**
 * Le pays autour de la voie, dans la vue three.js : les formes de `babylon/decors.ts` et la vie de `babylon/vie.ts`,
 * les mêmes que dans la nouvelle vue. Pour rester léger sur un téléphone, tout ce qui ne bouge pas est réuni en
 * quelques gros objets, la teinte portée par les sommets ; ce qui bouge fait un objet chacun.
 */
export interface Pays extends Omit<Vie, 'instant'> {
  groupe: THREE.Group
  definirNuit: (nuit: boolean) => void
  /** Un point par chose posée, et un par fenêtre : les parcours y regardent ce qui est peint. */
  reperes: { niveau: string; point: THREE.Vector3 }[]
}

const vers = (p: V3) => new THREE.Vector3(...p)

export function creerPays(decor: Decor[], centre: THREE.Vector3, taille: number, calme = false): Pays {
  const vie = donnerVie(decor, [centre.x, centre.y, centre.z], taille, calme)
  const { instant } = vie
  const groupe = new THREE.Group()

  const commune = new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true })
  /** Les voyageurs du quai : à part, pour les éclairer la nuit. */
  const habits = commune.clone()
  // Fenêtres, lampes : éteintes le jour, allumées la nuit.
  const fenetre = new THREE.MeshStandardMaterial({ color: VITRE.couleur, emissive: '#ffcf4a', emissiveIntensity: 0, roughness: VITRE.rugosite })
  const eau = new THREE.MeshStandardMaterial({ color: formes.EAU.couleur, roughness: formes.EAU.rugosite })
  const blanc = new THREE.MeshStandardMaterial({ color: formes.NUAGE.couleur, roughness: formes.NUAGE.rugosite, fog: false })
  const matieres = new Map([[VITRE, fenetre], [formes.EAU, eau], [formes.NUAGE, blanc]])
  const montrer = (solides: Solide[], parent: THREE.Object3D = groupe, peinte = commune): THREE.Group => {
    const g = new THREE.Group()
    for (const lot of reunir(solides)) g.add(mailler(lot, lot.matiere ? matieres.get(lot.matiere)! : peinte))
    parent.add(g)
    return g
  }

  const milieu: V3 = [centre.x, centre.y, centre.z]
  const fixe: Solide[] = poser(formes.lointain(taille), milieu)
  const troupeau: Solide[] = []
  let betes: THREE.Object3D | null = null
  const ailes: THREE.Object3D[] = []
  const canards: THREE.Object3D[] = []
  let voyageurs: THREE.Object3D[] = []
  let signal: THREE.Object3D | null = null
  for (const d of decor) {
    const forme = formes.construireDecor(d)
    const { lieu, tour } = formes.placeDe(d)
    fixe.push(...poser(forme.fixe, lieu, tour))
    troupeau.push(...poser(forme.vache, lieu, tour))
    canards.push(...forme.canards.map((c) => montrer(c.forme)))
    if (forme.betes.length === 0 && forme.ailes.length === 0 && d.genre !== 'gare') continue
    const socle = new THREE.Group()
    socle.position.copy(vers(lieu))
    socle.rotation.y = tour
    groupe.add(socle)
    if (forme.betes.length > 0) betes = montrer(forme.betes, socle)
    if (forme.ailes.length > 0) {
      const helice = montrer(forme.ailes, socle)
      helice.position.copy(vers(formes.MOYEU))
      ailes.push(helice)
    }
    if (d.genre === 'gare') {
      // Les voyageurs attendent sur le quai : ils apparaissent et montent, donc ne sont pas fondus avec le reste.
      voyageurs = formes.ATTENTE.map((_, i) => montrer(formes.voyageur(i), socle, habits))
      signal = montrer(formes.fleche(), socle)
    }
  }
  montrer(fixe)
  const vaches = montrer(troupeau)
  vaches.name = 'vaches'
  const nuages = montrer(formes.nuages(taille))
  nuages.position.copy(centre)
  const ballon = montrer(formes.ballon(taille))
  const avion = montrer(formes.avion(taille))

  const astre = (quoi: 'soleil' | 'lune'): THREE.Mesh => {
    const forme = formes.astre(quoi, taille)
    const o = mailler({ ...reunir([forme])[0]!, matiere: forme.matiere }, new THREE.MeshBasicMaterial({ color: forme.matiere.couleur, fog: false }))
    // Le disque suit le milieu du circuit, mais garde sa hauteur au-dessus du sol.
    o.position.set(centre.x, 0, centre.z)
    return o
  }
  const soleil = astre('soleil')
  const lune = astre('lune')
  const etoiles = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(formes.etoiles(taille), 3)),
    new THREE.PointsMaterial({ color: '#ffffff', size: 2.2 * Math.min(window.devicePixelRatio, 2), sizeAttenuation: false, fog: false }),
  )
  etoiles.position.set(centre.x, 0, centre.z)
  groupe.add(soleil, lune, etoiles)

  /** Chaque objet là où la vie du pays dit qu'il est. */
  const placer = () => {
    if (betes) betes.position.y = instant.betes
    vaches.position.y = instant.vaches
    for (const a of ailes) a.rotation.z = instant.ailes
    canards.forEach((o, i) => {
      const { lieu, tour } = instant.canards[i]!
      o.position.set(...lieu)
      o.rotation.y = tour
    })
    voyageurs.forEach((o, i) => {
      const { visible, lieu, taille } = instant.voyageurs[i]!
      o.visible = visible
      o.position.set(...lieu)
      o.scale.setScalar(taille)
    })
    if (signal) {
      signal.visible = instant.signal.visible
      signal.position.set(...instant.signal.lieu)
    }
    nuages.rotation.y = instant.nuages
    ballon.position.set(...instant.ballon)
    avion.position.set(...instant.avion.lieu)
    avion.rotation.y = instant.avion.tour
  }
  placer()

  const definirNuit = (nuit: boolean) => {
    // La lampe du quai les éclaire : sans elle, on ne voyait plus qui attend.
    habits.color.setScalar(nuit ? 2.4 : 1)
    etoiles.visible = nuit
    lune.visible = nuit
    soleil.visible = !nuit
    fenetre.emissiveIntensity = nuit ? 1.6 : 0
    fenetre.color.set(nuit ? '#ffe9a8' : VITRE.couleur)
    blanc.color.set(nuit ? '#5d6c94' : formes.NUAGE.couleur)
  }
  definirNuit(false)

  return {
    ...vie,
    groupe,
    reperes: formes.reperesDuPays(decor).map(({ niveau, point }) => ({ niveau, point: vers(point) })),
    definirNuit,
    definirVoyageurs(combien, dEmblee) {
      vie.definirVoyageurs(combien, dEmblee)
      placer()
    },
    animer(t, dt) {
      vie.animer(t, dt)
      placer()
    },
  }
}
