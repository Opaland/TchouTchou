import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { construireHabit } from '../../src/babylon/habits'
import { boite, deplacer, refleter, reunir, trianguler, type Solide, type V2 } from '../../src/babylon/solides'
import { construireLocomotive, construireWagon, placerBielle, type Forme } from '../../src/babylon/vehicules'
import { LOCOMOTIVES, type ModeleLoco } from '../../src/domaine/locomotives'
import type { GenreVehicule } from '../../src/domaine/materiel'
import type { Habit } from '../../src/domaine/pieces'
import { empreinte } from './empreinte'

/**
 * Relevé sur les trains dessinés par three.js, la veille du portage : teinte (« * » : porte une ombre), nombre de
 * triangles, aire vue de face en mm², et place, gauche et droite distinguées. Le portage ne devait rien changer à ce qu'on voit.
 * Relevé refait au lot 247 pour ce qu'il a changé exprès : bielle de la vapeur, pare-brise, feux de queue, vert des marchandises.
 */
const TRAINS: [ModeleLoco, GenreVehicule, number, string][] = [
  ['electrique', 'locomotive', 0, '#12a5a0* 184 6680 8298 | #22302a 332 2194 3191 | #bfe3f2 32 704 1056 | #d9a860 96 472 889 | #f4dc3a 84 194 257 | #fff3b0 80 138 220 | #ffffff 64 369 428 | #ffffff* 168 6479 6474'],
  ['electrique', 'wagon', 0, '#12a5a0* 12 560 309 | #22302a 192 1254 2186 | #d9a860 96 375 700 | #e86aa6* 152 8251 10271 | #f4f6f8* 12 952 671'],
  ['electrique', 'wagon', 1, '#12a5a0* 12 560 309 | #22302a 192 1254 2186 | #d9a860 96 375 700 | #e86aa6* 12 1408 1477 | #f4dc3a* 140 6843 8794 | #f4f6f8* 12 952 671'],
  ['electrique', 'voiture', 0, '#22302a 192 1254 2186 | #bfe3f2 80 451 1392 | #d9a860 96 375 700 | #e86aa6* 92 6211 10595 | #ffffff* 76 3510 5141'],
  ['electrique', 'voiture', 1, '#22302a 192 1254 2186 | #bfe3f2 80 451 1392 | #d9a860 96 375 700 | #f4dc3a* 92 6211 10595 | #ffffff* 76 3510 5141'],
  ['vapeur', 'locomotive', 0, '#1f5f4a 84 97 129 | #1f5f4a* 124 6078 6272 | #22302a 924 8587 13156 | #22302a* 168 5645 5847 | #a8244c 32 500 986 | #bfe3f2 116 329 590 | #c8405f 192 1009 1997 | #f2b632 312 1747 1727 | #fff3b0 120 141 235'],
  ['vapeur', 'wagon', 0, '#22302a 192 1254 2186 | #8a5a2b* 140 6843 8794 | #c99a5b* 240 4925 5012 | #d9a860 96 375 700 | #e8c48a 240 711 576'],
  ['vapeur', 'wagon', 1, '#22302a 192 1254 2186 | #5a7d3a* 140 6843 8794 | #c99a5b* 240 4925 5012 | #d9a860 96 375 700 | #e8c48a 240 711 576'],
  ['vapeur', 'voiture', 0, '#22302a 192 1254 2186 | #22302a* 76 3510 5141 | #8a5a2b* 92 6211 10595 | #bfe3f2 80 451 1392 | #d9a860 96 375 700'],
  ['vapeur', 'voiture', 1, '#22302a 192 1254 2186 | #22302a* 76 3510 5141 | #5a7d3a* 92 6211 10595 | #bfe3f2 80 451 1392 | #d9a860 96 375 700'],
  ['diesel', 'locomotive', 0, '#1d2f45* 4 461 573 | #22302a 964 6983 9494 | #26313f 52 1654 1591 | #26313f* 12 1282 2249 | #3c424c* 58 1778 2814 | #6a8098 8 746 579 | #6a8098* 278 4759 7292 | #7c2340 172 123 -19 | #d9a860 192 750 1401 | #f4f6f8 26 307 951 | #f4f6f8* 52 962 1960 | #fff3b0 172 123 213'],
  ['diesel', 'wagon', 0, '#12a5a0* 12 560 309 | #22302a 192 1254 2186 | #2b3a55* 140 6843 8794 | #d9a860 96 375 700 | #e86aa6* 12 1408 1477 | #f4f6f8* 12 952 671'],
  ['diesel', 'wagon', 1, '#12a5a0* 12 560 309 | #22302a 192 1254 2186 | #6f8f3a* 140 6843 8794 | #d9a860 96 375 700 | #e86aa6* 12 1408 1477 | #f4f6f8* 12 952 671'],
  ['diesel', 'voiture', 0, '#22302a 192 1254 2186 | #2b3a55* 92 6211 10595 | #3c424c* 76 3510 5141 | #bfe3f2 80 451 1392 | #d9a860 96 375 700'],
  ['diesel', 'voiture', 1, '#22302a 192 1254 2186 | #3c424c* 76 3510 5141 | #6f8f3a* 92 6211 10595 | #bfe3f2 80 451 1392 | #d9a860 96 375 700'],
  ['grandeVitesse', 'locomotive', 0, '#203450 60 278 768 | #203450* 2 183 245 | #22302a 548 6267 6832 | #4a515c 12 237 277 | #4a515c* 134 4550 4363 | #d9a860 144 562 896 | #f4f6f8* 36 679 1457 | #ff6600* 100 2587 5716 | #fff3b0 80 56 88'],
  ['grandeVitesse', 'wagon', 0, '#12a5a0* 12 560 309 | #22302a 192 1254 2186 | #d9a860 96 375 700 | #e86aa6* 12 1408 1477 | #f4f6f8* 12 952 671 | #ff6600* 140 6843 8794'],
  ['grandeVitesse', 'voiture', 0, '#203450 80 430 1294 | #22302a 404 6714 7517 | #4a515c* 44 3624 4589 | #d9a860 96 375 700 | #f4f6f8* 16 677 1452 | #ff6600* 16 2030 4486'],
  ['grandeVitesse', 'voiture', 1, '#203450 40 183 582 | #203450* 2 183 83 | #22302a 380 4442 5975 | #4a515c 12 237 -121 | #4a515c* 90 3356 3896 | #7c2340 80 56 -37 | #d9a860 96 375 700 | #f4f6f8* 36 607 1385 | #ff6600* 100 2371 4869'],
  ['tramtrain', 'locomotive', 0, '#123a5e 188 1149 2570 | #123a5e* 58 1876 1817 | #141c2b 20 189 295 | #141c2b* 42 811 1087 | #1c2f4a 32 794 2279 | #1e98f0 20 243 781 | #1e98f0* 72 2485 4453 | #22302a 276 3237 2542 | #d9a860 96 375 688 | #f4f6f8* 44 637 343 | #fff3b0 80 62 80'],
  ['tramtrain', 'wagon', 0, '#123a5e 176 806 2137 | #123a5e* 38 1784 1767 | #141c2b 8 46 139 | #1c2f4a 24 844 2492 | #1e98f0 20 279 829 | #1e98f0* 82 3466 5750 | #22302a 216 3878 4324 | #d9a860 96 375 700 | #f4f6f8* 44 1024 953'],
  ['tramtrain', 'wagon', 2, '#123a5e 188 1149 2213 | #123a5e* 58 1876 1779 | #141c2b 20 189 88 | #141c2b* 42 811 1043 | #1c2f4a 32 794 2374 | #1e98f0 20 243 664 | #1e98f0* 72 2485 4702 | #22302a 204 2566 4277 | #7c2340 80 62 -22 | #d9a860 96 375 713 | #f4f6f8* 44 637 830'],
  ['regional', 'locomotive', 0, '#1b2a44 12 219 320 | #1b2a44* 12 234 659 | #1e1e8c* 200 5672 9521 | #22302a 476 5739 7045 | #8fb4d6 68 888 2402 | #b4d957 40 623 1849 | #d9a860 144 562 927 | #dfe3ea 12 276 320 | #dfe3ea* 44 1463 1866 | #fff3b0 80 80 132'],
  ['regional', 'wagon', 0, '#1e1e8c* 130 5239 8997 | #22302a 380 4383 5715 | #8fb4d6 48 1046 3196 | #b4d957 40 565 1732 | #d9a860 96 375 700 | #dfe3ea* 18 1047 1571'],
  ['marchandises', 'locomotive', 0, '#22302a 732 8882 10621 | #226a08* 74 2913 6908 | #24405c 64 924 977 | #7c2340 160 104 2 | #8a9199 264 670 900 | #8a9199* 106 3855 4530 | #cfd5da* 8 860 2273 | #d9a860 192 750 1401 | #f4f6f8 4 276 890 | #fff3b0 160 104 200'],
  ['marchandises', 'wagon', 0, '#22302a 468 2623 5832 | #226a08 12 838 75 | #8a9199* 184 8589 11487 | #d9a860 96 375 700'],
  ['marchandises', 'wagon', 1, '#22302a 448 3525 5622 | #226a08 72 1114 1114 | #3d4652 252 3299 4353 | #8a9199* 92 3629 3671 | #d9a860 96 375 700'],
  ['autorail', 'locomotive', 0, '#1c1eb4* 92 956 1864 | #1c2f4a 52 788 2372 | #1c2f4a* 4 266 294 | #22302a 420 5572 5858 | #22302a* 20 304 645 | #4a515c 240 2116 4337 | #4a515c* 122 3289 3037 | #7c2340 80 62 -24 | #b4bad0 12 48 149 | #b4bad0* 86 3175 6912 | #d9a860 192 750 1401 | #fff3b0 80 62 114'],
  ['autorail', 'wagon', 0, '#12a5a0* 12 560 309 | #22302a 192 1254 2186 | #b4bad0* 140 6843 8794 | #d9a860 96 375 700 | #e86aa6* 12 1408 1477 | #f4f6f8* 12 952 671'],
  ['autorail', 'voiture', 0, '#1c1eb4* 76 3510 5141 | #22302a 192 1254 2186 | #b4bad0* 92 6211 10595 | #bfe3f2 80 451 1392 | #d9a860 96 375 700'],
]
const PIECES: [Habit, string][] = [
  ['passage', '#6b7078* 24 99008 1617014 | #d63a2f* 48 2616 141508 | #f4f4f0* 72 5816 440447 | #ffffff* 96 1302 298'],
  ['clochette', '#22302a* 12 512 829 | #e6c88f* 12 7872 48597 | #f2b632* 210 1017 2717'],
  ['pont-arcs', '#d63a2f* 792 18157 577636'],
  ['grand-pont', '#f07a1c* 1176 17780 543238'],
  ['plaque', '#2f9e5b 32 83254 2407975 | #9fd8b4 96 51686 952940'],
  ['y-un', '#a97f3f* 24 6970 93427 | #e6c88f* 24 47040 809543'],
  ['y-deux', '#a97f3f* 24 6970 96873 | #e6c88f* 24 47040 837368'],
  ['aiguillage-gauche', '#e6c88f* 72 29760 1387248'],
  ['aiguillage-droit', '#e6c88f* 72 29760 1433209'],
]

