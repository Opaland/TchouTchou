import { describe, expect, it, vi } from 'vitest'
import type { Circuit } from '../../src/domaine/circuit'
import { creerAlea, entier } from '../../src/domaine/alea'
import { compteur, etalage, garder, libelleDate, libelleMonte, marquer, oublier, parForme, ranger, reprendre, retirer, titreDePile, trouver, type Oubli } from '../../src/domaine/montes'
import { assainir, FAVORIS_MAX, type Favori } from '../../src/domaine/sauvegarde'
import { signature } from '../../src/domaine/solveur'
import { useMagasin } from '../../src/etat/magasin'

const G = { piece: 'courbe-grande', sens: 1 } as const
const D = { piece: 'courbe-grande', sens: -1 } as const
const L = { piece: 'droite-longue' } as const
const cercle: Circuit = { id: 'cercle', nom: 'Le petit tour', elements: Array(8).fill(G) }
const ovale: Circuit = { id: 'ovale', nom: 'L’ovale', elements: [G, G, G, G, L, G, G, G, G, L] }
/** Le même ovale, parti d'un autre rail et tournant dans l'autre sens : un nouveau tirage. */
const ovaleAutrement: Circuit = { id: 'tirage-2', nom: 'L’ovale', elements: [D, D, L, D, D, D, D, L, D, D] }

/** Midi, heure de l'appareil : les libellés ne dépendent ni du fuseau ni de l'heure du test. */
const jour = (a: number, m: number, j: number, h = 12) => new Date(a, m - 1, j, h).getTime()

describe('marquer un circuit monté', () => {
  it('garde le circuit s’il ne l’était pas, et note la date', () => {
    const f = marquer([], cercle, 1000)
    expect(f).toEqual([{ circuit: cercle, ajoute: 1000, monte: { dernier: 1000, fois: 1 } }])
  })
  it('compte les fois et retient la dernière date, sans toucher au reste', () => {
    const depart: Favori[] = [{ circuit: cercle, ajoute: 5 }, { circuit: ovale, ajoute: 6 }]
    const une = marquer(depart, ovale, 1000)
    const deux = marquer(une, ovale, 2000)
    expect(deux).toEqual([{ circuit: cercle, ajoute: 5 }, { circuit: ovale, ajoute: 6, monte: { dernier: 2000, fois: 2 } }])
    expect(depart[1]).toEqual({ circuit: ovale, ajoute: 6 })
  })
  it('plafonne le nombre de fois', () => {
    const f = marquer([{ circuit: cercle, ajoute: 1, monte: { dernier: 1, fois: 999 } }], cercle, 2)
    expect(f[0]?.monte).toEqual({ dernier: 2, fois: 999 })
  })
  it('reconnaît le même circuit venu d’un autre tirage, par sa signature', () => {
    expect(signature(ovaleAutrement)).toBe(signature(ovale))
    const f = marquer([{ circuit: ovale, ajoute: 6 }], ovaleAutrement, 1000)
    expect(f).toHaveLength(1)
    expect(f[0]?.circuit.id).toBe('ovale')
    expect(trouver(f, ovaleAutrement)?.monte?.fois).toBe(1)
    expect(trouver(f, cercle)).toBeUndefined()
  })
  it('retire la marque sans perdre le circuit gardé', () => {
    const f = retirer(marquer([{ circuit: cercle, ajoute: 5 }], cercle, 1000), cercle)
    expect(f).toEqual([{ circuit: cercle, ajoute: 5 }])
    expect('monte' in f[0]!).toBe(false)
  })
  it('deux circuits gardés de même forme : c’est le monté qui dit si la forme a été montée', () => {
    // Une sauvegarde d'avant : « Le petit tour » gardé, puis le même rond inventé dans l'atelier et monté.
    const invente: Circuit = { id: 'atelier-abc', nom: 'Rond de Léo', elements: Array(8).fill(D) }
    const favoris: Favori[] = [{ circuit: cercle, ajoute: 1 }, { circuit: invente, ajoute: 2, monte: { dernier: 9, fois: 1 } }, { circuit: { ...invente, id: 'atelier-def' }, ajoute: 3 }]
    expect(parForme(favoris).get(signature(cercle))).toBe(favoris[1])
    // Sans circuit monté, ou avec deux, le premier rangé garde la parole.
    expect(parForme([favoris[0]!, favoris[2]!]).get(signature(cercle))).toBe(favoris[0])
    const deux: Favori[] = [{ circuit: cercle, ajoute: 1, monte: { dernier: 3, fois: 1 } }, favoris[1]!]
    expect(parForme(deux).get(signature(cercle))).toBe(deux[0])
  })
  it('retrouve un circuit gardé par sa forme, monté ou non', () => {
    const s = parForme(marquer([{ circuit: cercle, ajoute: 5 }, { circuit: ovale, ajoute: 6 }], ovale, 1000))
    expect([...s.keys()]).toEqual([signature(cercle), signature(ovale)])
    expect(s.get(signature(ovaleAutrement))?.monte).toEqual({ dernier: 1000, fois: 1 })
    expect(s.get(signature(cercle))?.monte).toBeUndefined()
  })
})

