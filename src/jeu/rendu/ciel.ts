/** Le ciel dessiné par le calcul, la lumière qu'il renvoie sur les objets, le soleil et la brume. */
import { Effect } from '@babylonjs/core/Materials/effect'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawCubeTexture } from '@babylonjs/core/Materials/Textures/rawCubeTexture'
import '@babylonjs/core/Materials/Textures/baseTexture.polynomial'
import '@babylonjs/core/Engines/Extensions/engine.rawTexture'
import { CubeMapToSphericalPolynomialTools } from '@babylonjs/core/Misc/HighDynamicRange/cubemapToSphericalPolynomial'
import { Constants } from '@babylonjs/core/Engines/constants'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'
import { Scene } from '@babylonjs/core/scene'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector2, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Ambiance } from '../ambiance'

export interface Temps {
  /** La direction dans laquelle va la lumière du soleil ou de la lune. */
  soleil: [number, number, number]
  couleurSoleil: string
  force: number
  haut: string
  horizon: string
  terre: string
  reflet: number
  nuages: number
  couleurNuages: string
  etoiles: number
  brume: number
  exposition: number
  contraste: number
  neige: number
  mouille: number
  nuit: number
  rayons: boolean
  /** D'en haut, de combien les rails et les trains s'éclairent d'eux-mêmes pour ne pas se fondre dans le sol. */
  detache: number
}

export const TEMPS: Record<Ambiance, Temps> = {
  beau: { soleil: [-0.5, -0.66, 0.45], couleurSoleil: '#fff0d2', force: 3.9, haut: '#3f86d8', horizon: '#c4e2f4', terre: '#7d8a55', reflet: 1, nuages: 0.42, couleurNuages: '#ffffff', etoiles: 0, brume: 0.0014, exposition: 1.18, contraste: 1.18, neige: 0, mouille: 0, nuit: 0, rayons: false, detache: 0 },
  soir: { soleil: [-0.93, -0.22, 0.28], couleurSoleil: '#ff9a45', force: 3.8, haut: '#43559a', horizon: '#f7a56a', terre: '#6d4f3a', reflet: 0.75, nuages: 0.5, couleurNuages: '#ffb58a', etoiles: 0, brume: 0.0022, exposition: 1.05, contraste: 1.22, neige: 0, mouille: 0, nuit: 0.45, rayons: true, detache: 0.2 },
  nuit: { soleil: [0.5, -0.7, 0.4], couleurSoleil: '#8fabe8', force: 1.35, haut: '#081233', horizon: '#24355e', terre: '#10172a', reflet: 0.8, nuages: 0.25, couleurNuages: '#2b3a5f', etoiles: 1, brume: 0.002, exposition: 1.45, contraste: 1.12, neige: 0, mouille: 0, nuit: 1, rayons: false, detache: 0.14 },
  pluie: { soleil: [-0.3, -0.85, 0.3], couleurSoleil: '#cfd8e2', force: 1.1, haut: '#59687a', horizon: '#9aa8b4', terre: '#4b5347', reflet: 1.05, nuages: 0.95, couleurNuages: '#8793a2', etoiles: 0, brume: 0.0038, exposition: 1.08, contraste: 1.1, neige: 0, mouille: 1, nuit: 0.35, rayons: false, detache: 0.24 },
  neige: { soleil: [-0.45, -0.6, 0.5], couleurSoleil: '#fdf2e6', force: 1.6, haut: '#8fa6c4', horizon: '#cdd9e6', terre: '#aeb8c8', reflet: 0.7, nuages: 0.75, couleurNuages: '#eef2f7', etoiles: 0, brume: 0.0034, exposition: 0.82, contraste: 1.3, neige: 1, mouille: 0, nuit: 0.2, rayons: false, detache: 0 },
  brouillard: { soleil: [-0.4, -0.7, 0.4], couleurSoleil: '#f5ead8', force: 1.3, haut: '#b9c4cb', horizon: '#c9d0d3', terre: '#8b9084', reflet: 0.95, nuages: 0.6, couleurNuages: '#d5dadc', etoiles: 0, brume: 0.0092, exposition: 1, contraste: 1.05, neige: 0, mouille: 0.35, nuit: 0.3, rayons: false, detache: 0 },
  vent: { soleil: [-0.55, -0.62, 0.45], couleurSoleil: '#fff3dc', force: 3.2, haut: '#4f8fd0', horizon: '#c9deea', terre: '#7d8a55', reflet: 1, nuages: 0.72, couleurNuages: '#f4f7fa', etoiles: 0, brume: 0.0016, exposition: 1.12, contraste: 1.16, neige: 0, mouille: 0, nuit: 0, rayons: false, detache: 0 },
}

