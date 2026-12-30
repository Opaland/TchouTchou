import { describe, expect, it } from 'vitest'
import { ecrireCopie, lireCopie } from '../../src/domaine/copie'
import { FAVORIS_MAX, DONNEES_DEFAUT, type Donnees, type Favori } from '../../src/domaine/sauvegarde'
import { completer, reparer } from '../../src/domaine/recuperation'

const JOUR = Date.UTC(2026, 11, 28)
const L = (n: number) => Array.from({ length: n }, () => ({ piece: 'droite-longue' }))
const G = (n: number) => Array.from({ length: n }, () => ({ piece: 'courbe-grande', sens: 1 as const }))
const fav = (id: string, elements: Favori['circuit']['elements'], nom = id): Favori => ({ circuit: { id, nom, elements }, ajoute: 1 })
const ROND = fav('rond', G(8))
const OVALE = fav('ovale', [...G(4), ...L(2), ...G(4), ...L(2)])
const brut = (state: object, version = 0) => JSON.stringify({ state, version })
const lu = (texte: string) => {
  const l = lireCopie(texte, JOUR)
  if (!l.ok) throw new Error(l.raison)
  return l
}

describe('relire une sauvegarde abîmée', () => {
  const ETAT = { inventaire: { 'droite-longue': 12, 'courbe-grande': 16 }, cotesRevues: true, favoris: [ROND, OVALE] }

  it('entière, mais d’une caisse à moitié illisible : ce qui se lit revient', () => {
    const l = lu(brut({ ...ETAT, inventaire: { 'droite-longue': 12, 'courbe-grande': '16' } }))
    expect(l.abimee).toBe(true)
    expect(l.donnees.inventaire).toEqual({ 'droite-longue': 12 })
    expect(l.donnees.favoris.map((f) => f.circuit.id)).toEqual(['rond', 'ovale'])
  })

  it('coupée en route : jamais un nombre ni un circuit à moitié', () => {
    const entier = brut(ETAT)
    // Coupée au milieu du « 16 » : la quantité n’est pas lue « 1 ».
    const chiffre = entier.slice(0, entier.indexOf('16') + 1)
    expect(lu(chiffre).donnees.inventaire).toEqual({ 'droite-longue': 12 })
    // Coupée au milieu du second circuit : le premier entier, pas un ovale tronqué.
    const second = entier.slice(0, entier.lastIndexOf('droite-longue'))
    expect(lu(second).donnees.favoris.map((f) => f.circuit.id)).toEqual(['rond'])
  })

  it('coupée n’importe où : rien qui ne soit dans l’original', () => {
    const entier = brut({ ...ETAT, piece: { largeur: 3000, profondeur: 2000, meubles: [] }, defisReussis: [] })
    for (let i = 0; i < entier.length; i++) {
      const r = reparer(entier.slice(0, i)) as { state?: { inventaire?: Record<string, number>; favoris?: Favori[] } } | null
      for (const [id, q] of Object.entries(r?.state?.inventaire ?? {})) expect(q).toBe(ETAT.inventaire[id as 'droite-longue'])
      for (const f of r?.state?.favoris ?? []) expect([ROND, OVALE]).toContainEqual(f)
    }
  })

  it('le circuit personnel mis de côté pendant un défi revient, pas l’essai', () => {
    const l = lu(brut({ brouillon: { elements: L(1), nom: 'essai', defi: 'x' }, horsDefi: { brouillon: { elements: L(3), nom: 'à moi' }, brouillonAvant: null } }))
    expect(l.donnees.brouillon?.nom).toBe('à moi')
  })

  it('sans rien de lisible, d’une version plus récente, ou d’une autre nature : refusée', () => {
    expect(lireCopie(brut({ inventaire: 'oups' }), JOUR)).toEqual({ ok: false, raison: 'rien-a-relire' })
    expect(lireCopie('{"state":{"inventaire":{"droite-lon', JOUR)).toEqual({ ok: false, raison: 'rien-a-relire' })
    expect(lireCopie(brut(ETAT, 3), JOUR)).toEqual({ ok: false, raison: 'trop-recent' })
    expect(lireCopie('{"state":{"inventaire" ### ', JOUR)).toEqual({ ok: false, raison: 'rien-a-relire' })
    expect(lireCopie('{"application":', JOUR)).toEqual({ ok: false, raison: 'illisible' })
  })

  it('la clé d’analyse n’entre pas dans ce qu’on relit', () => {
    const l = lu(brut({ favoris: [fav('a', G(8), 'sk-ant-api03-FAUSSE_cle-pour-le-test')] }))
    expect(JSON.stringify(l.donnees)).not.toContain('sk-ant-')
    expect(ecrireCopie(l.donnees, JOUR)).not.toContain('sk-ant-')
  })
})

