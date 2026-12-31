import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { estAbime } from '../../src/domaine/abime'
import { caisseNeuve, departApres, reunirCaisses, toutes } from '../../src/domaine/caisses'
import type { Circuit, Element } from '../../src/domaine/circuit'
import { contenu, ecrireCopie, lireCopie, nomDeFichier } from '../../src/domaine/copie'
import { depuisLienCaisse, versLienCaisse } from '../../src/domaine/lien-caisse'
import { MATERIEL_VIDE } from '../../src/domaine/materiel'
import { completer } from '../../src/domaine/recuperation'
import { assainir, CAISSES_MAX, DONNEES_DEFAUT, NOM_CAISSE_MAX, type CaisseRangee, type Donnees } from '../../src/domaine/sauvegarde'
import { copieAnnulable, useMagasin } from '../../src/etat/magasin'
import { useRefus, useRetrouvees } from '../../src/etat/refus'
import { stockage } from '../../src/etat/stockage'
import { dire } from '../../src/vues/CopieDonnees'

const NOM = 'tchoutchou-v1'
const DOUBLE = 'tchoutchou-v1-caisses'
const G: Element = { piece: 'courbe-grande', sens: 1 }
const rond: Circuit = { id: 'f1', nom: 'Le rond', elements: Array<Element>(8).fill(G) }
const m = () => useMagasin.getState()
const garde = () => JSON.parse(localStorage.getItem(NOM)!).state
const noms = () => toutes(m()).map((c) => c.nom)
const rangee = (id: number, nom: string, inventaire = {}): CaisseRangee => ({ id, nom, inventaire, materiel: MATERIEL_VIDE, avant: null, materielAvant: null, plusAvant: [] })

/** L'application se rouvre : rien n'est écrit, tout est relu de l'appareil. */
async function repartir() {
  const texte = [localStorage.getItem(NOM), localStorage.getItem(DOUBLE)]
  useMagasin.setState({ ...DONNEES_DEFAUT, avant: null, materielAvant: null, plusAvant: [] })
  ;[NOM, DOUBLE].forEach((cle, i) => (texte[i] == null ? localStorage.removeItem(cle) : localStorage.setItem(cle, texte[i])))
  await useMagasin.persist.rehydrate()
}