describe('le bandeau de fête, au magasin', () => {
  const m = () => useMagasin.getState()
  const monter = () => {
    useMagasin.setState({ favoris: [], oublies: [], marquage: null, onglet: 'idees' })
    m().marquerMonte(cercle)
  }
  it('« Annuler » ne vaut qu’une fois : rappelé plus tard, il ne défait pas ce qui a été fait depuis', () => {
    monter()
    m().annulerMarquage()
    expect(m().favoris).toEqual([])
    useMagasin.setState({ favoris: [{ circuit: ovale, ajoute: 1 }] })
    m().annulerMarquage()
    expect(m().favoris.map((f) => f.circuit.id)).toEqual(['ovale'])
  })
  it('la fête ne suit pas d’un onglet à l’autre', () => {
    monter()
    expect(m().marquage?.sens).toBe('monte')
    m().aller('favoris')
    expect(m().marquage).toBeNull()
  })
})

describe('la boîte des circuits gardés a un fond', () => {
  const plein: Favori[] = Array.from({ length: FAVORIS_MAX }, (_, i) => ({ circuit: { ...cercle, id: `c${i}`, elements: [...cercle.elements, ...Array(i).fill(L)] }, ajoute: i }))
  it('ne promet pas de garder un circuit de plus que ce qui sera relu', () => {
    expect(marquer(plein, ovale, 1000)).toBe(plein)
    expect(garder(plein, ovale, 1000)).toBe(plein)
  })
  it('à la lecture, un 201e circuit gardé n’est pas relu', () => {
    const lus = assainir({ favoris: [...plein, { circuit: ovale, ajoute: 1 }] }).favoris
    expect(lus).toHaveLength(FAVORIS_MAX)
    expect(lus.map((f) => f.circuit.id)).not.toContain('ovale')
  })
  it('marque encore un circuit déjà dans la boîte pleine', () => {
    const f = marquer(plein, plein[3]!.circuit, 1000)
    expect(f).toHaveLength(FAVORIS_MAX)
    expect(f[3]?.monte).toEqual({ dernier: 1000, fois: 1 })
  })
  it('garde un circuit une seule fois, quelle que soit sa provenance', () => {
    const f = garder([{ circuit: ovale, ajoute: 6 }], ovaleAutrement, 1000)
    expect(f).toHaveLength(1)
    expect(garder([], ovale, 7)).toEqual([{ circuit: ovale, ajoute: 7 }])
  })
})

