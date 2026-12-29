import { describe, expect, it } from 'vitest'
import { direPlaces, direPoses } from '../../src/domaine/dire-decors'

const cadre = { minX: 0, maxX: 900, minY: 0, maxY: 600 }

describe('le plan de « Décorer » en mots (#618)', () => {
  it('chaque sorte est comptée, avec l’endroit vu de l’écran : le haut est aux y les plus grands', () => {
    expect(direPoses([], cadre)).toBe('Rien n’est encore posé.')
    expect(
      direPoses(
        [
          { genre: 'arbre', x: 450, y: 300 },
          { genre: 'arbre', x: 100, y: 500 },
          { genre: 'arbre', x: -80, y: 700 },
          { genre: 'gare', x: 450, y: 50 },
          { genre: 'passage', x: 800, y: 300 },
          { genre: 'animal', x: 800, y: 50 },
          { genre: 'animal', x: 850, y: 20 },
        ],
        cadre,
      ),
    ).toBe('Posé : 1 gare (en bas), 3 arbres (1 au milieu, 2 en haut à gauche), 2 vaches (en bas à droite), 1 passage à niveau (à droite).')
  })

  it('les places possibles, ou qu’il n’y en a plus', () => {
    expect(direPlaces('tunnel', [{ x: 100, y: 300 }, { x: 100, y: 310 }, { x: 800, y: 300 }], cadre)).toBe('Places possibles pour le tunnel : 3 (2 à gauche, 1 à droite).')
    expect(direPlaces('passage', [{ x: 100, y: 300 }], cadre)).toBe('Places possibles pour le passage à niveau : 1 (à gauche).')
    expect(direPlaces('tunnel', [], cadre)).toBe('Plus de place libre pour le tunnel.')
  })
})