function ailleurs(change: (etat: Record<string, unknown>) => Record<string, unknown>, prevenir = true) {
  vi.setSystemTime(Date.now() + 5000)
  const texte = JSON.stringify({ state: change(garde()), version: 0 })
  localStorage.setItem(NOM, texte)
  if (prevenir) window.dispatchEvent(new StorageEvent('storage', { key: NOM, newValue: texte }))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(Date.now() + 5000)
  useMagasin.setState({ ...DONNEES_DEFAUT, ouvert: null, propositions: null, marquage: null, avant: null, materielAvant: null, plusAvant: [], avantCopie: null, memoireAvant: null, caisseSupprimee: null, caisseProposee: null })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('les données d’avant les caisses nommées', () => {
  it('se lisent telles quelles : une seule caisse, sans nom, et rien de plus sur l’appareil', async () => {
    localStorage.setItem(NOM, JSON.stringify({ version: 0, state: { inventaire: { 'droite-longue': 4 }, materiel: { locomotive: 1, wagon: 0, voiture: 0 }, avant: { arbre: 1 }, favoris: [{ circuit: rond, ajoute: 5 }], cotesRevues: true } }))
    await useMagasin.persist.rehydrate()
    expect(m()).toMatchObject({ idCaisse: 1, nomCaisse: '', autresCaisses: [], inventaire: { 'droite-longue': 4 }, materiel: { locomotive: 1 }, avant: { arbre: 1 } })
    expect(m().favoris).toHaveLength(1)
    m().regler('arbre', 2)
    expect(localStorage.getItem(DOUBLE)).toBeNull()
  })
  it('la caisse ouverte reste écrite là où une ancienne version la lit', () => {
    m().regler('arbre', 1)
    m().creerCaisse('Rouge')
    m().regler('arbre', 7)
    expect(garde().inventaire).toEqual({ arbre: 7 })
  })
})

describe('passer d’une caisse à l’autre', () => {
  it('chacune a ses rails, ses trains et son « Annuler » ; le reste est commun', () => {
    m().basculerFavori(rond)
    m().noterMontage(rond, 3, [])
    m().ajouter({ 'droite-longue': 4 }, { locomotive: 1 })
    m().ajouter({ 'droite-longue': 4 })
    useMagasin.setState({ propositions: [], voulu: { tunnel: 2 }, taille: 30, dejaVus: ['GGGGGGGG'], brouillon: { elements: [G], nom: 'En cours' } })
    expect(m().creerCaisse('Rouge')).toBe(true)
    expect(m()).toMatchObject({ nomCaisse: 'Rouge', materiel: MATERIEL_VIDE, avant: null, plusAvant: [], propositions: null })
    // `toMatchObject` accepterait n'importe quoi à la place d'un objet vide.
    expect([m().inventaire, m().voulu, m().taille]).toEqual([{}, {}, null])
    // Ni les circuits, ni le montage, ni l'atelier, ni la mémoire des idées ne bougent.
    expect(m().favoris).toHaveLength(1)
    expect(m().montage?.etape).toBe(3)
    expect(m().brouillon?.nom).toBe('En cours')
    expect(m().dejaVus).toEqual(['GGGGGGGG'])

    m().regler('arbre', 3)
    m().ouvrirCaisse(1)
    expect(m()).toMatchObject({ nomCaisse: '', inventaire: { 'droite-longue': 8 }, materiel: { locomotive: 1 } })
    m().annuler()
    m().annuler()
    expect(m().inventaire).toEqual({})
    m().ouvrirCaisse(toutes(m())[1]!.id)
    expect(m().inventaire).toEqual({ arbre: 3 })
  })
  it('tient au rechargement, « Annuler » des caisses rangées compris', async () => {
    m().ajouter({ arbre: 2 })
    m().creerCaisse('Rouge')
    m().regler('tunnel', 1)
    const avant = toutes(m())
    useMagasin.setState({ ...DONNEES_DEFAUT }, false)
    localStorage.setItem(NOM, JSON.stringify({ version: 0, state: { ...garde(), idCaisse: avant[1]!.id, nomCaisse: 'Rouge', inventaire: { tunnel: 1 }, autresCaisses: [avant[0]] } }))
    await useMagasin.persist.rehydrate()
    expect(toutes(m())).toEqual(avant)
    m().ouvrirCaisse(1)
    m().annuler()
    expect(m().inventaire).toEqual({})
  })
  it('garde le même ordre, quelle que soit la caisse ouverte', () => {
    m().creerCaisse('B')
    m().creerCaisse('C')
    m().ouvrirCaisse(1)
    expect(noms()).toEqual(['', 'B', 'C'])
  })
})

describe('nommer', () => {
  it('borne à 24 caractères entiers, refuse un nom déjà pris et en trouve un à qui n’en donne pas', () => {
    expect(m().renommerCaisse(`  ${'🚂'.repeat(30)}`)).toBe(true)
    expect(Array.from(m().nomCaisse)).toHaveLength(NOM_CAISSE_MAX)
    m().renommerCaisse('Rouge')
    expect(m().creerCaisse(' rouge ')).toBe(false)
    expect(noms()).toEqual(['Rouge'])
    expect(m().creerCaisse('')).toBe(true)
    expect(noms()).toEqual(['Rouge', 'Caisse 2'])
    expect(m().renommerCaisse('ROUGE')).toBe(false)
    expect(m().nomCaisse).toBe('Caisse 2')
    // Le sien, sous une autre écriture, passe.
    expect(m().renommerCaisse('CAISSE 2')).toBe(true)
  })
  it('s’arrête à vingt caisses, sans rien perdre', () => {
    for (let i = 2; i <= CAISSES_MAX; i++) expect(m().creerCaisse('')).toBe(true)
    expect(m().creerCaisse('De trop')).toBe(false)
    expect(assainir(garde()).autresCaisses).toHaveLength(CAISSES_MAX - 1)
    expect(estAbime(localStorage.getItem(NOM)!)).toBe(false)
  })
})

describe('supprimer', () => {
  it('ne supprime jamais la dernière', () => {
    m().regler('arbre', 1)
    m().supprimerCaisse()
    expect(m()).toMatchObject({ inventaire: { arbre: 1 }, caisseSupprimee: null })
  })
  it('ouvre la voisine, et se rattrape tant qu’on n’a pas quitté l’écran', () => {
    m().regler('arbre', 1)
    m().creerCaisse('Rouge')
    m().ajouter({ tunnel: 2 })
    m().supprimerCaisse()
    expect(m()).toMatchObject({ nomCaisse: '', inventaire: { arbre: 1 }, autresCaisses: [] })
    m().remettreCaisse()
    expect(m()).toMatchObject({ nomCaisse: 'Rouge', inventaire: { tunnel: 2 }, avant: {} })
    m().supprimerCaisse()
    m().aller('idees')
    expect(m().caisseSupprimee).toBeNull()
  })
})

describe('un lien de caisse', () => {
  it('peut devenir une caisse de plus : celle qui est ouverte ne change pas', () => {
    m().regler('arbre', 1)
    useMagasin.setState({ caisseProposee: { inventaire: { tunnel: 3 }, materiel: { wagon: 2 } } })
    m().repondreCaisse('ajouter')
    expect(m()).toMatchObject({ nomCaisse: 'Caisse reçue', inventaire: { tunnel: 3 }, materiel: { locomotive: 0, wagon: 2 }, caisseProposee: null })
    m().ouvrirCaisse(1)
    expect(m().inventaire).toEqual({ arbre: 1 })
  })
  it('se relit en entier : ni pièce inconnue, ni zéro', () => {
    const lien = versLienCaisse({ inventaire: { arbre: 2, licorne: 4 }, materiel: MATERIEL_VIDE })
    expect(lien).toBe('#caisse=gare.0,arbre.2,gare.0')
    expect(depuisLienCaisse(lien)).toEqual({ inventaire: { arbre: 2 }, materiel: {} })
  })
})

describe('deux onglets', () => {
  it('une caisse créée ailleurs survit à un changement fait ici sans l’avoir vue', () => {
    m().regler('arbre', 1)
    ailleurs((e) => ({ ...e, idCaisse: 9, nomCaisse: 'Rouge', inventaire: { tunnel: 5 }, autresCaisses: [rangee(1, '', { arbre: 1 })] }), false)
    m().regler('arbre', 2)
    expect(toutes(m()).map((c) => [c.nom, c.inventaire])).toEqual([['', { arbre: 2 }], ['Rouge', { tunnel: 5 }]])
    expect(toutes(garde()).map((c) => c.inventaire)).toEqual([{ arbre: 2 }, { tunnel: 5 }])
  })
  it('la caisse ouverte ailleurs s’ouvre ici aussi', () => {
    m().creerCaisse('Rouge')
    ailleurs((e) => ({ ...e, idCaisse: 1, nomCaisse: '', inventaire: {}, autresCaisses: [rangee(e.idCaisse as number, 'Rouge', { arbre: 4 })] }))
    expect(m()).toMatchObject({ idCaisse: 1, nomCaisse: '' })
    expect(m().autresCaisses[0]).toMatchObject({ nom: 'Rouge', inventaire: { arbre: 4 } })
  })
  const etat = (ouverte: number, ...caisses: CaisseRangee[]) => {
    const o = caisses.find((c) => c.id === ouverte)!
    return { idCaisse: o.id, nomCaisse: o.nom, inventaire: o.inventaire, materiel: o.materiel, avant: null, materielAvant: null, plusAvant: [], autresCaisses: caisses.filter((c) => c !== o) }
  }
  const lues = (e: object) => toutes(e as Donnees & CaisseRangee).map((c) => [c.id, c.inventaire])
  it('supprimée d’un côté : elle part si l’autre n’y a pas touché, elle reste sinon', () => {
    const [a, b] = [rangee(1, 'A', { arbre: 1 }), rangee(2, 'B', { arbre: 2 })]
    const depart = etat(1, a, b)
    const sansB = etat(1, a)
    const bChangee = etat(1, a, rangee(2, 'B', { arbre: 9 }))
    expect(lues(reunirCaisses(depart, sansB, depart))).toEqual([[1, { arbre: 1 }]])
    expect(lues(reunirCaisses(depart, depart, sansB))).toEqual([[1, { arbre: 1 }]])
    expect(lues(reunirCaisses(depart, sansB, bChangee))).toEqual([[1, { arbre: 1 }], [2, { arbre: 9 }]])
    expect(lues(reunirCaisses(depart, bChangee, sansB))).toEqual([[1, { arbre: 1 }], [2, { arbre: 9 }]])
    // Chacun supprime l'autre : il en reste une.
    expect(lues(reunirCaisses(depart, sansB, etat(2, b)))).toHaveLength(1)
  })
  it('après la réunion, seul ce qui a changé ici compte encore comme changé ici', () => {
    const depart = etat(1, rangee(1, 'A'), rangee(2, 'B'))
    const ici = etat(1, rangee(1, 'A', { arbre: 1 }), rangee(2, 'B'))
    const la = etat(1, rangee(1, 'A'), rangee(2, 'B', { arbre: 2 }), rangee(3, 'C'))
    expect(lues(departApres(depart, reunirCaisses(depart, ici, la), la))).toEqual([[1, {}], [2, { arbre: 2 }], [3, {}]])
  })
})

describe('une ancienne version réécrit la sauvegarde', () => {
  const sansCaisses = (e: Record<string, unknown>) => {
    const vieux = { ...e }
    for (const cle of ['idCaisse', 'nomCaisse', 'autresCaisses']) delete vieux[cle]
    return vieux
  }
  beforeEach(() => {
    m().renommerCaisse('Bleue')
    m().regler('arbre', 1)
    m().creerCaisse('Rouge')
    m().regler('tunnel', 2)
  })
  const attendu = [['Bleue', { arbre: 1 }], ['Rouge', { tunnel: 3 }]]
  const lues = () => toutes(m()).map((c) => [c.nom, c.inventaire])

  it('dans un autre onglet : les autres caisses restent, et ce qu’elle a changé dans l’ouverte est pris', () => {
    ailleurs((e) => ({ ...sansCaisses(e), inventaire: { tunnel: 3 } }))
    expect(lues()).toEqual(attendu)
    m().reglerMateriel('wagon', 1)
    expect(garde().autresCaisses).toHaveLength(1)
  })
  it('puis l’application est rouverte à jour : elles sont toujours là', async () => {
    ailleurs((e) => ({ ...sansCaisses(e), inventaire: { tunnel: 3 } }), false)
    await useMagasin.persist.rehydrate()
    expect(lues()).toEqual(attendu)
  })
  it('le double part avec la dernière caisse nommée', () => {
    expect(localStorage.getItem(DOUBLE)).toContain('Bleue')
    m().supprimerCaisse()
    m().renommerCaisse('')
    expect(localStorage.getItem(DOUBLE)).toBeNull()
  })
})

describe('la sauvegarde manque ou ne se lit plus, le double est sain', () => {
  beforeEach(() => useRetrouvees.setState({ caisse: null, autres: 0 }))
  for (const [cas, texte] of [['absente', null], ['coupée', '{"state":'], ['vide', '{}']] as const) {
    it(`${cas} : les autres caisses reviennent, et le double n’est pas effacé à l’écriture suivante`, async () => {
      m().renommerCaisse('Bleue')
      m().regler('arbre', 1)
      m().creerCaisse('Rouge')
      m().regler('tunnel', 2)
      const double = localStorage.getItem(DOUBLE)
      if (texte === null) localStorage.removeItem(NOM)
      else localStorage.setItem(NOM, texte)
      await repartir()
      expect(toutes(m()).map((c) => [c.nom, c.inventaire])).toEqual([['Bleue', { arbre: 1 }], ['Rouge', {}]])
      expect(useRetrouvees.getState()).toEqual({ caisse: 'Rouge', autres: 1 })
      m().regler('arbre', 9)
      expect(localStorage.getItem(DOUBLE)).toBe(double)
      expect(toutes(garde()).map((c) => c.inventaire)).toEqual([{ arbre: 1 }, { arbre: 9 }])
    })
  }
  it('un appareil vidé exprès ne ressuscite aucune caisse', async () => {
    m().creerCaisse('Rouge')
    m().reprendreCopie(DONNEES_DEFAUT)
    expect(localStorage.getItem(DOUBLE)).toBeNull()
    await repartir()
    expect(noms()).toEqual([''])

    m().creerCaisse('Rouge')
    await stockage.removeItem(NOM)
    await repartir()
    expect([noms(), useRetrouvees.getState().caisse]).toEqual([[''], null])
  })
})

describe('mémoire pleine ou abîmée', () => {
  it('la sauvegarde s’écrit mais pas le double : cela se dit comme une mémoire pleine, jusqu’à ce qu’il passe', () => {
    m().creerCaisse('Rouge')
    const ecrire = Storage.prototype.setItem
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, cle: string, texte: string) {
      if (cle === DOUBLE) throw new DOMException('plein', 'QuotaExceededError')
      ecrire.call(this, cle, texte)
    })
    m().renommerCaisse('Verte')
    expect(garde().nomCaisse).toBe('Verte')
    expect(useRefus.getState().refuse).toBe(true)
    vi.restoreAllMocks()
    m().regler('arbre', 1)
    expect(useRefus.getState().refuse).toBe(false)
    expect(localStorage.getItem(DOUBLE)).toContain('Verte')
  })
  it('un numéro démesuré est refusé : la lecture finit, et aucun numéro n’est en double', () => {
    for (const grand of [Number.MAX_SAFE_INTEGER, 1e15 + 1]) {
      // À deux seulement : sans la borne, trois au plus grand entier tournaient sans fin.
      const lu = assainir({ idCaisse: grand, autresCaisses: [rangee(grand, 'B')] })
      const ids = [lu.idCaisse, ...lu.autresCaisses.map((c) => c.id)]
      expect(new Set(ids).size).toBe(2)
      expect(Math.max(...ids)).toBeLessThanOrEqual(1e15)
    }
  })
  it('au plus grand numéro permis, les caisses suivantes en trouvent un libre, qui se relit', () => {
    const lu = assainir({ idCaisse: 1e15, autresCaisses: [rangee(1e15, 'B'), rangee(1e15, 'C')] })
    let caisses = toutes({ ...lu, avant: null, materielAvant: null, plusAvant: [] })
    caisses = [...caisses, caisseNeuve(caisses, 'D', Date.now())]
    caisses = [...caisses, caisseNeuve(caisses, 'E', Date.now())]
    const ids = caisses.map((c) => c.id)
    expect(new Set(ids).size).toBe(5)
    expect(Math.max(...ids)).toBeLessThanOrEqual(1e15)
  })
  it('une caisse créée quand rien ne s’écrit : la sauvegarde d’avant reste entière, et tout est dans la copie', () => {
    m().regler('arbre', 1)
    const avant = localStorage.getItem(NOM)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('plein', 'QuotaExceededError')
    })
    m().creerCaisse('Rouge')
    m().regler('tunnel', 2)
    expect(useRefus.getState().refuse).toBe(true)
    expect(localStorage.getItem(NOM)).toBe(avant)
    const lue = lireCopie(ecrireCopie(m(), Date.now()), Date.now())
    expect(lue.ok && toutes({ ...lue.donnees, avant: null, materielAvant: null, plusAvant: [] }).map((c) => c.inventaire)).toEqual([{ arbre: 1 }, { tunnel: 2 }])
    vi.restoreAllMocks()
    m().regler('tunnel', 3)
    expect(toutes(garde()).map((c) => c.inventaire)).toEqual([{ arbre: 1 }, { tunnel: 3 }])
  })
  it('deux caisses sous le même numéro sont gardées toutes les deux', () => {
    const lu = assainir({ idCaisse: 1, inventaire: { arbre: 1 }, autresCaisses: [rangee(1, 'B', { tunnel: 1 }), rangee(2, 'C')] })
    expect(new Set([lu.idCaisse, ...lu.autresCaisses.map((c) => c.id)]).size).toBe(3)
    expect(lu.autresCaisses.map((c) => c.nom)).toEqual(['B', 'C'])
  })
  it('une caisse rangée illisible, même en partie, fait mettre la sauvegarde de côté', () => {
    const texte = (autresCaisses: unknown) => JSON.stringify({ version: 0, state: { inventaire: {}, autresCaisses } })
    expect(estAbime(texte([rangee(2, 'B', { arbre: 1 })]))).toBe(false)
    expect(estAbime(texte([7]))).toBe(true)
    expect(estAbime(texte('oups'))).toBe(true)
    expect(estAbime(texte([{ ...rangee(2, 'B'), inventaire: { arbre: 'x' } }]))).toBe(true)
  })
})