/** À une unité près : les additions ne se font pas dans le même ordre. */
function pareil(vu: string, attendu: string, nom: string) {
  const lire = (e: string) => e.split(' | ').map((l) => l.split(' '))
  const [a, b] = [lire(vu), lire(attendu)]
  expect(a.map((l) => l.slice(0, 2)), `${nom} : teintes et triangles`).toEqual(b.map((l) => l.slice(0, 2)))
  a.forEach((l, i) => [2, 3].forEach((k) => expect(Math.abs(Number(l[k]) - Number(b[i]![k])), `${nom}, ${l[0]}`).toBeLessThanOrEqual(1)))
}

const entier = (f: Forme) => [
  ...f.caisse,
  ...(f.bielle ? [{ ...f.bielle.forme, positions: f.bielle.forme.positions.map((v, i) => v + [0, ...placerBielle(f.bielle!, 0)][i % 3]!) }] : []),
  ...f.roues.map(({ x, z, rayon, forme }) => ({ ...forme, positions: forme.positions.map((v, i) => v + [x, rayon, z][i % 3]!) })),
]

describe('les trains portés dans le nouveau moteur', () => {
  it('l’empreinte voit une pièce passée de l’autre côté', () => {
    const cube = (): Solide => deplacer(boite(4, 4, 4, { couleur: '#123456', rugosite: 0.5, sorte: 'peinte' }), 10, 5, 3)
    expect(empreinte(reunir([refleter(cube())]))).not.toBe(empreinte(reunir([cube()])))
    // Le Y ouvert devant et le Y ouvert derrière ne diffèrent que par leur reflet.
    const vers = (habit: Habit) => empreinte(reunir(construireHabit(habit, 216, 40, 12)))
    expect(vers('y-un')).not.toBe(vers('y-deux'))
  })

  it('ont, triangle pour triangle, la forme et les teintes d’avant le portage', () => {
    expect(new Set(TRAINS.map(([id]) => id))).toEqual(new Set(LOCOMOTIVES.map((l) => l.id)))
    for (const [id, genre, rang, attendu] of TRAINS) pareil(empreinte(entier(genre === 'locomotive' ? construireLocomotive(id) : construireWagon(id, rang, genre))), attendu, `${id}, ${genre} ${rang}`)
  })

  it('les pièces particulières aussi : route, barrières, clochette, arcs, plaque, aiguillages', () => {
    for (const [habit, attendu] of PIECES) pareil(empreinte(reunir(construireHabit(habit, 216, 40, 12))), attendu, habit)
  })

  it('tous les wagons et voitures se construisent, à tous les rangs, sans contour impossible à découper', () => {
    for (const { id } of LOCOMOTIVES) {
      expect(construireLocomotive(id).caisse.length, id).toBeGreaterThan(0)
      for (const genre of ['wagon', 'voiture'] as const) for (let rang = 0; rang < 6; rang++) expect(construireWagon(id, rang, genre).caisse.length, `${id}, ${genre} ${rang}`).toBeGreaterThan(0)
    }
  })

  it('un contour qui se croise ou se répète est refusé, au lieu de laisser un trou', () => {
    const croise: V2[] = [[0, 0], [10, 10], [20, 0], [20, 10], [10, 0], [0, 10]]
    const repete: V2[] = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]
    for (const contour of [croise, repete]) expect(() => trianguler(contour)).toThrow('ne se découpe pas')
  })

  it('ni les trains, ni la nouvelle vue, ni les trains du jeu n’ont besoin de three.js', () => {
    const racine = resolve(__dirname, '../../src')
    const vus = new Set<string>()
    const suivre = (fichier: string) => {
      if (vus.has(fichier)) return
      vus.add(fichier)
      for (const [, de] of readFileSync(fichier, 'utf8').matchAll(/^(?:import|export)\s(?!type\s)(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)) {
        expect(de, fichier).not.toMatch(/^three/)
        if (de!.startsWith('.')) suivre(resolve(dirname(fichier), `${de}.ts`))
      }
    }
    for (const f of ['babylon/relief.ts', 'babylon/vehicules.ts', 'babylon/habits.ts', 'jeu/rendu/train-fiche.ts']) suivre(resolve(racine, f))
    expect([...vus].some((f) => f.endsWith('babylon/solides.ts'))).toBe(true)
  })

  it('un contour creux se découpe sans rien ajouter ni rien laisser', () => {
    const eclair: V2[] = [[20.5, 28], [13, 28], [17, 34], [13, 34], [7, 25.5], [15, 25.5], [12, 22], [20.5, 24.5]]
    const aire = (p: readonly V2[]) => Math.abs(p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length]![1] - p[(i + 1) % p.length]![0] * y, 0)) / 2
    for (const contour of [eclair, [...eclair].reverse()]) {
      const triangles = trianguler(contour)
      expect(triangles).toHaveLength(contour.length - 2)
      expect(triangles.reduce((s, t) => s + aire(t), 0)).toBeCloseTo(aire(contour), 6)
    }
  })
})