describe('ne plus garder, puis se raviser', () => {
  const a: Favori = { circuit: { ...cercle, id: 'a' }, ajoute: 1 }
  const b: Favori = { circuit: ovale, ajoute: 2, monte: { dernier: 500, fois: 7 } }
  const c: Favori = { circuit: { ...cercle, id: 'c', elements: Array(16).fill({ piece: 'courbe-petite', sens: 1 }) }, ajoute: 3 }
  it('retire le circuit, reconnu par sa forme, et retient ce qu’il était', () => {
    const r = oublier([a, b, c], [], ovaleAutrement)
    expect(r.favoris).toEqual([a, c])
    expect(r.oublies).toEqual([{ favori: b, rang: 1 }])
    expect(oublier([a], [], ovale)).toEqual({ favoris: [a], oublies: [] })
  })
  it('le reprend à sa place avec son histoire de montage', () => {
    const r = oublier([a, b, c], [], ovale)
    const repris = reprendre(r.favoris, r.oublies, ovaleAutrement)
    expect(repris).toEqual({ favoris: [a, b, c], oublies: [] })
    expect(reprendre([a], [], ovale)).toBeNull()
  })
  it('montre les circuits retirés à leur place, quel que soit l’ordre des remords', () => {
    const un = oublier([a, b, c], [], b.circuit)
    const deux = oublier(un.favoris, un.oublies, c.circuit)
    expect(deux.favoris).toEqual([a])
    expect(etalage(deux.favoris, deux.oublies)).toEqual([a, b, c])
    // On reprend d'abord le premier retiré : le second reste à sa place, après lui.
    const repris = reprendre(deux.favoris, deux.oublies, b.circuit)!
    expect(repris.favoris).toEqual([a, b])
    expect(etalage(repris.favoris, repris.oublies)).toEqual([a, b, c])
    expect(reprendre(repris.favoris, repris.oublies, c.circuit)?.favoris).toEqual([a, b, c])
  })
  it('retirer le 2e puis le 1er, reprendre le 2e : chacun garde sa place', () => {
    const un = oublier([a, b, c], [], b.circuit)
    const deux = oublier(un.favoris, un.oublies, a.circuit)
    expect(etalage(deux.favoris, deux.oublies)).toEqual([a, b, c])
    const repris = reprendre(deux.favoris, deux.oublies, b.circuit)!
    expect(repris.favoris).toEqual([b, c])
    expect(etalage(repris.favoris, repris.oublies)).toEqual([a, b, c])
    expect(reprendre(repris.favoris, repris.oublies, a.circuit)).toEqual({ favoris: [a, b, c], oublies: [] })
  })
  it('des retraits et des remords dans n’importe quel ordre ne déplacent jamais une carte', () => {
    const alea = creerAlea(7)
    const tous: Favori[] = Array.from({ length: 7 }, (_, i) => ({ circuit: { ...cercle, id: `f${i}`, elements: [...cercle.elements, ...Array(i + 1).fill(L)] }, ajoute: i }))
    for (let essai = 0; essai < 300; essai++) {
      let etat = { favoris: tous, oublies: [] as Oubli[] }
      for (let coup = 0; coup < 12; coup++) {
        const f = tous[entier(alea, 0, tous.length - 1)]!
        etat = etat.favoris.includes(f) ? oublier(etat.favoris, etat.oublies, f.circuit) : reprendre(etat.favoris, etat.oublies, f.circuit)!
        expect(etalage(etat.favoris, etat.oublies)).toEqual(tous)
        expect(etat.favoris).toEqual(tous.filter((x) => etat.favoris.includes(x)))
      }
    }
  })
  it('ne reprend pas dans une boîte pleine', () => {
    const plein: Favori[] = Array.from({ length: FAVORIS_MAX }, (_, i) => ({ circuit: { ...cercle, id: `p${i}`, elements: [...cercle.elements, ...Array(i + 1).fill(L)] }, ajoute: i }))
    expect(reprendre(plein, [{ favori: b, rang: 0 }], ovale)).toBeNull()
  })
})

