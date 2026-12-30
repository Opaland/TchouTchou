import { Buffer } from '@babylonjs/core/Buffers/buffer'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { expect, test, vi } from 'vitest'
import { remplacerSansAttendre } from '../../src/babylon/tampons'

test('un contenu remplacé en entier ne se réécrit pas sur place ; une partie, si', () => {
  const moteur = new NullEngine()
  const surPlace = vi.spyOn(moteur, 'updateDynamicVertexBuffer')
  const neuf = vi.fn()
  const pose = vi.fn()
  Object.assign(moteur, { _gl: { bufferData: neuf, ARRAY_BUFFER: 1, DYNAMIC_DRAW: 2 }, bindArrayBuffer: pose, _resetVertexBufferBinding: vi.fn() })
  remplacerSansAttendre(moteur)

  const places = new Float32Array(32)
  const tampon = new Buffer(moteur, places, true, 16, false, true)
  tampon.getBuffer()!.capacity = places.byteLength
  tampon.updateDirectly(places, 0, 2)
  expect(pose).toHaveBeenCalledWith(tampon.getBuffer())
  expect(neuf).toHaveBeenCalledWith(1, places, 2)
  expect(surPlace).not.toHaveBeenCalled()

  // Une seule copie sur deux, ou plus loin dans le tampon : le reste doit survivre.
  tampon.updateDirectly(places, 0, 1)
  tampon.updateDirectly(new Float32Array(16), 1)
  expect(surPlace).toHaveBeenCalledTimes(2)
  expect(neuf).toHaveBeenCalledTimes(1)
  moteur.dispose()
})
