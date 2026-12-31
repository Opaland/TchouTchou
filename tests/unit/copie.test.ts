import { describe, expect, it } from 'vitest'
import type { Element } from '../../src/domaine/circuit'
import { COPIE_MAX, contenu, ecrireCopie, lireCopie, nomDeFichier } from '../../src/domaine/copie'
import { dire } from '../../src/vues/CopieDonnees'
import { COTES_BRIO } from '../../src/domaine/pieces'
import { DONNEES_DEFAUT, type Donnees } from '../../src/domaine/sauvegarde'

const G: Element = { piece: 'courbe-grande', sens: 1 }
const JOUR = Date.UTC(2026, 11, 27, 9, 30)
const pleine: Donnees = {
  ...DONNEES_DEFAUT,
  inventaire: { 'droite-longue': 4, 'courbe-grande': 16 },
  materiel: { locomotive: 2, wagon: 5, voiture: 1 },
  voulu: { tunnel: 2 },
  cotes: { ...DONNEES_DEFAUT.cotes, droiteLongue: 150 },
  favoris: [{ circuit: { id: 'f1', nom: 'Le rond', elements: Array<Element>(8).fill(G) }, ajoute: 5, monte: { fois: 2, dernier: 7 } }],
  piece: { largeur: 3000, profondeur: 2500, meubles: [] },
  brouillon: { elements: [G, G], nom: 'En cours' },
  graine: 12,
  dejaVus: ['abc'],
  montage: { circuit: 'GGGGGGGG', etape: 3, absentes: [] },
}