describe('date du montage en clair', () => {
  const maintenant = jour(2026, 12, 26)
  it('dit aujourd’hui, hier, puis le jour', () => {
    expect(libelleDate(jour(2026, 12, 26, 8), maintenant)).toBe('aujourd’hui')
    expect(libelleDate(jour(2026, 12, 25, 23), jour(2026, 12, 26, 1))).toBe('hier')
    expect(libelleDate(jour(2026, 12, 24), maintenant)).toBe('le 24 décembre')
    expect(libelleDate(jour(2026, 3, 1), maintenant)).toBe('le 1er mars')
  })
  it('donne l’année quand ce n’est plus la même', () => {
    expect(libelleDate(jour(2025, 12, 26), maintenant)).toBe('le 26 décembre 2025')
    expect(libelleDate(jour(2025, 12, 31, 23), jour(2026, 1, 1, 1))).toBe('hier')
  })
  it('ne parle jamais du futur quand l’horloge a reculé', () => {
    expect(libelleDate(jour(2026, 12, 28), maintenant)).toBe('aujourd’hui')
  })
  it('ajoute le nombre de fois à partir de deux', () => {
    expect(libelleMonte({ dernier: jour(2026, 12, 25), fois: 1 }, maintenant)).toBe('Monté hier')
    expect(libelleMonte({ dernier: jour(2026, 12, 20), fois: 3 }, maintenant)).toBe('Monté 3 fois, le 20 décembre')
    expect(libelleMonte({ dernier: jour(2026, 12, 26, 9), fois: 2 }, maintenant)).toBe('Monté 2 fois, aujourd’hui')
  })
  it('compte les jours au calendrier de l’appareil, pas à celui de Greenwich', () => {
    try {
      // 26 décembre 2026, 10 h puis 11 h 30 UTC : à Auckland (UTC+13), minuit est passé entre les deux.
      vi.stubEnv('TZ', 'Pacific/Auckland')
      expect(new Date(Date.UTC(2026, 11, 26, 11, 30)).getDate(), 'le fuseau du test est bien pris').toBe(27)
      expect(libelleDate(Date.UTC(2026, 11, 26, 10), Date.UTC(2026, 11, 26, 11, 30))).toBe('hier')
      // À Los Angeles (UTC−8), 7 h et 9 h UTC le 26 tombent de part et d'autre de minuit.
      vi.stubEnv('TZ', 'America/Los_Angeles')
      expect(libelleDate(Date.UTC(2026, 11, 26, 7), Date.UTC(2026, 11, 26, 9))).toBe('hier')
      expect(libelleDate(Date.UTC(2026, 11, 25, 23), Date.UTC(2026, 11, 26, 1))).toBe('aujourd’hui')
    } finally {
      vi.unstubAllEnvs()
    }
  })
})

describe('mes circuits, montés ou non', () => {
  const m = (fois: number, dernier: number) => ({ dernier, fois })
  const favoris: Favori[] = [
    { circuit: { ...cercle, id: 'a' }, ajoute: 1, monte: m(1, 100) },
    { circuit: { ...cercle, id: 'b' }, ajoute: 2 },
    { circuit: { ...cercle, id: 'c' }, ajoute: 3, monte: m(2, 300) },
    { circuit: { ...cercle, id: 'd' }, ajoute: 4 },
  ]
  it('compte en mots simples', () => {
    expect(compteur(favoris)).toBe('2 circuits montés sur 4')
    expect(compteur(favoris.slice(0, 2))).toBe('1 circuit monté sur 2')
    expect(compteur(favoris.slice(1, 2))).toBe('Aucun circuit monté pour l’instant')
    expect(compteur([favoris[0]!, favoris[2]!])).toBe('Les 2 circuits sont montés')
    expect(compteur([favoris[0]!])).toBe('Ton circuit est monté')
  })

  it('un circuit retiré, encore à l’écran, se dit : le compte ne contredit pas les cartes (issue 220)', () => {
    expect(compteur(favoris.slice(1, 2), 1)).toBe('Aucun circuit monté pour l’instant, 1 retiré')
    expect(compteur(favoris, 2)).toBe('2 circuits montés sur 4, 2 retirés')
    expect(compteur([], 1)).toBe('Plus aucun circuit gardé, 1 retiré')
    expect(titreDePile('Déjà montés', 3, 0)).toBe('Déjà montés (3)')
    expect(titreDePile('Déjà montés', 3, 1)).toBe('Déjà montés (3, 1 retiré)')
    expect(titreDePile('Déjà montés', 0, 2)).toBe('Déjà montés (2 retirés)')
  })
  it('range les préférés, puis à monter, puis les montés une fois ; chaque circuit dans une seule pile', () => {
    const refait = (id: string, fois: number, dernier: number): Favori => ({ circuit: { ...cercle, id }, ajoute: 5, monte: m(fois, dernier) })
    const r = ranger([...favoris, refait('e', 5, 50), refait('f', 1, 400), refait('g', 2, 350)])
    // Le plus refait d'abord ; à égalité, le plus récent.
    expect(r.preferes.map((f) => f.circuit.id)).toEqual(['e', 'g', 'c'])
    expect(r.aMonter.map((f) => f.circuit.id)).toEqual(['b', 'd'])
    expect(r.montes.map((f) => f.circuit.id)).toEqual(['f', 'a'])
  })
})

