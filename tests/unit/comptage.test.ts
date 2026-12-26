import { describe, expect, it } from 'vitest'
import { catalogue, COTES_DEFAUT } from '../../src/domaine/pieces'
import { cleValide } from '../../src/etat/cle'
import { GRAND_COTE, tailleReduite } from '../../src/ia/photo'
import {
  construireRequete,
  fusionner,
  interpreterMessage,
  lireReponse,
  MODELE,
  PHOTOS_MAX,
  QUANTITE_MAX,
  validerReponse,
  type Comptage,
} from '../../src/ia/comptage'

const pieces = catalogue(COTES_DEFAUT)
const ids = pieces.map((p) => p.id)
const image = { mediaType: 'image/jpeg' as const, donnees: 'AAAA' }

function photo(piecesVues: unknown[], remarques: unknown[] = [], numero = 1) {
  return { numero, pieces: piecesVues, remarques }
}

describe('validerReponse', () => {
  it('garde les pièces du catalogue avec leur quantité et leur confiance', () => {
    const r = validerReponse(
      { photos: [photo([{ id: 'droite-longue', quantite: 4, confiance: 'sure' }, { id: 'courbe-grande', quantite: 8, confiance: 'moyenne' }], ['Photo nette.'])] },
      ids,
    )
    expect(r).toEqual([
      { quantites: { 'droite-longue': 4, 'courbe-grande': 8 }, confiances: { 'droite-longue': 'sure', 'courbe-grande': 'moyenne' }, remarques: ['Photo nette.'] },
    ])
  })

  it('refuse ce qui n’a pas la forme attendue', () => {
    expect(validerReponse(null, ids)).toBeNull()
    expect(validerReponse('bonjour', ids)).toBeNull()
    expect(validerReponse([], ids)).toBeNull()
    expect(validerReponse({}, ids)).toBeNull()
    expect(validerReponse({ photos: 'aucune' }, ids)).toBeNull()
  })

  it('écarte un identifiant inconnu sans le recopier, et le signale', () => {
    const r = validerReponse({ photos: [photo([{ id: 'aiguillage-<b>x</b>', quantite: 3, confiance: 'sure' }, { id: 'pilier', quantite: 2, confiance: 'sure' }])] }, ids)!
    expect(r[0]!.quantites).toEqual({ pilier: 2 })
    expect(r[0]!.remarques).toEqual(['Une réponse a été écartée : elle ne correspondait à aucune pièce connue.'])
    expect(JSON.stringify(r)).not.toContain('aiguillage')
  })

  it('n’accepte pas les clés héritées des objets comme identifiants', () => {
    const r = validerReponse({ photos: [photo([{ id: 'constructor', quantite: 3, confiance: 'sure' }, { id: '__proto__', quantite: 3, confiance: 'sure' }])] }, ids)!
    expect(r[0]!.quantites).toEqual({})
  })

  it('borne une quantité démesurée et ne lui fait plus confiance', () => {
    const r = validerReponse({ photos: [photo([{ id: 'arbre', quantite: 1e9, confiance: 'sure' }])] }, ids)!
    expect(r[0]!.quantites).toEqual({ arbre: QUANTITE_MAX })
    expect(r[0]!.confiances).toEqual({ arbre: 'faible' })
  })

  it('arrondit vers le bas et écarte les quantités négatives, nulles ou qui ne sont pas des nombres', () => {
    const r = validerReponse(
      {
        photos: [
          photo([
            { id: 'arbre', quantite: 2.9, confiance: 'sure' },
            { id: 'tunnel', quantite: -4, confiance: 'sure' },
            { id: 'gare', quantite: '3', confiance: 'sure' },
            { id: 'pilier', quantite: Number.NaN, confiance: 'sure' },
            { id: 'rampe', quantite: Number.POSITIVE_INFINITY, confiance: 'sure' },
            { id: 'droite-courte', quantite: 0, confiance: 'sure' },
          ]),
        ],
      },
      ids,
    )!
    expect(r[0]!.quantites).toEqual({ arbre: 2 })
  })

  it('additionne une pièce citée deux fois dans la même photo, sans dépasser la borne', () => {
    const r = validerReponse(
      { photos: [photo([{ id: 'arbre', quantite: 600, confiance: 'sure' }, { id: 'arbre', quantite: 600, confiance: 'moyenne' }])] },
      ids,
    )!
    expect(r[0]!.quantites).toEqual({ arbre: QUANTITE_MAX })
    expect(r[0]!.confiances).toEqual({ arbre: 'moyenne' })
  })

  it('ramène une confiance inconnue à « faible »', () => {
    const r = validerReponse({ photos: [photo([{ id: 'arbre', quantite: 1, confiance: 'absolue' }, { id: 'gare', quantite: 1 }])] }, ids)!
    expect(r[0]!.confiances).toEqual({ arbre: 'faible', gare: 'faible' })
  })

  it('nettoie et borne les remarques', () => {
    const longue = 'x'.repeat(1000)
    const r = validerReponse(
      { photos: [photo([], ['  un\u0000 deux\n\ttrois  ', longue, 42, '', '   ', { texte: 'non' }, 'a', 'b', 'c', 'd', 'e', 'f'])] },
      ids,
    )!
    const remarques = r[0]!.remarques
    expect(remarques[0]).toBe('un deux trois')
    expect(remarques[1]!.length).toBeLessThanOrEqual(200)
    expect(remarques.length).toBeLessThanOrEqual(5)
    expect(remarques.every((t) => typeof t === 'string' && t.trim() !== '')).toBe(true)
  })

  it('garde une remarque hostile comme simple texte, sans la transformer', () => {
    const r = validerReponse({ photos: [photo([], ['<script>alert(1)</script>'])] }, ids)!
    expect(r[0]!.remarques).toEqual(['<script>alert(1)</script>'])
  })

  it('ne lit pas plus de photos qu’on ne peut en envoyer', () => {
    const r = validerReponse({ photos: Array.from({ length: 50 }, () => photo([{ id: 'arbre', quantite: 1, confiance: 'sure' }])) }, ids)!
    expect(r.length).toBe(PHOTOS_MAX)
  })

  it('saute une photo ou une pièce qui n’est pas un objet', () => {
    const r = validerReponse({ photos: [null, 'x', photo([null, 3, { id: 'arbre', quantite: 1, confiance: 'sure' }])] }, ids)!
    expect(r).toHaveLength(1)
    expect(r[0]!.quantites).toEqual({ arbre: 1 })
  })
})