describe('la copie des données dans un fichier', () => {
  it('garde des rails Brio mesurés : leurs cotes ne passent pas pour celles d’un appareil jamais mesuré', () => {
    const lue = lireCopie(ecrireCopie({ ...pleine, cotes: COTES_BRIO }, JOUR), JOUR)
    expect(lue.ok && lue.donnees.cotes).toEqual(COTES_BRIO)
  })

  it('se relit telle qu’elle a été écrite : caisse, mesures, circuits gardés avec leurs dates, pièce, circuit en cours', () => {
    const lue = lireCopie(ecrireCopie(pleine, JOUR), JOUR)
    expect(lue.ok).toBe(true)
    if (!lue.ok) return
    expect(lue.donnees.inventaire).toEqual(pleine.inventaire)
    expect(lue.donnees.materiel).toEqual({ locomotive: 2, wagon: 5, voiture: 1 })
    expect(contenu(lue.donnees).vehicules).toBe(8)
    expect(lue.donnees.cotes).toEqual(pleine.cotes)
    expect(lue.donnees.favoris).toEqual(pleine.favoris)
    expect(lue.donnees.piece).toEqual(pleine.piece)
    expect(lue.donnees.brouillon).toEqual(pleine.brouillon)
    expect(lue.date).toBe(JOUR)
  })
  it('emporte les circuits écartés et les étoiles de la collection', () => {
    const ecarte = { id: 'e1', nom: 'Le stade', elements: [...Array<Element>(4).fill(G), { piece: 'droite-longue' }, ...Array<Element>(4).fill(G), { piece: 'droite-longue' }] }
    const inconnu = { id: 'e2', nom: 'Autre', elements: Array<Element>(4).fill({ piece: 'fusée' }) }
    const lue = lireCopie(ecrireCopie({ ...pleine, ecartes: [ecarte, inconnu], montesRetires: ['GGGGGGGG'] }, JOUR), JOUR)
    expect(lue.ok && lue.donnees.ecartes).toEqual([ecarte])
    expect(lue.ok && lue.donnees.montesRetires).toEqual(['GGGGGGGG'])
  })
  it('emporte les étoiles des défis ; pendant un défi, c’est le circuit personnel qui part, pas l’essai', () => {
    const essai = { elements: [G, G, G], nom: '', defi: 'virages' }
    const lue = lireCopie(ecrireCopie({ ...pleine, defisReussis: ['virages'], brouillon: essai, horsDefi: { brouillon: pleine.brouillon, brouillonAvant: null }, essais: [essai] }, JOUR), JOUR)
    expect(lue.ok && lue.donnees).toMatchObject({ defisReussis: ['virages'], brouillon: pleine.brouillon, horsDefi: null, essais: [] })
    expect(lue.ok && contenu(lue.donnees).defis).toBe(1)
    // Un fichier retouché ne rouvre pas un défi sans son circuit personnel.
    const retouche = lireCopie(JSON.stringify({ application: 'tchoutchou', format: 1, donnees: { brouillon: essai } }), JOUR)
    expect(retouche.ok && retouche.donnees.brouillon).toBeNull()
  })
  it('n’emporte pas ce qui tient à l’appareil : les idées déjà montrées, le montage en cours, l’atelier ouvert', () => {
    const texte = ecrireCopie({ ...pleine, atelier: true }, JOUR)
    expect(texte).not.toContain('dejaVus')
    expect(texte).not.toContain('voulu')
    expect(texte).not.toContain('"montage"')
    const lue = lireCopie(texte, JOUR)
    expect(lue.ok && lue.donnees.atelier).toBe(false)
    expect(lue.ok && lue.donnees.montage).toBeNull()
  })
  it('refuse un fichier vide, trop gros, illisible, ou qui ne vient pas de l’application, en disant pourquoi', () => {
    expect(lireCopie('   ', JOUR)).toEqual({ ok: false, raison: 'vide' })
    expect(lireCopie('x'.repeat(COPIE_MAX + 1), JOUR)).toEqual({ ok: false, raison: 'trop-gros' })
    expect(lireCopie('{"application":', JOUR)).toEqual({ ok: false, raison: 'illisible' })
    expect(lireCopie('[1,2,3]', JOUR)).toEqual({ ok: false, raison: 'etranger' })
    expect(lireCopie(JSON.stringify({ application: 'autre', format: 1, donnees: {} }), JOUR)).toEqual({ ok: false, raison: 'etranger' })
    expect(lireCopie(JSON.stringify({ application: 'tchoutchou', format: 99, donnees: {} }), JOUR)).toEqual({ ok: false, raison: 'trop-recent' })
  })
  it('remet d’aplomb une copie abîmée ou retouchée à la main, sans rien exécuter ni garder d’inconnu', () => {
    // Écrit à la main : « __proto__ » doit arriver tel quel dans le texte, ce que JSON.stringify ne ferait pas.
    const texte =
      '{"application":"tchoutchou","format":1,"date":"hier","donnees":{"__proto__":{"pollue":true},"cle":"sk-ant-secret",' +
      '"inventaire":{"droite-longue":-4,"droite-courte":0.4,"courbe-grande":1e9,"inconnue":3,"__proto__":{"pollue":true}},"cotes":{"rayon":1},"favoris":"oups","piece":{"largeur":1e9}}}'
    expect(texte).toContain('__proto__')
    const lue = lireCopie(texte, JOUR)
    expect(lue.ok).toBe(true)
    if (!lue.ok) return
    expect(lue.donnees.cotes).toEqual(DONNEES_DEFAUT.cotes)
    expect(lue.donnees.favoris).toEqual([])
    expect(lue.donnees.piece).toBeNull()
    expect(lue.donnees.inventaire['droite-longue'] ?? 0).toBe(0)
    expect(lue.donnees.inventaire['courbe-grande'] ?? 0).toBeLessThanOrEqual(999)
    expect(lue.donnees.inventaire).not.toHaveProperty('inconnue')
    // Moins d'une pièce, ce n'est pas une pièce : pas de ligne à zéro dans la caisse.
    expect(Object.keys(lue.donnees.inventaire)).toEqual(['courbe-grande'])
    expect(JSON.stringify(lue.donnees)).not.toContain('sk-ant')
    expect(lue.date).toBeNull()
    expect(({} as { pollue?: boolean }).pollue).toBeUndefined()
  })
  it('refuse aussi « null », une copie sans numéro de format, ou sans données', () => {
    const copie = (plus: Record<string, unknown>) => JSON.stringify({ application: 'tchoutchou', format: 1, donnees: {}, ...plus })
    expect(lireCopie('null', JOUR)).toEqual({ ok: false, raison: 'etranger' })
    expect(lireCopie(copie({ format: '1' }), JOUR)).toEqual({ ok: false, raison: 'etranger' })
    expect(lireCopie(copie({ format: undefined }), JOUR)).toEqual({ ok: false, raison: 'etranger' })
    expect(lireCopie(copie({ format: -3 }), JOUR)).toEqual({ ok: false, raison: 'etranger' })
    expect(lireCopie(copie({ format: 0.5 }), JOUR)).toEqual({ ok: false, raison: 'etranger' })
    expect(lireCopie(copie({ donnees: null }), JOUR)).toEqual({ ok: false, raison: 'etranger' })
    expect(lireCopie(copie({ donnees: 'x' }), JOUR)).toEqual({ ok: false, raison: 'etranger' })
  })
  it('une copie retouchée à la main ne rouvre pas l’atelier, ne relance pas un montage et ne touche pas aux idées déjà vues', () => {
    const texte = JSON.stringify({ application: 'tchoutchou', format: 1, donnees: { atelier: true, montage: { circuit: 'GGGGGGGG', etape: 3, absentes: [] }, dejaVus: ['x'], graine: 99 } })
    const lue = lireCopie(texte, JOUR)
    expect(lue.ok).toBe(true)
    if (!lue.ok) return
    expect(lue.donnees.atelier).toBe(false)
    expect(lue.donnees.montage).toBeNull()
    expect(lue.donnees.dejaVus).toEqual([])
    expect(lue.donnees.graine).toBe(DONNEES_DEFAUT.graine)
    expect(ecrireCopie({ ...pleine, atelier: true }, JOUR)).not.toContain('atelier')
  })
  it('ne croit pas une date à venir : au-delà d’un jour d’avance, la copie est sans date', () => {
    const datee = (date: number) => lireCopie(JSON.stringify({ application: 'tchoutchou', format: 1, date: new Date(date).toISOString(), donnees: {} }), JOUR)
    expect(datee(JOUR + 2 * 86_400_000)).toMatchObject({ ok: true, date: null })
    expect(datee(JOUR + 3_600_000)).toMatchObject({ ok: true, date: JOUR + 3_600_000 })
  })
  it('lit jusqu’à deux millions de caractères, pas un de plus', () => {
    expect(COPIE_MAX).toBe(2_000_000)
    expect(lireCopie('x'.repeat(COPIE_MAX), JOUR)).toEqual({ ok: false, raison: 'illisible' })
  })
  it('dit ce qu’elle contient, pour qu’on sache ce qu’on remplace', () => {
    expect(contenu(pleine)).toEqual({ rails: 20, autres: 0, vehicules: 8, circuits: 1, defis: 0, etoiles: 0, ecartes: 0, decors: 0, piece: true, enCours: true })
    expect(contenu(DONNEES_DEFAUT)).toEqual({ rails: 0, autres: 0, vehicules: 0, circuits: 0, defis: 0, etoiles: 0, ecartes: 0, decors: 0, piece: false, enCours: false })
    // Des circuits écartés ou des étoiles, seuls : ce n'est pas « rien », les remplacer les perd.
    const reste = { ...DONNEES_DEFAUT, ecartes: pleine.favoris.map((f) => f.circuit), montesRetires: ['GGGGGGGG', 'LGGGGLGGGG'] }
    expect(dire(contenu(reste))).toBe('2 étoiles de circuits retirés et 1 circuit écarté')
    // Des décors posés, seuls : une copie d'avant « Décorer » les efface, il faut le voir avant de dire oui.
    const decore = { ...DONNEES_DEFAUT, decors: { GGGGGGGG: [{ genre: 'arbre' as const, variante: 0, x: 0, y: 0 }, { genre: 'gare' as const, variante: 0, x: 9, y: 9 }], LGGGGLGGGG: [{ genre: 'arbre' as const, variante: 0, x: 5, y: 5 }] } }
    expect(dire(contenu(decore))).toBe('3 décors de circuits non gardés')
    // Une caisse de piliers sans un seul rail n'est pas « rien ».
    expect(contenu({ ...DONNEES_DEFAUT, inventaire: { pilier: 3 } })).toMatchObject({ rails: 0, autres: 3 })
  })
  it('porte la date du jour dans son nom de fichier', () => {
    expect(nomDeFichier(new Date(2026, 11, 7).getTime())).toBe('tchoutchou-2026-12-07.json')
  })
  it('un circuit gardé fait de pièces inconnues n’entre pas, et l’atelier ne garde aucune pièce inconnue', () => {
    const bon = { circuit: { id: 'f1', nom: 'Le rond', elements: Array(8).fill({ piece: 'courbe-grande', sens: 1 }) }, ajoute: 1 }
    const faux = { circuit: { id: 'f2', nom: 'Le faux', elements: Array(4).fill({ piece: 'zzz' }) }, ajoute: 2 }
    const piege = { circuit: { id: 'f3', nom: 'Le piège', elements: [{ piece: '__proto__' }] }, ajoute: 3 }
    const texte = JSON.stringify({ application: 'tchoutchou', format: 1, donnees: { favoris: [bon, faux, piege], brouillon: { elements: [{ piece: 'zzz' }], nom: 'Faux' } } })
    const lue = lireCopie(texte, JOUR)
    expect(lue.ok).toBe(true)
    if (!lue.ok) return
    expect(lue.donnees.favoris.map((f) => f.circuit.id)).toEqual(['f1'])
    expect(lue.donnees.brouillon?.elements ?? []).toEqual([])
    expect(contenu(lue.donnees)).toMatchObject({ circuits: 1, enCours: false })
  })
  it('une copie d’avant « Mes trains », sans véhicule, se relit : zéro véhicule', () => {
    const lue = lireCopie(JSON.stringify({ application: 'tchoutchou', format: 1, donnees: { inventaire: { 'droite-longue': 4 } } }), JOUR)
    expect(lue.ok && lue.donnees.materiel).toEqual({ locomotive: 0, wagon: 0, voiture: 0 })
  })
})
