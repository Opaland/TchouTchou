import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { construireLocomotive, construireWagon } from '../../src/babylon/vehicules'
import { locomotive, LOCOMOTIVES } from '../../src/domaine/locomotives'
import { composerTrain, MARGE_TRAIN, type Materiel } from '../../src/domaine/materiel'
import { creerLocomotive, creerWagon, genreDessine, OEIL, reculsDeLaRame } from '../../src/trois/vehicules'
import { NIVEAUX } from '../../src/domaine/relief'
import { contraste } from '../../src/vues/couleurs'

const rame = (id: (typeof LOCOMOTIVES)[number]['id'], voitures: number) => [creerLocomotive(id), ...Array.from({ length: voitures }, (_, rang) => creerWagon(id, rang))]

/** La teinte de la première surface touchée en partant de `depuis` dans le sens `vers`. */
function teinteTouchee(caisse: THREE.Object3D, depuis: THREE.Vector3, vers: THREE.Vector3): string {
  const [t] = new THREE.Raycaster(depuis, vers).intersectObject(caisse, true)
  const objet = t!.object as THREE.Mesh
  const mat = objet.material as THREE.MeshStandardMaterial
  // Les peintures sont fondues en un seul objet : la teinte est alors celle des sommets de la face touchée.
  const teinte = mat.vertexColors ? new THREE.Color().fromBufferAttribute(objet.geometry.getAttribute('color'), t!.face!.a) : mat.color
  return `#${teinte.getHexString()}`
}