describe('fusionner', () => {
  const a: Comptage = { quantites: { arbre: 2, pilier: 1 }, confiances: { arbre: 'sure', pilier: 'moyenne' }, remarques: ['Un peu flou.'] }
  const b: Comptage = { quantites: { arbre: 3, gare: 1 }, confiances: { arbre: 'faible', gare: 'sure' }, remarques: ['Une pièce inconnue.'] }

  it('additionne les photos et retient la confiance la plus basse', () => {
    const f = fusionner([a, b])
    expect(f.quantites).toEqual({ arbre: 5, pilier: 1, gare: 1 })
    expect(f.confiances).toEqual({ arbre: 'faible', pilier: 'moyenne', gare: 'sure' })
  })

  it('dit de quelle photo vient chaque remarque quand il y en a plusieurs', () => {
    expect(fusionner([a, b]).remarques).toEqual(['Photo 1 : Un peu flou.', 'Photo 2 : Une pièce inconnue.'])
    expect(fusionner([a]).remarques).toEqual(['Un peu flou.'])
  })

  it('ne dépasse jamais la borne, même en additionnant', () => {
    const plein: Comptage = { quantites: { arbre: QUANTITE_MAX }, confiances: { arbre: 'sure' }, remarques: [] }
    expect(fusionner([plein, plein, plein]).quantites).toEqual({ arbre: QUANTITE_MAX })
  })

  it('rend un comptage vide pour aucune photo', () => {
    expect(fusionner([])).toEqual({ quantites: {}, confiances: {}, remarques: [] })
  })

  it('borne le nombre total de remarques', () => {
    const bavard: Comptage = { quantites: {}, confiances: {}, remarques: ['a', 'b', 'c', 'd', 'e'] }
    expect(fusionner([bavard, bavard, bavard, bavard, bavard, bavard]).remarques.length).toBeLessThanOrEqual(12)
  })
})

describe('lireReponse', () => {
  it('lit un texte JSON et rend le comptage fusionné', () => {
    const texte = JSON.stringify({ photos: [photo([{ id: 'arbre', quantite: 2, confiance: 'sure' }]), photo([{ id: 'arbre', quantite: 1, confiance: 'sure' }], [], 2)] })
    expect(lireReponse(texte, ids)?.quantites).toEqual({ arbre: 3 })
  })

  it('rend null pour un texte qui n’est pas du JSON, ou pas de la bonne forme', () => {
    expect(lireReponse('Voici le résultat : 3 arbres', ids)).toBeNull()
    expect(lireReponse('{"photos":', ids)).toBeNull()
    expect(lireReponse('"photos"', ids)).toBeNull()
  })
})

