/** Les textures du jeu, toutes dessinées par le code : aucune image n'est chargée. */
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import '@babylonjs/core/Engines/Extensions/engine.dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Scene } from '@babylonjs/core/scene'
import { creerAlea } from '../../domaine/alea'

export type Motif = 'bois' | 'planches' | 'tuiles' | 'herbe' | 'murs' | 'ecorce'

type Dessin = (ctx: CanvasRenderingContext2D, t: number, alea: () => number) => void

const gris = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`

/** Des veines de bois : de longues lignes qui ondulent, plus ou moins serrées. */
const veines: Dessin = (ctx, t, alea) => {
  for (let i = 0; i < 90; i++) {
    const y = alea() * t
    const amp = 1 + alea() * 5
    const phase = alea() * 6
    ctx.strokeStyle = gris(120 + Math.floor(alea() * 70), 0.15 + alea() * 0.3)
    ctx.lineWidth = 0.6 + alea() * 2.2
    ctx.beginPath()
    for (let x = 0; x <= t; x += 8) ctx.lineTo(x, y + Math.sin((x / t) * Math.PI * 2 + phase) * amp)
    ctx.stroke()
  }
}

const DESSINS: Record<Motif, { fond: string; dessin: Dessin }> = {
  bois: { fond: gris(236), dessin: veines },
  planches: {
    fond: gris(230),
    dessin: (ctx, t, alea) => {
      veines(ctx, t, alea)
      for (let y = 0; y < t; y += t / 6) {
        ctx.fillStyle = gris(70, 0.75)
        ctx.fillRect(0, y, t, 3)
        ctx.fillStyle = gris(255, 0.6)
        ctx.fillRect(0, y + 3, t, 2)
      }
    },
  },
  tuiles: {
    fond: gris(215),
    dessin: (ctx, t, alea) => {
      const h = t / 8
      for (let r = 0; r < 8; r++) {
        for (let c = -1; c < 9; c++) {
          const x = c * h + (r % 2) * (h / 2)
          ctx.fillStyle = gris(190 + Math.floor(alea() * 60))
          ctx.beginPath()
          ctx.moveTo(x, r * h)
          ctx.lineTo(x + h, r * h)
          ctx.lineTo(x + h, r * h + h * 0.6)
          ctx.arc(x + h / 2, r * h + h * 0.6, h / 2, 0, Math.PI)
          ctx.closePath()
          ctx.fill()
          ctx.strokeStyle = gris(100, 0.8)
          ctx.lineWidth = 2
          ctx.stroke()
        }
      }
    },
  },
  herbe: {
    fond: gris(205),
    dessin: (ctx, t, alea) => {
      for (let i = 0; i < 260; i++) {
        ctx.fillStyle = gris(alea() > 0.5 ? 245 : 160, 0.12)
        ctx.beginPath()
        ctx.arc(alea() * t, alea() * t, 6 + alea() * 26, 0, Math.PI * 2)
        ctx.fill()
      }
      for (let i = 0; i < 5200; i++) {
        const x = alea() * t
        const y = alea() * t
        ctx.strokeStyle = gris(130 + Math.floor(alea() * 125), 0.75)
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + (alea() - 0.5) * 6, y - 3 - alea() * 8)
        ctx.stroke()
      }
    },
  },
  murs: {
    fond: gris(240),
    dessin: (ctx, t, alea) => {
      for (let i = 0; i < 4000; i++) {
        ctx.fillStyle = gris(alea() > 0.5 ? 255 : 185, 0.35)
        ctx.fillRect(alea() * t, alea() * t, 2, 2)
      }
    },
  },
  ecorce: {
    fond: gris(200),
    dessin: (ctx, t, alea) => {
      for (let i = 0; i < 300; i++) {
        ctx.fillStyle = gris(alea() > 0.5 ? 130 : 240, 0.5)
        ctx.fillRect(alea() * t, alea() * t, 3 + alea() * 4, 14 + alea() * 30)
      }
    },
  },
}

const caches = new WeakMap<Scene, Map<string, DynamicTexture>>()

function garder(scene: Scene, cle: string, faire: () => DynamicTexture): DynamicTexture {
  let c = caches.get(scene)
  if (!c) caches.set(scene, (c = new Map()))
  let t = c.get(cle)
  if (!t) c.set(cle, (t = faire()))
  return t
}

/** Une texture dessinée s'arrête à son bord : sans cela, le sol s'étire en rayures au-delà de la première tuile. */
function repeter(t: DynamicTexture) {
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE
}

function toileDe(scene: Scene, motif: Motif, taille: number) {
  const t = new DynamicTexture(`motif-${motif}`, taille, scene, true)
  const ctx = t.getContext() as CanvasRenderingContext2D
  ctx.fillStyle = DESSINS[motif].fond
  ctx.fillRect(0, 0, taille, taille)
  DESSINS[motif].dessin(ctx, taille, creerAlea(motif.length * 13))
  return { t, ctx }
}

/** `echelle` : le nombre de répétitions. Une texture par réglage : cloner une texture dessinée la vide. */
export function motif(scene: Scene, nom: Motif, echelle = 1): DynamicTexture {
  return garder(scene, `${nom}/${echelle}`, () => {
    const { t } = toileDe(scene, nom, nom === 'herbe' ? 512 : 256)
    t.update()
    t.anisotropicFilteringLevel = 8
    repeter(t)
    t.uScale = t.vScale = echelle
    return t
  })
}

/** La carte de relief d'un motif : les clairs sont en haut. */
export function relief(scene: Scene, nom: Motif | 'vagues', force: number, echelle = 1, cle = ''): DynamicTexture {
  return garder(scene, `relief-${nom}/${echelle}/${cle}`, () => {
    const n = 256
    const hauteur = new Float32Array(n * n)
    if (nom === 'vagues') {
      // Des ondes entières sur la largeur : la tuile se raccorde sans couture.
      const ondes = [[3, 1, 1], [-2, 4, 0.6], [6, -3, 0.35], [1, 7, 0.3], [9, 5, 0.2]] as const
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) hauteur[y * n + x] = ondes.reduce((s, [a, b, h]) => s + h * Math.sin(((a * x + b * y) / n) * Math.PI * 2 + a * b), 0)
    } else {
      const { t, ctx } = toileDe(scene, nom, n)
      const d = ctx.getImageData(0, 0, n, n).data
      for (let i = 0; i < n * n; i++) hauteur[i] = d[i * 4]! / 255
      t.dispose()
    }
    const t = new DynamicTexture(`relief-${nom}`, n, scene, true)
    const ctx = t.getContext() as CanvasRenderingContext2D
    const image = ctx.createImageData(n, n)
    const h = (x: number, y: number) => hauteur[((y + n) % n) * n + ((x + n) % n)]!
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const dx = (h(x - 1, y) - h(x + 1, y)) * force
        const dy = (h(x, y - 1) - h(x, y + 1)) * force
        const l = Math.hypot(dx, dy, 1)
        const i = (y * n + x) * 4
        image.data[i] = (dx / l) * 127 + 128
        image.data[i + 1] = (dy / l) * 127 + 128
        image.data[i + 2] = (1 / l) * 127 + 128
        image.data[i + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
    t.update()
    t.gammaSpace = false
    repeter(t)
    t.uScale = t.vScale = echelle
    return t
  })
}

/** Une bouffée irrégulière, pour la fumée, ou ronde et douce, pour la neige. */
export function bouffee(scene: Scene, genre: 'fumee' | 'flocon' | 'goutte'): DynamicTexture {
  return garder(scene, genre, () => {
    const t = new DynamicTexture(genre, 128, scene, true)
    const ctx = t.getContext() as CanvasRenderingContext2D
    const tache = (x: number, y: number, r: number, a: number) => {
      const d = ctx.createRadialGradient(x, y, 0, x, y, r)
      d.addColorStop(0, `rgba(255,255,255,${a})`)
      d.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = d
      ctx.fillRect(0, 0, 128, 128)
    }
    const alea = creerAlea(5)
    if (genre === 'fumee') for (let i = 0; i < 22; i++) tache(36 + alea() * 56, 36 + alea() * 56, 16 + alea() * 18, 0.35)
    else if (genre === 'flocon') tache(64, 64, 52, 1)
    else {
      const d = ctx.createLinearGradient(0, 0, 0, 128)
      d.addColorStop(0, 'rgba(255,255,255,0)')
      d.addColorStop(1, 'rgba(255,255,255,0.9)')
      ctx.fillStyle = d
      ctx.fillRect(60, 0, 8, 128)
    }
    t.update()
    t.hasAlpha = true
    return t
  })
}