describe('la copie de secours', () => {
  const JOUR = new Date(2026, 11, 30, 10).getTime()
  const trois: Donnees = { ...DONNEES_DEFAUT, idCaisse: 5, nomCaisse: 'Rouge', inventaire: { 'droite-longue': 4 }, autresCaisses: [rangee(1, '', { 'droite-longue': 2, arbre: 1 }), rangee(8, 'Été', { tunnel: 1 })] }

  it('contient toutes les caisses et leurs noms', () => {
    const lue = lireCopie(ecrireCopie(trois, JOUR), JOUR)
    expect(lue.ok && lue.donnees).toMatchObject({ idCaisse: 5, nomCaisse: 'Rouge', inventaire: { 'droite-longue': 4 }, autresCaisses: trois.autresCaisses })
    expect(dire(contenu(trois))).toBe('3 caisses, 6 rails et 2 autres pièces')
  })
  it('à une seule caisse, reste lisible par une ancienne version ; à plusieurs, elle demande la mise à jour', () => {
    expect(JSON.parse(ecrireCopie(DONNEES_DEFAUT, JOUR)).format).toBe(1)
    expect(JSON.parse(ecrireCopie(trois, JOUR)).format).toBe(2)
  })
  it('d’avant les caisses nommées se restaure, et le remplacement se rattrape même après avoir regardé une autre caisse', () => {
    m().regler('arbre', 1)
    m().creerCaisse('Rouge')
    m().ajouter({ tunnel: 2 })
    m().ajouter({ tunnel: 2 })
    const avant = toutes(m())
    const vieille = lireCopie(JSON.stringify({ application: 'tchoutchou', format: 1, donnees: { inventaire: { 'droite-longue': 4 } } }), JOUR)
    if (!vieille.ok) throw new Error('illisible')
    m().reprendreCopie(vieille.donnees)
    expect(m()).toMatchObject({ inventaire: { 'droite-longue': 4 }, autresCaisses: [] })
    m().annulerCopie()
    expect(toutes(m())).toEqual(avant)

    m().reprendreCopie(trois)
    m().ouvrirCaisse(8)
    expect(copieAnnulable(m())).toBe(true)
    m().annulerCopie()
    expect(toutes(m())).toEqual(avant)
    m().reprendreCopie(trois)
    m().ouvrirCaisse(8)
    m().regler('arbre', 5)
    expect(copieAnnulable(m())).toBe(false)
  })
  it('porte le nom de la caisse dans celui du fichier', () => {
    expect(nomDeFichier(JOUR, { nom: 'Caisse n° 2 (été)', autres: 0 })).toBe('tchoutchou-caisse-n-2-ete-2026-12-30.json')
    expect(nomDeFichier(JOUR, { nom: 'Rouge', autres: 2 })).toBe('tchoutchou-rouge-et-2-autres-2026-12-30.json')
    expect(nomDeFichier(JOUR, { nom: '', autres: 1 })).toBe('tchoutchou-ma-caisse-et-1-autre-2026-12-30.json')
    expect(nomDeFichier(JOUR, { nom: '../../🚂', autres: 0 })).toBe('tchoutchou-2026-12-30.json')
  })
  it('compléter au-delà de vingt caisses compte celles qui n’entrent pas', () => {
    const ici: Donnees = { ...DONNEES_DEFAUT, nomCaisse: 'x', inventaire: { arbre: 1 }, autresCaisses: Array.from({ length: 18 }, (_, i) => rangee(i + 2, `n${i}`)) }
    const fait = completer(ici, { ...DONNEES_DEFAUT, nomCaisse: 'x', autresCaisses: [rangee(100, 'a'), rangee(101, 'b'), rangee(102, 'c')] })
    expect(fait.donnees.autresCaisses).toHaveLength(CAISSES_MAX - 1)
    expect(fait.caissesSansPlace).toBe(2)
    expect(completer(DONNEES_DEFAUT, trois).caissesSansPlace).toBe(0)
  })
  it('une sauvegarde abîmée rend aussi ses caisses, sans rien retirer', () => {
    const ici: Donnees = { ...DONNEES_DEFAUT, inventaire: { arbre: 3 }, autresCaisses: [rangee(8, 'Mienne', { tunnel: 4 })] }
    const { donnees } = completer(ici, trois)
    expect([donnees.nomCaisse, donnees.inventaire]).toEqual(['', { arbre: 3, 'droite-longue': 2 }])
    expect(donnees.autresCaisses.map((c) => [c.nom, c.inventaire])).toEqual([['Rouge', { 'droite-longue': 4 }], ['Mienne', { tunnel: 4 }]])
    // Un appareil vide les prend telles quelles, la même ouverte.
    expect(completer(DONNEES_DEFAUT, trois).donnees).toMatchObject({ idCaisse: 5, nomCaisse: 'Rouge', autresCaisses: trois.autresCaisses })
  })
})