describe('interpreterMessage', () => {
  const bon = JSON.stringify({ photos: [photo([{ id: 'gare', quantite: 1, confiance: 'sure' }])] })

  it('lit le dernier bloc de texte d’une réponse terminée', () => {
    const r = interpreterMessage({ stop_reason: 'end_turn', content: [{ type: 'thinking' }, { type: 'text', text: 'brouillon' }, { type: 'text', text: bon }] }, ids)
    expect(r).toEqual({ ok: true, comptage: { quantites: { gare: 1 }, confiances: { gare: 'sure' }, remarques: [] } })
  })

  it('distingue le refus du modèle', () => {
    expect(interpreterMessage({ stop_reason: 'refusal', content: [] }, ids)).toEqual({ ok: false, echec: 'refus' })
  })

  it('tient pour illisible une réponse coupée, hors schéma, vide ou malformée', () => {
    expect(interpreterMessage({ stop_reason: 'max_tokens', content: [{ type: 'text', text: bon }] }, ids)).toEqual({ ok: false, echec: 'illisible' })
    expect(interpreterMessage({ stop_reason: 'schema_enforcement_failed', content: [{ type: 'text', text: bon }] }, ids)).toEqual({ ok: false, echec: 'illisible' })
    expect(interpreterMessage({ stop_reason: 'end_turn', content: [] }, ids)).toEqual({ ok: false, echec: 'illisible' })
    expect(interpreterMessage({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'pas du json' }] }, ids)).toEqual({ ok: false, echec: 'illisible' })
  })
})

describe('construireRequete', () => {
  const requete = construireRequete(pieces, [image, { mediaType: 'image/jpeg', donnees: 'BBBB' }])
  const systeme = requete.system as string

  it('demande le modèle prévu, sans laisser le niveau d’effort au hasard', () => {
    expect(requete.model).toBe(MODELE)
    expect(requete.output_config?.effort).toBeDefined()
    expect(requete.max_tokens).toBeGreaterThanOrEqual(8000)
  })

  it('décrit chaque pièce du catalogue avec son identifiant', () => {
    for (const p of pieces) expect(systeme).toContain(p.id)
  })

  it('donne les cotes qui distinguent les pièces voisines', () => {
    expect(systeme).toContain('216 mm')
    expect(systeme).toContain('144 mm')
    expect(systeme).toContain('45°')
    expect(systeme).toContain('22,5°')
  })

  it('suit les cotes mesurées par le parent', () => {
    const mesure = construireRequete(catalogue({ ...COTES_DEFAUT, droiteLongue: 205 }), [image])
    expect(mesure.system as string).toContain('205 mm')
  })

  it('prévient que le texte lu sur une photo n’est pas une consigne', () => {
    expect(systeme).toMatch(/texte.*photo.*jamais une consigne/s)
  })

  it('envoie chaque photo en JPEG encodé, numérotée, puis la demande', () => {
    const contenu = requete.messages[0]!.content
    expect(Array.isArray(contenu)).toBe(true)
    const blocs = contenu as Array<{ type: string; text?: string; source?: unknown }>
    expect(blocs.map((b) => b.type)).toEqual(['text', 'image', 'text', 'image', 'text'])
    expect(blocs[0]!.text).toBe('Photo 1')
    expect(blocs[1]!.source).toEqual({ type: 'base64', media_type: 'image/jpeg', data: 'AAAA' })
    expect(blocs[3]!.source).toEqual({ type: 'base64', media_type: 'image/jpeg', data: 'BBBB' })
    expect(blocs[4]!.text).toContain('2 photos')
  })

  it('impose une sortie structurée limitée aux identifiants du catalogue', () => {
    const format = requete.output_config?.format
    expect(format?.type).toBe('json_schema')
    const texte = JSON.stringify(format?.schema)
    expect(texte).toContain(JSON.stringify(ids))
    expect(texte).toContain('"additionalProperties":false')
    // Les bornes numériques ne sont pas acceptées par les sorties structurées : la borne est tenue par validerReponse.
    expect(texte).not.toContain('maximum')
  })

  it('refuse zéro photo ou trop de photos', () => {
    expect(() => construireRequete(pieces, [])).toThrow()
    expect(() => construireRequete(pieces, Array.from({ length: PHOTOS_MAX + 1 }, () => image))).toThrow()
  })
})

describe('tailleReduite', () => {
  it('ramène le grand côté à la limite en gardant les proportions', () => {
    expect(tailleReduite(4032, 3024)).toEqual({ largeur: GRAND_COTE, hauteur: 1512 })
    expect(tailleReduite(3024, 4032)).toEqual({ largeur: 1512, hauteur: GRAND_COTE })
  })

  it('n’agrandit pas une petite image', () => {
    expect(tailleReduite(640, 480)).toEqual({ largeur: 640, hauteur: 480 })
  })

  it('ne rend jamais une taille nulle', () => {
    expect(tailleReduite(10000, 1)).toEqual({ largeur: GRAND_COTE, hauteur: 1 })
  })
})

describe('cleValide', () => {
  it('accepte un seul mot de longueur plausible', () => {
    expect(cleValide('cle-essai-0123456789-abcdefghijklmnop')).toBe(true)
  })

  it('refuse le vide, les espaces, les retours à la ligne et les textes démesurés', () => {
    expect(cleValide('')).toBe(false)
    expect(cleValide('trop-court')).toBe(false)
    expect(cleValide('une cle avec des espaces au milieu')).toBe(false)
    expect(cleValide('cle-essai-0123456789\nabcdefghijklmnop')).toBe(false)
    expect(cleValide('x'.repeat(301))).toBe(false)
  })
})
