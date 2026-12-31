/** Ce qui bouge en nombre (bêtes, canards, ailes) réécrit ses places à chaque image. */
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'

interface Interne {
  _gl: WebGL2RenderingContext
  bindArrayBuffer: (tampon: unknown) => void
  _resetVertexBufferBinding: () => void
  updateDynamicVertexBuffer: (tampon: { capacity: number }, donnees: ArrayLike<number> | ArrayBufferView, debut?: number, longueur?: number) => void
}

/**
 * Réécrire sur place oblige une puce Intel à finir l'image d'avant : le jeu tombait de 45 à 30 images par seconde.
 * Quand tout le contenu change, on en donne un neuf, et rien n'attend. Babylon n'offre pas ce réglage.
 */
export function remplacerSansAttendre(moteur: AbstractEngine) {
  const m = moteur as unknown as Interne
  const surPlace = m.updateDynamicVertexBuffer.bind(m)
  m.updateDynamicVertexBuffer = (tampon, donnees, debut, longueur) => {
    const taille = ArrayBuffer.isView(donnees) ? donnees.byteLength : -1
    if (debut || taille !== tampon.capacity || (longueur !== undefined && longueur < taille)) return surPlace(tampon, donnees, debut, longueur)
    m.bindArrayBuffer(tampon)
    m._gl.bufferData(m._gl.ARRAY_BUFFER, donnees as ArrayBufferView<ArrayBuffer>, m._gl.DYNAMIC_DRAW)
    m._resetVertexBufferBinding()
  }
}