Effect.ShadersStore['cielJeuVertexShader'] = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 vDir;
void main() { vDir = position; gl_Position = worldViewProjection * vec4(position, 1.0); }
`
Effect.ShadersStore['cielJeuFragmentShader'] = `
precision highp float;
varying vec3 vDir;
uniform vec3 haut; uniform vec3 horizon; uniform vec3 versSoleil; uniform vec3 couleurSoleil; uniform vec3 couleurNuages;
uniform float nuages; uniform float etoiles; uniform float temps; uniform float lineaire;
uniform vec2 detail;
float hasard(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bruit(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hasard(i), hasard(i + vec2(1, 0)), f.x), mix(hasard(i + vec2(0, 1)), hasard(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { if (float(i) >= detail.x) break; s += a * bruit(p); p *= 2.1; a *= 0.5; }
  return s;
}
void main() {
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  vec3 c = mix(horizon, haut, pow(h, 0.55));
  float s = max(dot(d, versSoleil), 0.0);
  c += couleurSoleil * (pow(s, 7.0) * 0.28 + pow(s, 60.0) * 0.35) * (1.0 - etoiles * 0.8);
  c = mix(c, mix(couleurSoleil, vec3(1.0), 0.6), smoothstep(0.9993, 0.9996, s));
  if (etoiles > 0.0 && d.y > 0.02) {
    vec2 g = vec2(atan(d.z, d.x) * 160.0, d.y * 220.0);
    float e = step(0.992, hasard(floor(g))) * smoothstep(0.45, 0.1, length(fract(g) - 0.5));
    c += vec3(e) * etoiles * smoothstep(0.02, 0.3, d.y);
  }
  vec2 uv = d.xz / (d.y + 0.16) * 1.6 + vec2(temps * 0.012, 0.0);
  float n = fbm(uv + fbm(uv * 0.7) * 0.8);
  float voile = smoothstep(0.78 - nuages * 0.6, 1.02 - nuages * 0.45, n) * smoothstep(0.0, 0.12, d.y);
  vec3 teinte = couleurNuages * (0.8 + 0.3 * smoothstep(0.4, 0.9, n)) + couleurSoleil * pow(s, 4.0) * 0.25;
  c = mix(c, teinte, voile * 0.92);
  if (lineaire > 0.5) c = pow(c, vec3(2.2));
  gl_FragColor = vec4(c, 1.0);
}
`

const rvb = (h: string) => Color3.FromHexString(h)

/** La même voûte que le shader, en petit, pour éclairer les objets de tous les côtés. */
function voute(scene: Scene, t: Temps): RawCubeTexture {
  const n = 32
  const haut = rvb(t.haut)
  const horizon = rvb(t.horizon)
  const terre = rvb(t.terre)
  const soleil = rvb(t.couleurSoleil)
  const vers = new Vector3(...t.soleil).normalize().scale(-1)
  const faces: Array<(u: number, v: number) => [number, number, number]> = [
    (u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1],
  ]
  const donnees = faces.map((face) => {
    const d = new Uint8Array(n * n * 4)
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const dir = Vector3.FromArray(face(((i + 0.5) / n) * 2 - 1, ((j + 0.5) / n) * 2 - 1)).normalize()
        const c = dir.y >= 0 ? Color3.Lerp(horizon, haut, Math.pow(dir.y, 0.55)) : Color3.Lerp(horizon, terre, Math.min(1, -dir.y * 4))
        const s = Math.max(0, Vector3.Dot(dir, vers))
        // Une large tache claire, comme une fenêtre d'atelier : elle fait briller le vernis et le laiton.
        const eclat = Math.pow(s, 30) * 0.9 + Math.pow(s, 5) * 0.25
        d.set([c.r + soleil.r * eclat, c.g + soleil.g * eclat, c.b + soleil.b * eclat, 1].map((v) => Math.min(255, v * 255)), (j * n + i) * 4)
      }
    }
    return d
  })
  const tex = new RawCubeTexture(scene, donnees, n, Constants.TEXTUREFORMAT_RGBA, Constants.TEXTURETYPE_UNSIGNED_BYTE, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE)
  const [right, left, up, down, front, back] = donnees as [Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array]
  tex.gammaSpace = true
  tex.sphericalPolynomial = CubeMapToSphericalPolynomialTools.ConvertCubeMapToSphericalPolynomial({
    size: n, right, left, up, down, front, back, format: Constants.TEXTUREFORMAT_RGBA, type: Constants.TEXTURETYPE_UNSIGNED_BYTE, gammaSpace: true,
  })
  return tex
}

export function creerCiel(scene: Scene) {
  const voutes = new Map<Ambiance, RawCubeTexture>()
  const matiere = new ShaderMaterial('ciel', scene, 'cielJeu', {
    attributes: ['position'],
    uniforms: ['worldViewProjection', 'haut', 'horizon', 'versSoleil', 'couleurSoleil', 'couleurNuages', 'nuages', 'etoiles', 'temps', 'lineaire', 'detail'],
  })
  matiere.backFaceCulling = false
  matiere.disableDepthWrite = true
  const dome = MeshBuilder.CreateSphere('ciel', { diameter: 2400, segments: 16 }, scene)
  dome.material = matiere
  dome.infiniteDistance = true
  dome.isPickable = false
  dome.applyFog = false
  matiere.setVector2('detail', new Vector2(5, 0))

  const soleil = new DirectionalLight('soleil', new Vector3(-0.5, -0.7, 0.4), scene)

  const ip = scene.imageProcessingConfiguration
  ip.toneMappingEnabled = true
  ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL
  ip.vignetteEnabled = true
  ip.vignetteWeight = 1.6
  ip.vignetteColor = new Color4(0, 0, 0, 0)
  scene.fogMode = Scene.FOGMODE_EXP2

  let heure = 0
  return {
    dome,
    soleil,
    appliquer(a: Ambiance, centre: Vector3) {
      const t = TEMPS[a]
      const dir = new Vector3(...t.soleil).normalize()
      soleil.direction = dir
      soleil.position = centre.subtract(dir.scale(260))
      soleil.diffuse = rvb(t.couleurSoleil)
      soleil.specular = rvb(t.couleurSoleil)
      soleil.intensity = t.force
      matiere.setColor3('haut', rvb(t.haut))
      matiere.setColor3('horizon', rvb(t.horizon))
      matiere.setColor3('couleurSoleil', rvb(t.couleurSoleil))
      matiere.setColor3('couleurNuages', rvb(t.couleurNuages))
      matiere.setVector3('versSoleil', dir.scale(-1))
      matiere.setFloat('nuages', t.nuages)
      matiere.setFloat('etoiles', t.etoiles)
      let v = voutes.get(a)
      if (!v) voutes.set(a, (v = voute(scene, t)))
      scene.environmentTexture = v
      scene.environmentIntensity = t.reflet
      scene.fogColor = rvb(t.horizon)
      scene.fogDensity = t.brume
      scene.clearColor = Color4.FromHexString(`${t.horizon}ff`)
      ip.exposure = t.exposition
      ip.contrast = t.contraste
    },
    /** À appeler à chaque image : les nuages avancent, et le ciel s'accorde au traitement de l'image. */
    animer(dt: number) {
      heure += dt
      matiere.setFloat('temps', heure)
      matiere.setFloat('lineaire', ip.applyByPostProcess ? 1 : 0)
    },
  }
}