describe('ajouter ce qui a été relu, sans rien retirer', () => {
  const ICI: Donnees = { ...DONNEES_DEFAUT, inventaire: { 'droite-longue': 20, 'droite-courte': 2 }, materiel: { locomotive: 2, wagon: 0, voiture: 1 }, favoris: [ROND], piece: { largeur: 3000, profondeur: 2000, meubles: [] }, brouillon: { elements: L(2), nom: 'ici' }, defisReussis: [], montesRetires: ['LLLL'] }
  const LU: Donnees = { ...DONNEES_DEFAUT, inventaire: { 'droite-longue': 12, 'courbe-grande': 16 }, materiel: { locomotive: 1, wagon: 3, voiture: 0 }, favoris: [{ ...fav('autre', G(8)), monte: { dernier: 5, fois: 2 } }, OVALE], piece: { largeur: 1000, profondeur: 1000, meubles: [] }, brouillon: { elements: L(5), nom: 'là-bas' }, montesRetires: ['GGGG'], ecartes: [ROND.circuit] }

  it('la caisse garde le plus grand nombre de chaque pièce, les listes s’additionnent', () => {
    const { donnees, reste } = completer(ICI, LU)
    expect(donnees.inventaire).toEqual({ 'droite-longue': 20, 'droite-courte': 2, 'courbe-grande': 16 })
    expect(donnees.materiel).toEqual({ locomotive: 2, wagon: 3, voiture: 1 })
    expect(donnees.favoris.map((f) => f.circuit.id)).toEqual(['rond', 'ovale'])
    // La même forme n’est pas gardée deux fois, mais sa marque « monté » revient.
    expect(donnees.favoris[0]!.monte).toEqual({ dernier: 5, fois: 2 })
    expect(donnees.montesRetires).toEqual(['GGGG', 'LLLL'])
    // Un circuit gardé ici n’est pas écarté par un ancien fichier.
    expect(donnees.ecartes).toEqual([])
    expect(donnees.piece).toBe(ICI.piece)
    expect(donnees.brouillon).toBe(ICI.brouillon)
    expect(reste).toEqual(['piece', 'atelier'])
  })

  it('un appareil vide reprend la pièce, les mesures et l’atelier', () => {
    const cotes = { ...DONNEES_DEFAUT.cotes, droiteLongue: 210 }
    const { donnees, reste } = completer(DONNEES_DEFAUT, { ...LU, cotes })
    expect(donnees.cotes).toEqual(cotes)
    expect(donnees.piece).toEqual(LU.piece)
    expect(donnees.brouillon).toEqual(LU.brouillon)
    expect(reste).toEqual([])
  })

  it('des mesures prises ici ne sont pas remplacées', () => {
    const cotes = { ...DONNEES_DEFAUT.cotes, droiteLongue: 210 }
    const r = completer({ ...ICI, cotes }, { ...LU, cotes: { ...cotes, droiteLongue: 199 } })
    expect(r.donnees.cotes).toEqual(cotes)
    expect(r.reste).toContain('cotes')
  })

  it('deux circuits différents sous le même numéro restent deux', () => {
    const { donnees } = completer(ICI, { ...LU, favoris: [fav('rond', OVALE.circuit.elements)] })
    expect(donnees.favoris.map((f) => f.circuit.id)).toEqual(['rond', 'rond-2'])
  })

  it('boîte pleine : ceux d’ici restent, et l’on compte ceux qui n’entrent pas', () => {
    const pleins = Array.from({ length: FAVORIS_MAX }, (_, i) => fav(`f${i}`, [...L(i % 40), ...G(1 + Math.floor(i / 40))]))
    const r = completer({ ...ICI, favoris: pleins }, { ...LU, favoris: [OVALE] })
    expect(r.donnees.favoris).toHaveLength(FAVORIS_MAX)
    expect(r.sansPlace).toBe(1)
  })
})

describe('les décors relus d’une sauvegarde abîmée', () => {
  const code = (i: number) => i.toString(2).padStart(9, '0').replace(/0/g, 'G').replace(/1/g, 'L')
  const decors = (de: number, a: number) => Object.fromEntries(Array.from({ length: a - de }, (_, i) => [code(de + i), [{ genre: 'arbre', x: 0, y: 0 }]])) as unknown as Donnees['decors']

  it('200 circuits déjà décorés : rien n’entre, et rien n’est annoncé', () => {
    const ici = { ...DONNEES_DEFAUT, decors: decors(0, 200) }
    expect(completer(ici, { ...DONNEES_DEFAUT, decors: decors(200, 203) }).donnees.decors).toBe(ici.decors)
  })

  it('une seule place libre : le plus récent entre, ceux d’ici restent', () => {
    const ici = { ...DONNEES_DEFAUT, decors: decors(0, 199) }
    const r = completer(ici, { ...DONNEES_DEFAUT, decors: decors(200, 203) }).donnees.decors
    expect(Object.keys(r).sort()).toEqual([...Object.keys(ici.decors), code(202)].sort())
  })
})

describe('la clé d’analyse et les copies', () => {
  it('tapée par mégarde dans un nom, elle ne part pas dans la copie', () => {
    const d: Donnees = { ...DONNEES_DEFAUT, favoris: [fav('a', G(8), 'sk-ant-api03-FAUSSE')] }
    expect(ecrireCopie(d, JOUR)).not.toContain('sk-ant-')
  })
})