describe('circuits montés relus sur l’appareil', () => {
  const el = { piece: 'courbe-grande', sens: 1 }
  const f = (id: string, monte?: unknown) => ({ circuit: { id, nom: id, elements: Array(8).fill(el) }, ajoute: 1, ...(monte === undefined ? {} : { monte }) })
  it('lit les favoris enregistrés avant cette donnée', () => {
    const d = assainir({ favoris: [f('ancien')] })
    expect(d.favoris).toHaveLength(1)
    expect(d.favoris[0]).toEqual({ circuit: { id: 'ancien', nom: 'ancien', elements: Array(8).fill(el) }, ajoute: 1 })
  })
  it('garde une marque saine et la borne', () => {
    const d = assainir({ favoris: [f('a', { dernier: 1234, fois: 3, autre: 'x' }), f('b', { dernier: 1234.9, fois: 5000.7 })] })
    expect(d.favoris[0]?.monte).toEqual({ dernier: 1234, fois: 3 })
    expect(d.favoris[1]?.monte).toEqual({ dernier: 1234, fois: 999 })
    expect(assainir({ favoris: [f('c', { dernier: 10, fois: 2.9 })] }).favoris[0]?.monte).toEqual({ dernier: 10, fois: 2 })
  })
  it('ramène à maintenant une date de montage venue du futur', () => {
    const d = assainir({ favoris: [f('a', { dernier: jour(2099, 1, 1), fois: 2 }), f('b', { dernier: 50, fois: 1 })] }, 1000)
    expect(d.favoris[0]?.monte).toEqual({ dernier: 1000, fois: 2 })
    expect(d.favoris[1]?.monte).toEqual({ dernier: 50, fois: 1 })
  })
  it('écarte une marque abîmée sans perdre le circuit', () => {
    const abimees = ['oui', 3, null, [], {}, { dernier: 'hier', fois: 1 }, { dernier: -5, fois: 1 }, { dernier: 1e300, fois: 1 }, { dernier: Number.NaN, fois: 1 }, { dernier: 10, fois: 0 }, { dernier: 10, fois: '2' }, { dernier: 10 }, { dernier: 10, fois: Number.POSITIVE_INFINITY }]
    const d = assainir({ favoris: abimees.map((m, i) => f(`c${i}`, m)) })
    expect(d.favoris).toHaveLength(abimees.length)
    for (const x of d.favoris) expect(x.monte, x.circuit.id).toBeUndefined()
  })
})

describe('se raviser dans le magasin', () => {
  it('annuler « Monté encore une fois » sur un circuit qu’on ne gardait plus le laisse reprenable, avec son compte', () => {
    const b: Favori = { circuit: ovale, ajoute: 2, monte: { dernier: 500, fois: 7 } }
    useMagasin.setState({ favoris: [b], oublies: [], marquage: null })
    useMagasin.getState().basculerFavori(ovale)
    expect(useMagasin.getState().favoris).toEqual([])
    expect(useMagasin.getState().oublies).toHaveLength(1)
    useMagasin.getState().marquerMonte(ovale)
    expect(useMagasin.getState().favoris[0]?.monte?.fois).toBe(8)
    expect(useMagasin.getState().oublies).toEqual([])
    useMagasin.getState().annulerMarquage()
    expect(useMagasin.getState().favoris).toEqual([])
    expect(useMagasin.getState().oublies).toHaveLength(1)
    useMagasin.getState().basculerFavori(ovale)
    expect(useMagasin.getState().favoris).toEqual([b])
    useMagasin.setState({ favoris: [], oublies: [], marquage: null })
  })
})