describe('les véhicules des huit trains', () => {
  it('la caisse porte une ombre ; ses vitres, ses phares, ses petits détails et les roues n’en portent pas', () => {
    const vues = new Set<boolean>()
    for (const l of LOCOMOTIVES) {
      const formes = [construireLocomotive(l.id), ...Array.from({ length: l.voitures }, (_, rang) => construireWagon(l.id, rang))]
      rame(l.id, l.voitures).forEach((v, i) => {
        const ombres = v.caisse.children.map((o) => o.castShadow)
        expect(ombres, `${l.nom}, véhicule ${i}`).toEqual(formes[i]!.caisse.map((lot) => lot.ombre))
        expect(ombres, `${l.nom}, véhicule ${i}`).toContain(true)
        ombres.forEach((o) => vues.add(o))
        expect(v.roues.some((r) => r.castShadow)).toBe(false)
      })
    }
    expect(vues.size).toBe(2)
  })

  it('aucun ne dépasse 46 mm, pantographe compris : tous passent sous le pont', () => {
    for (const l of LOCOMOTIVES) {
      rame(l.id, l.voitures).forEach((v, rang) => {
        const boite = new THREE.Box3().setFromObject(v.groupe)
        expect(boite.max.y, `${l.nom}, véhicule ${rang}`).toBeLessThanOrEqual(46)
        // Pas plus large que les roues d'un train de bois : il tient entre les garde-corps.
        expect(Math.max(-boite.min.x, boite.max.x), `${l.nom}, véhicule ${rang}`).toBeLessThanOrEqual(18)
      })
    }
  })

  it('la rame du tram-train a une cabine à chaque bout, et un seul pantographe, à l’avant', () => {
    const [tete, milieu, , queue] = rame('tramtrain', 3)
    const haut = (v: typeof tete) => new THREE.Box3().setFromObject(v!.groupe).max.y
    expect(haut(tete)).toBeGreaterThan(haut(queue) + 5)
    expect(haut(queue)).toBeCloseTo(haut(milieu), 1)
    // Le nez allonge la cabine du côté où elle regarde : devant pour la première, derrière pour la dernière.
    expect([tete!.avant, tete!.arriere]).toEqual([26, 24])
    expect([queue!.avant, queue!.arriere]).toEqual([24, 26])
    expect(milieu!.avant).toBeUndefined()
    // Et le dessin suit : le nez dépasse devant sur la première caisse, derrière sur la dernière.
    const boite = (v: typeof tete) => new THREE.Box3().setFromObject(v!.groupe)
    expect(boite(tete).max.z + boite(tete).min.z).toBeGreaterThan(0.1)
    expect(boite(queue).max.z + boite(queue).min.z).toBeLessThan(-0.1)
  })

  it('le train à grande vitesse a un nez effilé à chaque bout, et un pantographe à l’avant seulement', () => {
    const [tete, milieu, queue] = rame('grandeVitesse', 2)
    const boite = (v: typeof tete) => new THREE.Box3().setFromObject(v!.groupe)
    expect(boite(tete).max.y).toBeGreaterThan(boite(queue).max.y + 5)
    expect([queue!.avant, queue!.arriere]).toEqual([24, 36])
    expect(milieu!.avant).toBeUndefined()
    // La queue s'allonge vers l'arrière, comme la tête vers l'avant.
    expect(boite(queue).min.z).toBeLessThan(-34)
    expect(boite(tete).max.z).toBeGreaterThan(34)
    // Effilé : près de la pointe, il ne reste qu'une part de la largeur de la caisse.
    const pointe = boite(tete).max.z - 2
    let demiLargeur = 0
    tete!.groupe.updateMatrixWorld(true)
    tete!.caisse.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      const p = o.geometry.getAttribute('position')
      for (let i = 0; i < p.count; i++) if (p.getZ(i) > pointe) demiLargeur = Math.max(demiLargeur, Math.abs(p.getX(i)))
    })
    expect(demiLargeur).toBeGreaterThan(0)
    expect(demiLargeur).toBeLessThan(9)
  })

  it('le train à grande vitesse est orange à filets blancs, peints sur la caisse, et son pare-brise est couché sur le nez', () => {
    const [tete] = rame('grandeVitesse', 2)
    tete!.groupe.updateMatrixWorld(true)
    /** La première chose touchée en partant de `depuis` dans le sens `vers`. */
    const touche = (depuis: THREE.Vector3, vers: THREE.Vector3) => ({
      x: new THREE.Raycaster(depuis, vers).intersectObject(tete!.caisse, true)[0]!.point.x,
      couleur: teinteTouchee(tete!.caisse, depuis, vers),
    })
    const flanc = (y: number, z: number) => touche(new THREE.Vector3(100, y, z), new THREE.Vector3(-1, 0, 0))
    for (const z of [-30, -13.5, 0]) {
      expect(flanc(14.5, z).couleur, `filet bas à z=${z}`).toBe('#f4f6f8')
      expect(flanc(19, z).couleur, `orange à z=${z}`).toBe('#ff6600')
      expect(flanc(14.5, z).x, `sans marche à z=${z}`).toBeCloseTo(flanc(19, z).x, 3)
    }
    expect(flanc(14, 24).couleur, 'le filet file jusque sur le nez').toBe('#f4f6f8')
    const dessus = (z: number) => touche(new THREE.Vector3(0, 100, z), new THREE.Vector3(0, -1, 0)).couleur
    expect(dessus(15), 'pare-brise').toBe('#203450')
    expect(dessus(31), 'bout du nez').toBe('#ff6600')
  })

  it('la diesel a un museau avancé sous un pare-brise en retrait, et un éclair blanc sur le flanc', () => {
    const v = creerLocomotive('diesel')
    v.groupe.updateMatrixWorld(true)
    const haut = (z: number) => new THREE.Raycaster(new THREE.Vector3(5, 100, z), new THREE.Vector3(0, -1, 0)).intersectObject(v.caisse, true)[0]!.point.y
    for (const s of [1, -1]) {
      expect(haut(s * 28), 'museau').toBeLessThan(27)
      expect(haut(s * 18), 'cabine').toBeGreaterThan(36)
      // Vu de face, à hauteur du pare-brise, la vitre est en retrait du bout du museau.
      const vitrage = new THREE.Raycaster(new THREE.Vector3(5, 31, s * 100), new THREE.Vector3(0, 0, -s)).intersectObject(v.caisse, true)[0]!
      expect(Math.abs(vitrage.point.z), 'pare-brise en retrait').toBeLessThan(23.5)
    }
    for (const x of [1, -1]) expect(teinteTouchee(v.caisse, new THREE.Vector3(x * 100, 19, 4), new THREE.Vector3(-x, 0, 0))).toBe('#f4f6f8')
  })

  it('depuis son poste de conduite, derrière le pare-brise, la diesel laisse voir la voie par-dessus le museau', () => {
    const v = creerLocomotive('diesel')
    v.groupe.updateMatrixWorld(true)
    // L'œil tel que la scène le règle, et le regard de l'horizon jusqu'à 18 degrés plus bas.
    for (const x of [-6, 0, 6]) {
      for (const angle of [0, 8, 16, 23]) {
        const vers = new THREE.Vector3(x / 40, -Math.tan((angle * Math.PI) / 180), 1).normalize()
        const touches = new THREE.Raycaster(new THREE.Vector3(0, 38, 4), vers).intersectObject(v.caisse, true)
        expect(touches.map((t) => t.point.toArray().map(Math.round)), `x=${x} angle=${angle}`).toEqual([])
      }
    }
  })

  it('depuis le poste de la diesel, on ne voit que le museau : ni l’envers de l’éclair, ni le dessous d’un ventilateur', () => {
    const v = creerLocomotive('diesel')
    v.groupe.updateMatrixWorld(true)
    const oeil = new THREE.Vector3(0, 38, 4)
    // 68 degrés de haut, et la largeur d’un téléphone couché ; le regard baissé comme debout (4,5°) puis couché (11,4°).
    const demi = Math.tan((34 * Math.PI) / 180)
    const piques = [4.5, 11.4].map((a) => new THREE.Euler((a * Math.PI) / 180, 0, 0))
    const fautes: number[][] = []
    for (const pique of piques) for (let i = -12; i <= 12; i++) {
      for (let j = -12; j <= 12; j++) {
        const vers = new THREE.Vector3((i / 12) * demi * 2.17, (j / 12) * demi, 1).applyEuler(pique).normalize()
        // Comme la caméra, on ignore ce qui est à moins de 5 mm.
        const t = new THREE.Raycaster(oeil, vers, 5).intersectObject(v.caisse, true)[0]
        if (!t) continue
        const n = t.face!.normal.clone().transformDirection(t.object.matrixWorld)
        if (n.y <= 0.05 || t.point.y > 27.5) fautes.push(t.point.toArray().map(Math.round))
      }
    }
    expect(fautes).toEqual([])
  })

  it('depuis la cabine de la locomotive de marchandises, c’est sa couleur que l’on voit devant, pas le gris du toit', () => {
    const v = creerLocomotive('marchandises')
    v.groupe.updateMatrixWorld(true)
    // Devant l’œil du conducteur (z = 10), en regardant d’en haut.
    for (const z of [17, 20, 23]) expect(teinteTouchee(v.caisse, new THREE.Vector3(5, 100, z), new THREE.Vector3(0, -1, 0)), `z=${z}`).toBe(locomotive('marchandises').caisse)
  })

  it('la nuit, la grande face noire du tram-train reste noire : seules ses vitres et ses phares s’allument', () => {
    const [tete] = rame('tramtrain', 3)
    tete!.groupe.updateMatrixWorld(true)
    /** La surface touchée s’allume-t-elle la nuit ? */
    const allumee = (depuis: THREE.Vector3, vers: THREE.Vector3) => {
      const [t] = new THREE.Raycaster(depuis, vers).intersectObject(tete!.caisse, true)
      return tete!.lumieres.includes((t!.object as THREE.Mesh).material as THREE.MeshStandardMaterial)
    }
    expect(allumee(new THREE.Vector3(0, 100, 21), new THREE.Vector3(0, -1, 0)), 'dessus du nez').toBe(false)
    expect(allumee(new THREE.Vector3(0, 22, 100), new THREE.Vector3(0, 0, -1)), 'face').toBe(false)
    // Les baies des voyageurs, elles, s’allument.
    expect(allumee(new THREE.Vector3(100, 25, -6), new THREE.Vector3(-1, 0, 0)), 'baie').toBe(true)
  })

  it('la nuit, les fenêtres du train à étage s’allument aux deux étages, sur chaque véhicule', () => {
    rame('regional', 2).forEach((v, rang) => {
      v.groupe.updateMatrixWorld(true)
      // Entre deux portes, au milieu des deux rangées de vitres.
      for (const y of [20, 29]) {
        const [t] = new THREE.Raycaster(new THREE.Vector3(100, y, -4), new THREE.Vector3(-1, 0, 0)).intersectObject(v.caisse, true)
        expect(v.lumieres, `véhicule ${rang}, à ${y} mm`).toContain((t!.object as THREE.Mesh).material)
      }
    })
  })

  it('aucune teinte écrite dans le dessin d’un train n’est une couleur de la légende des hauteurs', () => {
    // Le bois de la voie au sol n'est pas compté : un tronc sur un wagon est en bois, lui aussi.
    const legende = [NIVEAUX.pente.couleur, NIVEAUX.haut.couleur, '#2a5fb0']
    const canaux = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
    const ecart = (a: string, b: string) => Math.max(...canaux(a).map((v, k) => Math.abs(v - canaux(b)[k]!)))
    const teintes = new Set<string>()
    for (const l of LOCOMOTIVES) {
      const formes = [construireLocomotive(l.id), ...[0, 1, 2].flatMap((rang) => [undefined, 'wagon' as const, 'voiture' as const].map((genre) => construireWagon(l.id, rang, genre)))]
      for (const f of formes) for (const lot of f.caisse) for (const t of lot.teintes) teintes.add(t.toLowerCase())
    }
    expect(teintes.size).toBeGreaterThan(20)
    expect([...teintes].filter((t) => legende.some((l) => ecart(t, l) < 25))).toEqual([])
  })

  it('la nuit, aucun train d’aujourd’hui n’a de pare-brise en grand aplat jaune : seules les fenêtres et les phares s’allument', () => {
    const [face, dessus] = [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -1, 0)]
    /** Où toucher chaque pare-brise, de face ou d’en haut ; le train à étage en a trois morceaux. */
    const pareBrises: [(typeof LOCOMOTIVES)[number]['id'], [number, number, number], THREE.Vector3][] = [
      ['regional', [0, 25, 100], face],
      ['regional', [10, 100, 24], dessus],
      ['regional', [-10, 100, 24], dessus],
      ['diesel', [6, 31, 100], face],
      ['grandeVitesse', [0, 100, 15], dessus],
      ['marchandises', [5, 30, 100], face],
      ['autorail', [0, 100, 30], dessus],
    ]
    for (const [id, depuis, vers] of pareBrises) {
      const v = creerLocomotive(id)
      v.groupe.updateMatrixWorld(true)
      const [t] = new THREE.Raycaster(new THREE.Vector3(...depuis), vers).intersectObject(v.caisse, true)
      const nom = `${id} en ${depuis.join(', ')}`
      expect(v.lumieres, nom).not.toContain((t!.object as THREE.Mesh).material)
      // C’est bien la vitre, sombre, qu’on a touchée.
      expect(new THREE.Color(teinteTouchee(v.caisse, new THREE.Vector3(...depuis), vers)).getHSL({ h: 0, s: 0, l: 0 }).l, nom).toBeLessThan(0.3)
    }
  })

  it('aucun train n’a de feu blanc à l’arrière : de dos, on sait qu’il s’éloigne', () => {
    /** Où sont les phares d’un véhicule, le long de la voie. */
    const phares = (f: ReturnType<typeof construireLocomotive>) =>
      f.caisse.filter((lot) => lot.matiere?.sorte === 'phare').flatMap((lot) => lot.positions.filter((_, i) => i % 3 === 2))
    for (const l of LOCOMOTIVES) {
      const devant = phares(construireLocomotive(l.id))
      expect(devant.length, l.nom).toBeGreaterThan(0)
      expect(Math.min(...devant), l.nom).toBeGreaterThan(20)
      for (let rang = 0; rang < l.voitures; rang++) expect(phares(construireWagon(l.id, rang)), `${l.nom}, véhicule ${rang + 1}`).toEqual([])
    }
  })

  it('les roues tournent de ce que le train avance, les petites plus vite que les grandes, et la bielle suit les roues', () => {
    for (const l of LOCOMOTIVES) {
      rame(l.id, l.voitures).forEach((v, i) => {
        for (const chemin of [0, 10, 25, -40]) {
          v.rouler(chemin)
          for (const r of v.roues) expect(r.rotation.x * r.position.y, `${l.nom}, véhicule ${i}`).toBeCloseTo(chemin, 6)
        }
        expect(Boolean(v.bielle), `${l.nom}, véhicule ${i}`).toBe(l.id === 'vapeur' && i === 0)
      })
    }
    const v = creerLocomotive('vapeur')
    const motrices = v.roues.filter((r) => r.position.x > 0 && r.position.y > 7)
    expect(motrices).toHaveLength(3)
    // Un point peint sur une roue, là où la bielle s’accroche : il reste toujours au même endroit de la bielle.
    v.rouler(0)
    const bouton = v.bielle!.position.y - motrices[1]!.position.y
    expect(bouton).toBeGreaterThan(2)
    for (const chemin of [5, 12, 24, 40]) {
      v.rouler(chemin)
      const point = new THREE.Vector3(0, bouton, 0).applyEuler(motrices[1]!.rotation).add(motrices[1]!.position)
      expect(v.bielle!.position.y, `à ${chemin} mm`).toBeCloseTo(point.y, 6)
      expect(v.bielle!.position.z, `à ${chemin} mm`).toBeCloseTo(point.z, 6)
      expect(v.bielle!.rotation.x, 'elle reste couchée').toBe(0)
      const boite = new THREE.Box3().setFromObject(v.bielle!)
      expect(boite.min.y, 'au-dessus du rail').toBeGreaterThan(1)
      expect(boite.max.y, 'sous le tablier').toBeLessThan(15.6)
    }
  })

  it('la verte locomotive de marchandises ne se fond pas dans le pré', () => {
    // Le vert du pré, tel que la vue en relief le peint au soleil. L'ancien vert n'avait que 1,2 de contraste avec lui.
    expect(contraste(locomotive('marchandises').caisse, '#6ab26c')).toBeGreaterThanOrEqual(2.4)
  })

  it('à la fenêtre de la locomotive à vapeur, la chaudière laisse voir la voie', () => {
    const v = creerLocomotive('vapeur')
    v.groupe.updateMatrixWorld(true)
    const demi = Math.tan((34 * Math.PI) / 180)
    // Le regard baissé de la scène, dans la largeur d’une tablette debout puis d’un téléphone couché.
    for (const [aspect, permis] of [[0.8, 0.2], [1.4, 0.35], [2.17, 0.35]] as const) {
      const pique = new THREE.Euler((9 * Math.PI) / 180, 0, 0)
      let [caches, tous] = [0, 0]
      // La moitié de l’image du côté de la chaudière : la gauche du train est vers +x.
      for (let i = 0; i < 24; i++) {
        for (let j = -11.5; j < 12; j++) {
          const vers = new THREE.Vector3(-((i + 0.5) / 24) * demi * aspect, (j / 12) * demi, 1).applyEuler(pique).normalize()
          tous++
          if (new THREE.Raycaster(new THREE.Vector3(...OEIL.vapeur), vers, 5).intersectObject(v.caisse, true).length > 0) caches++
        }
      }
      expect(caches / tous, `image ${aspect} fois plus large que haute`).toBeLessThanOrEqual(permis)
    }
  })

  it('les écrans pare-fumée de la vapeur restent bas : depuis la cabine, juste derrière eux, ils ne barrent pas la voie', () => {
    const v = creerLocomotive('vapeur')
    v.groupe.updateMatrixWorld(true)
    // L’écran du côté de l’œil, dont la scène place le regard à 43 mm de haut : plus de 12 mm dessous.
    for (const z of [20, 23, 26]) {
      const [t] = new THREE.Raycaster(new THREE.Vector3(12.4, 100, z), new THREE.Vector3(0, -1, 0)).intersectObject(v.caisse, true)
      expect(t!.point.y, `z=${z}`).toBeGreaterThan(24)
      expect(t!.point.y, `z=${z}`).toBeLessThanOrEqual(31)
    }
  })

  it('rien ne flotte sur ses roues : de côté, la caisse ou le bogie coiffe le haut de chacune', () => {
    for (const l of LOCOMOTIVES) {
      rame(l.id, l.voitures).forEach((v, rang) => {
        // La vapeur montre ses grandes roues et sa bielle : c’est à elles qu’on la reconnaît.
        if (l.id === 'vapeur' && rang === 0) return
        v.groupe.updateMatrixWorld(true)
        for (const roue of v.roues.filter((r) => r.position.x > 0)) {
          const rayon = roue.position.y
          const [t] = new THREE.Raycaster(new THREE.Vector3(100, 2 * rayon - 1, roue.position.z), new THREE.Vector3(-1, 0, 0)).intersectObject(v.groupe, true)
          const nom = `${l.nom}, véhicule ${rang}, roue à ${roue.position.z}`
          expect(t!.object, nom).not.toBe(roue)
          expect(rayon, nom).toBeLessThan(7)
        }
      })
    }
  })

  it('depuis le poste de conduite, la caisse reste sous le regard : elle ne bouche pas la voie', () => {
    // L’œil (hauteur, place) et l’angle sous lequel il voit le bord du capot, tels que la scène les règle.
    const yeux = { grandeVitesse: [45, -6, 24.5], regional: [40, 10, 25.5], marchandises: [45, 10, 24.5], autorail: [44, 6, 26.5] } as const
    for (const [id, [oeil, place, angle]] of Object.entries(yeux)) {
      const v = creerLocomotive(id as keyof typeof yeux)
      v.groupe.updateMatrixWorld(true)
      // Devant l’œil, à un travers de main et au-delà, on regarde d’en haut ce que l’on touche en premier.
      for (let z = place + 16; z <= 28; z += 3) {
        const [t] = new THREE.Raycaster(new THREE.Vector3(0, 100, z), new THREE.Vector3(0, -1, 0)).intersectObject(v.caisse, true)
        const ligne = oeil - Math.tan((angle * Math.PI) / 180) * (z - place)
        expect(t!.point.y, `${id} à z=${z}`).toBeLessThanOrEqual(ligne + 2.5)
      }
    }
  })

  it('chaque véhicule ne dessine qu’une fois chaque vitre et chaque phare : une matière, un objet', () => {
    for (const l of LOCOMOTIVES) {
      const vehicules = [...rame(l.id, l.voitures), ...(['wagon', 'voiture'] as const).map((genre) => creerWagon(l.id, 0, genre))]
      vehicules.forEach((v, rang) => {
        const matieres = v.lumieres.map((m) => v.caisse.children.filter((o) => (o as THREE.Mesh).material === m).length)
        expect(matieres, `${l.nom}, véhicule ${rang}`).toEqual(v.lumieres.map(() => 1))
      })
    }
  })

  it('aucune rame ne descend sous le rail, et chacune reste légère à dessiner sur un téléphone', () => {
    for (const l of LOCOMOTIVES) {
      let triangles = 0
      for (const v of rame(l.id, l.voitures)) {
        expect(new THREE.Box3().setFromObject(v.groupe).min.y, l.nom).toBeGreaterThanOrEqual(-0.001)
        v.groupe.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return
          const g = o.geometry as THREE.BufferGeometry
          const n = (g.index ? g.index.count : g.getAttribute('position').count) / 3
          // Ce qui porte une ombre est dessiné deux fois.
          triangles += o.castShadow ? 2 * n : n
        })
      }
      // Avant l'habillage, la plus lourde (le tram-train) en comptait 5 408.
      expect(triangles, l.nom).toBeLessThanOrEqual(5500)
    }
  })

  it('les trains d’origine gardent leurs écarts : la locomotive, un wagon à 62 mm, le suivant à 116 mm', () => {
    for (const id of ['electrique', 'vapeur', 'diesel', 'grandeVitesse'] as const) expect(reculsDeLaRame(rame(id, 2)), id).toEqual([0, 62, 116])
    // Le tram-train a des caisses plus longues, serrées par leurs soufflets ; l'autorail roule seul.
    expect(reculsDeLaRame(rame('tramtrain', 3))).toEqual([0, 56, 110, 164])
    expect(reculsDeLaRame(rame('autorail', 0))).toEqual([0])
  })

  it('dans les huit trains, deux véhicules qui se suivent ne se chevauchent pas et ne se détachent pas', () => {
    for (const l of LOCOMOTIVES) {
      const train = rame(l.id, l.voitures)
      const reculs = reculsDeLaRame(train)
      expect(reculs).toHaveLength(train.length)
      const boites = train.map((v) => new THREE.Box3().setFromObject(v.groupe))
      for (let i = 1; i < train.length; i++) {
        // Du cul de l'un au nez du suivant, le long de la voie : le jeu d'un attelage, entre 1 et 8 mm.
        const jeu = reculs[i]! - reculs[i - 1]! + boites[i - 1]!.min.z - boites[i]!.max.z
        expect(jeu, `${l.nom}, entre les véhicules ${i - 1} et ${i}`).toBeGreaterThanOrEqual(0.9)
        expect(jeu, `${l.nom}, entre les véhicules ${i - 1} et ${i}`).toBeLessThanOrEqual(8.1)
      }
    }
  })

  it('ce qui est dessiné est ce que la règle du train a décidé, pour les huit trains et pour une caisse comptée', () => {
    const comptee: Materiel = { locomotive: 1, wagon: 2, voiture: 2 }
    for (const l of LOCOMOTIVES) {
      for (const materiel of [{ locomotive: 0, wagon: 0, voiture: 0 }, comptee]) {
        const genres = composerTrain(materiel, l.id, 5000)
        const train = genres.map((genre, i) => (genre === 'locomotive' ? creerLocomotive(l.id) : creerWagon(l.id, i - 1, genre)))
        expect(train.map(genreDessine), l.nom).toEqual(genres)
      }
    }
  })

  it('une rame qui ne se défait pas tient sur le plus petit rond de huit courbes, avec de la voie libre derrière elle', () => {
    // Huit grandes courbes : 1 143 mm de voie.
    const PETIT_ROND = 1143
    for (const l of LOCOMOTIVES.filter((x) => x.indivisible)) {
      const train = rame(l.id, l.voitures)
      const boites = train.map((v) => new THREE.Box3().setFromObject(v.groupe))
      const longueur = boites[0]!.max.z + reculsDeLaRame(train).at(-1)! - boites.at(-1)!.min.z
      expect(longueur + MARGE_TRAIN, l.nom).toBeLessThan(PETIT_ROND)
    }
  })
})
