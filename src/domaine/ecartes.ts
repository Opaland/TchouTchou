import type { Circuit } from './circuit'
import { signature } from './solveur'

/**
 * Les circuits qu'on ne veut plus voir proposés. Reconnus à leur forme : le même tour commencé par un autre
 * rail, ou posé dans l'autre sens, est écarté avec lui. Un écart se défait, circuit par circuit.
 */
export const ECARTES_MAX = 200

export function estEcarte(ecartes: Circuit[], circuit: Circuit): boolean {
  const cle = signature(circuit)
  return ecartes.some((c) => signature(c) === cle)
}

/** Le dernier écarté est le premier de la liste ; au-delà du fond, le plus ancien redevient possible. */
export function ecarter(ecartes: Circuit[], circuit: Circuit): Circuit[] {
  return estEcarte(ecartes, circuit) ? ecartes : [circuit, ...ecartes].slice(0, ECARTES_MAX)
}

export function retablir(ecartes: Circuit[], circuit: Circuit): Circuit[] {
  const cle = signature(circuit)
  return ecartes.some((c) => signature(c) === cle) ? ecartes.filter((c) => signature(c) !== cle) : ecartes
}
