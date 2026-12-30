import { describe, expect, it } from 'vitest'
import { catalogue, COTES_DEFAUT } from '../../src/domaine/pieces'
import { cleValide } from '../../src/etat/cle'
import { genreDuRefus } from '../../src/ia/analyse'
import { GRAND_COTE, tailleReduite } from '../../src/ia/photo'
import {
  construireRequete,
  fusionner,
  interpreterMessage,
  lireReponse,
  MODELE,
  assainirComptage,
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

/** Les résultats rangés par photo, pour une seule photo envoyée. */
function parPhoto(brut: unknown): Comptage[] | null {
  const lecture = validerReponse(brut, ids, 1)
  return lecture ? lecture.parPhoto.filter((c): c is Comptage => c !== null) : null
}

describe('validerReponse', () => {
  it('garde les pièces du catalogue avec leur quantité et leur confiance', () => {
    const r = parPhoto(
      { photos: [photo([{ id: 'droite-longue', quantite: 4, confiance: 'sure' }, { id: 'courbe-grande', quantite: 8, confiance: 'moyenne' }], ['Photo nette.'])] },
    )
    expect(r).toEqual([
      { quantites: { 'droite-longue': 4, 'courbe-grande': 8 }, confiances: { 'droite-longue': 'sure', 'courbe-grande': 'moyenne' }, remarques: ['Photo nette.'] },
    ])
  })

  it('refuse ce qui n’a pas la forme attendue', () => {
    expect(parPhoto(null)).toBeNull()
    expect(parPhoto('bonjour')).toBeNull()
    expect(parPhoto([])).toBeNull()
    expect(parPhoto({})).toBeNull()
    expect(parPhoto({ photos: 'aucune' })).toBeNull()
  })

  it('écarte un identifiant inconnu sans le recopier, et le signale', () => {
    const r = parPhoto({ photos: [photo([{ id: 'aiguillage-<b>x</b>', quantite: 3, confiance: 'sure' }, { id: 'pilier', quantite: 2, confiance: 'sure' }])] })!
    expect(r[0]!.quantites).toEqual({ pilier: 2 })
    expect(r[0]!.remarques).toEqual(['Une pièce inconnue n’a pas été comptée.'])
    expect(JSON.stringify(r)).not.toContain('aiguillage')
  })

  it('n’accepte pas les clés héritées des objets comme identifiants', () => {
    const r = parPhoto({ photos: [photo([{ id: 'constructor', quantite: 3, confiance: 'sure' }, { id: '__proto__', quantite: 3, confiance: 'sure' }])] })!
    expect(r[0]!.quantites).toEqual({})
  })

  it('borne une quantité démesurée et ne lui fait plus confiance', () => {
    const r = parPhoto({ photos: [photo([{ id: 'arbre', quantite: 1e9, confiance: 'sure' }])] })!
    expect(r[0]!.quantites).toEqual({ arbre: QUANTITE_MAX })
    expect(r[0]!.confiances).toEqual({ arbre: 'faible' })
  })

  it('arrondit vers le bas et écarte les quantités négatives, nulles ou qui ne sont pas des nombres', () => {
    const r = parPhoto(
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
    )!
    expect(r[0]!.quantites).toEqual({ arbre: 2 })
  })

  it('additionne une pièce citée deux fois dans la même photo, sans dépasser la borne', () => {
    const r = parPhoto(
      { photos: [photo([{ id: 'arbre', quantite: 2, confiance: 'moyenne' }, { id: 'arbre', quantite: 3, confiance: 'sure' }, { id: 'gare', quantite: 1, confiance: 'faible' }, { id: 'gare', quantite: 1, confiance: 'moyenne' }])] },
    )!
    expect(r[0]!.quantites).toEqual({ arbre: 5, gare: 2 })
    // La plus basse l'emporte, même quand elle est annoncée la première.
    expect(r[0]!.confiances).toEqual({ arbre: 'moyenne', gare: 'faible' })
  })

  it('ne fait plus confiance à un total qui touche la borne à force d’additions', () => {
    const r = parPhoto(
      { photos: [photo([{ id: 'arbre', quantite: 600, confiance: 'sure' }, { id: 'arbre', quantite: 600, confiance: 'sure' }, { id: 'gare', quantite: 998, confiance: 'sure' }])] },
    )!
    expect(r[0]!.quantites).toEqual({ arbre: QUANTITE_MAX, gare: 998 })
    expect(r[0]!.confiances).toEqual({ arbre: 'faible', gare: 'sure' })
  })

  it('ramène une confiance inconnue à « faible »', () => {
    const r = parPhoto({ photos: [photo([{ id: 'arbre', quantite: 1, confiance: 'absolue' }, { id: 'gare', quantite: 1 }])] })!
    expect(r[0]!.confiances).toEqual({ arbre: 'faible', gare: 'faible' })
  })

  it('nettoie et borne les remarques', () => {
    const longue = 'x'.repeat(1000)
    const r = parPhoto(
      { photos: [photo([], ['  un\u0000 deux\n\ttrois  ', longue, 42, '', '   ', { texte: 'non' }, 'a', 'b', 'c', 'd', 'e', 'f'])] },
    )!
    // La liste exacte : ni remarque inventée à partir d'un nombre ou d'un objet, ni une de trop.
    expect(r[0]!.remarques).toEqual(['un deux trois', 'x'.repeat(200), 'a', 'b', 'c'])
  })

  it('retire les caractères de commande, invisibles et de sens d’écriture', () => {
    const r = parPhoto({ photos: [photo([], ['a\u001bb\u009bc\u2028d', 'abc\u202Egpj.exe \u2066x\u2069 \u200B\u200F\uFEFFfin'])] })!
    expect(r[0]!.remarques).toEqual(['a b c d', 'abc gpj.exe x fin'])
  })

  it('retire aussi les invisibles que l’on oublie, sans couper les mots, et borne les accents empilés', () => {
    const r = parPhoto({ photos: [photo([], ['a\u061cb\u180ec\u{e0041}\u{e0042}d', 'loco\u00admo\u2060ti\u2061ve', `e${'\u0301'.repeat(199)} fin`])] })!
    expect(r[0]!.remarques).toEqual(['a b c d', 'locomotive', `e${'\u0301'.repeat(3)} fin`])
    // Les accents ordinaires, même décomposés, et les émojis restent.
    expect(parPhoto({ photos: [photo([], ['e\u0301te\u0301 ❤️'])] })![0]!.remarques).toEqual(['e\u0301te\u0301 ❤️'])
  })

  it('ne coupe pas une remarque au milieu d’un caractère', () => {
    const r = parPhoto({ photos: [photo([], ['x'.repeat(199) + '🚂🚂'])] })!
    expect(r[0]!.remarques).toEqual(['x'.repeat(199) + '🚂'])
  })

  it('laisse une place à la mention des réponses écartées', () => {
    const r = parPhoto({ photos: [photo([{ id: 'inconnue', quantite: 1, confiance: 'sure' }], ['a', 'b', 'c', 'd', 'e', 'f'])] })!
    expect(r[0]!.remarques).toEqual(['a', 'b', 'c', 'd', 'Une pièce inconnue n’a pas été comptée.'])
  })

  it('garde une remarque hostile comme simple texte, sans la transformer', () => {
    const r = parPhoto({ photos: [photo([], ['<script>alert(1)</script>'])] })!
    expect(r[0]!.remarques).toEqual(['<script>alert(1)</script>'])
  })

  it('range chaque résultat sous la photo que son numéro désigne, quel que soit l’ordre rendu', () => {
    const r = validerReponse({ photos: [photo([{ id: 'gare', quantite: 1, confiance: 'sure' }], ['b'], 2), photo([{ id: 'arbre', quantite: 2, confiance: 'sure' }], ['a'], 1)] }, ids, 3)!
    expect(r.douteux).toBe(false)
    expect(r.parPhoto.map((c) => c?.quantites ?? null)).toEqual([{ arbre: 2 }, { gare: 1 }, null])
    expect(fusionner(r).remarques).toEqual(['La photo 3 n’a reçu aucun résultat : vérifiez que ses pièces sont comptées.', 'Photo 1 : a', 'Photo 2 : b'])
  })

  it('ne tient plus rien pour sûr quand le modèle rend plus de résultats que de photos envoyées', () => {
    // Une photo envoyée, six résultats identiques rendus : rien n'est jeté, mais rien n'est sûr.
    const six = { photos: Array.from({ length: 6 }, () => photo([{ id: 'droite-longue', quantite: 4, confiance: 'sure' }], ['ok'])) }
    for (const envoyees of [1, 2, 5]) {
      const r = validerReponse(six, ids, envoyees)!
      expect(r.douteux).toBe(true)
      expect(r.parPhoto).toHaveLength(envoyees)
      const f = fusionner(r)
      expect(f.quantites).toEqual({ 'droite-longue': 24 })
      expect(f.confiances).toEqual({ 'droite-longue': 'faible' })
      expect(f.remarques[0]).toBe('Le service n’a pas rendu un résultat par photo : des pièces ont pu être comptées deux fois. Tout est à recompter.')
    }
    // Six photos envoyées, six résultats numérotés de 1 à 6 : c'est le cas normal.
    const normal = validerReponse({ photos: Array.from({ length: 6 }, (_, i) => photo([{ id: 'droite-longue', quantite: 4, confiance: 'sure' }], [], i + 1)) }, ids, 6)!
    expect(normal.douteux).toBe(false)
    expect(fusionner(normal).confiances).toEqual({ 'droite-longue': 'sure' })
  })

  it('doute aussi d’un numéro en double, hors bornes, ou qui n’est pas un entier', () => {
    const un = [{ id: 'arbre', quantite: 1, confiance: 'sure' }]
    for (const numeros of [[1, 1], [1, 3], [0, 1], [1, 1.5], [1, '2'], [1, undefined]]) {
      const r = validerReponse({ photos: numeros.map((n) => ({ numero: n, pieces: un, remarques: [] })) }, ids, 2)!
      expect(r.douteux, JSON.stringify(numeros)).toBe(true)
      expect(fusionner(r).quantites).toEqual({ arbre: 2 })
      expect(fusionner(r).confiances).toEqual({ arbre: 'faible' })
    }
  })

  it('ne lit pas une réponse sans fin', () => {
    const r = validerReponse({ photos: Array.from({ length: 500 }, () => photo([{ id: 'arbre', quantite: 1, confiance: 'sure' }])) }, ids, PHOTOS_MAX)!
    expect(r.parPhoto).toHaveLength(PHOTOS_MAX)
    expect(fusionner(r).quantites).toEqual({ arbre: 2 * PHOTOS_MAX })
  })

  it('saute une photo ou une pièce qui n’est pas un objet', () => {
    const r = parPhoto({ photos: [null, 'x', photo([null, 3, { id: 'arbre', quantite: 1, confiance: 'sure' }])] })!
    expect(r).toHaveLength(1)
    expect(r[0]!.quantites).toEqual({ arbre: 1 })
    // Ce qui n'est pas un objet est sauté, pas compté comme une réponse écartée.
    expect(r[0]!.remarques).toEqual([])
  })
})

describe('fusionner', () => {
  const a: Comptage = { quantites: { arbre: 2, pilier: 1, tunnel: 1 }, confiances: { arbre: 'sure', pilier: 'moyenne', tunnel: 'faible' }, remarques: ['Un peu flou.'] }
  const b: Comptage = { quantites: { arbre: 3, gare: 1, tunnel: 1 }, confiances: { arbre: 'faible', gare: 'sure', tunnel: 'sure' }, remarques: ['Une pièce inconnue.'] }

  it('additionne les photos et retient la confiance la plus basse', () => {
    const f = fusionner({ parPhoto: [a, b], douteux: false })
    expect(f.quantites).toEqual({ arbre: 5, pilier: 1, gare: 1, tunnel: 2 })
    // « tunnel » : peu sûr sur la première photo, sûr sur la seconde ; le doute reste.
    expect(f.confiances).toEqual({ arbre: 'faible', pilier: 'moyenne', gare: 'sure', tunnel: 'faible' })
  })

  it('dit de quelle photo vient chaque remarque quand il y en a plusieurs', () => {
    expect(fusionner({ parPhoto: [a, b], douteux: false }).remarques).toEqual(['Photo 1 : Un peu flou.', 'Photo 2 : Une pièce inconnue.'])
    expect(fusionner({ parPhoto: [a], douteux: false }).remarques).toEqual(['Un peu flou.'])
  })

  it('ne dépasse jamais la borne, même en additionnant', () => {
    const plein: Comptage = { quantites: { arbre: QUANTITE_MAX }, confiances: { arbre: 'sure' }, remarques: [] }
    expect(fusionner({ parPhoto: [plein, plein, plein], douteux: false }).quantites).toEqual({ arbre: QUANTITE_MAX })
    const moitie: Comptage = { quantites: { arbre: 600, gare: 3 }, confiances: { arbre: 'sure', gare: 'sure' }, remarques: [] }
    // Deux photos « sûres » qui dépassent la borne ensemble : le total n'est plus sûr.
    expect(fusionner({ parPhoto: [moitie, moitie], douteux: false })).toEqual({ quantites: { arbre: QUANTITE_MAX, gare: 6 }, confiances: { arbre: 'faible', gare: 'sure' }, remarques: [] })
  })

  it('rend un comptage vide pour aucune photo', () => {
    expect(fusionner({ parPhoto: [], douteux: false })).toEqual({ quantites: {}, confiances: {}, remarques: [] })
  })

  it('borne le nombre total de remarques', () => {
    const bavard: Comptage = { quantites: {}, confiances: {}, remarques: ['a', 'b', 'c', 'd', 'e'] }
    const remarques = fusionner({ parPhoto: [bavard, bavard, bavard, bavard, bavard, bavard], douteux: false }).remarques
    expect(remarques).toHaveLength(12)
    // Chaque photo a son tour, la dernière comme la première ; ce qui est tu est compté.
    // Chaque photo a sa part, et elles se lisent photo par photo.
    expect(remarques.slice(0, 11)).toEqual(['Photo 1 : a', 'Photo 1 : b', 'Photo 2 : a', 'Photo 2 : b', 'Photo 3 : a', 'Photo 3 : b', 'Photo 4 : a', 'Photo 4 : b', 'Photo 5 : a', 'Photo 5 : b', 'Photo 6 : a'])
    expect(remarques[11]).toBe('Et 19 autres remarques, non affichées.')
    const juste: Comptage = { quantites: {}, confiances: {}, remarques: ['a', 'b', 'c', 'd'] }
    expect(fusionner({ parPhoto: [juste, juste, juste], douteux: false }).remarques).toHaveLength(12)
    expect(fusionner({ parPhoto: [juste, juste, juste], douteux: false }).remarques[11]).toBe('Photo 3 : d')
  })
})

describe('assainirComptage', () => {
  it('relit un comptage mis de côté avec les mêmes bornes que la réponse du modèle', () => {
    const r = assainirComptage(
      { quantites: { arbre: 5000.7, gare: 0, tunnel: -1, pirate: 3, pilier: '2' }, confiances: { arbre: 'sure', gare: 'certaine' }, remarques: ['ok\u202E', 7, 'x'.repeat(300)] },
      ids,
    )
    expect(r).toEqual({ quantites: { arbre: QUANTITE_MAX, gare: 0 }, confiances: { arbre: 'sure', gare: 'faible' }, remarques: ['ok', 'x'.repeat(200)] })
  })

  it('rend null pour ce qui n’a pas la forme d’un comptage', () => {
    expect(assainirComptage(null, ids)).toBeNull()
    expect(assainirComptage({ quantites: {}, confiances: {} }, ids)).toBeNull()
    expect(assainirComptage({ quantites: [], confiances: {}, remarques: [] }, ids)).toBeNull()
  })
})

describe('genreDuRefus', () => {
  it('range chaque refus du service selon ce que le parent peut y faire', () => {
    expect(genreDuRefus(401, '')).toBe('cle')
    // La clé est bonne : c'est le compte qui n'a pas droit au modèle.
    expect(genreDuRefus(403, '')).toBe('acces')
    expect(genreDuRefus(402, '')).toBe('credit')
    expect(genreDuRefus(400, 'Your credit balance is too low to access the API.')).toBe('credit')
    expect(genreDuRefus(429, '')).toBe('limite')
    expect(genreDuRefus(413, '')).toBe('lourd')
    expect(genreDuRefus(400, 'Unexpected value(s) for the `anthropic-beta` header')).toBe('demande')
    expect(genreDuRefus(400, 'image exceeds 5 MB maximum')).toBe('demande')
    expect(genreDuRefus(404, 'model: claude-opus-5-6')).toBe('version')
    expect(genreDuRefus(500, '')).toBe('surcharge')
    expect(genreDuRefus(529, '')).toBe('surcharge')
    expect(genreDuRefus(409, '')).toBe('autre')
    expect(genreDuRefus(undefined, '')).toBe('autre')
    // Un message de crédit sur un autre code ne trompe pas le tri.
    expect(genreDuRefus(500, 'credit balance')).toBe('surcharge')
  })
})

describe('lireReponse', () => {
  it('lit un texte JSON et rend le comptage fusionné', () => {
    const texte = JSON.stringify({ photos: [photo([{ id: 'arbre', quantite: 2, confiance: 'sure' }]), photo([{ id: 'arbre', quantite: 1, confiance: 'sure' }], [], 2)] })
    expect(lireReponse(texte, ids, 2)?.quantites).toEqual({ arbre: 3 })
  })

  it('rend null pour un texte qui n’est pas du JSON, ou pas de la bonne forme', () => {
    expect(lireReponse('Voici le résultat : 3 arbres', ids, 1)).toBeNull()
    expect(lireReponse('{"photos":', ids, 1)).toBeNull()
    expect(lireReponse('"photos"', ids, 1)).toBeNull()
  })
})

describe('interpreterMessage', () => {
  const bon = JSON.stringify({ photos: [photo([{ id: 'gare', quantite: 1, confiance: 'sure' }])] })

  it('lit le dernier bloc de texte d’une réponse terminée', () => {
    // Le dernier bloc n'est pas toujours du texte : c'est le dernier texte qui compte.
    const r = interpreterMessage({ stop_reason: 'end_turn', content: [{ type: 'thinking' }, { type: 'text', text: 'brouillon' }, { type: 'text', text: bon }, { type: 'thinking' }] }, ids, 1)
    expect(r).toEqual({ ok: true, comptage: { quantites: { gare: 1 }, confiances: { gare: 'sure' }, remarques: [] } })
  })

  it('passe un dernier bloc de texte vide : le comptage d’avant n’est pas perdu', () => {
    for (const vide of ['', '  \n']) {
      const r = interpreterMessage({ stop_reason: 'end_turn', content: [{ type: 'thinking' }, { type: 'text', text: bon }, { type: 'text', text: vide }] }, ids, 1)
      expect(r, JSON.stringify(vide)).toEqual({ ok: true, comptage: { quantites: { gare: 1 }, confiances: { gare: 'sure' }, remarques: [] } })
    }
    // Que du vide : toujours illisible.
    expect(interpreterMessage({ stop_reason: 'end_turn', content: [{ type: 'text', text: '' }] }, ids, 1)).toEqual({ ok: false, echec: 'illisible' })
  })

  it('distingue le refus du modèle', () => {
    expect(interpreterMessage({ stop_reason: 'refusal', content: [] }, ids, 1)).toEqual({ ok: false, echec: 'refus' })
  })

  it('tient pour illisible une réponse coupée, hors schéma, vide ou malformée', () => {
    expect(interpreterMessage({ stop_reason: 'max_tokens', content: [{ type: 'text', text: bon }] }, ids, 1)).toEqual({ ok: false, echec: 'illisible' })
    expect(interpreterMessage({ stop_reason: 'schema_enforcement_failed', content: [{ type: 'text', text: bon }] }, ids, 1)).toEqual({ ok: false, echec: 'illisible' })
    expect(interpreterMessage({ stop_reason: 'end_turn', content: [] }, ids, 1)).toEqual({ ok: false, echec: 'illisible' })
    expect(interpreterMessage({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'pas du json' }] }, ids, 1)).toEqual({ ok: false, echec: 'illisible' })
  })
})

describe('construireRequete', () => {
  const requete = construireRequete(pieces, [image, { mediaType: 'image/jpeg', donnees: 'BBBB' }])
  const systeme = requete.system as string

  it('demande le modèle prévu, sans laisser le niveau d’effort au hasard', () => {
    expect(MODELE).toBe('claude-opus-5-6')
    expect(requete.model).toBe('claude-opus-5-6')
    expect(requete.output_config?.effort).toBe('medium')
    expect(requete.max_tokens).toBeGreaterThanOrEqual(8000)
  })

  it('décrit chaque pièce du catalogue avec son identifiant', () => {
    for (const p of pieces) expect(systeme).toContain(p.id)
    // Et avec ce à quoi elle ressemble, pas seulement son nom.
    expect(systeme).toContain('le plus long des deux rails droits')
    expect(systeme).toContain('arche que le train traverse')
  })

  it('donne les cotes qui distinguent les pièces voisines', () => {
    expect(systeme).toContain('205 mm')
    expect(systeme).toContain('146 mm')
    expect(systeme).toContain('45°')
    expect(systeme).toContain('22,5°')
  })

  it('suit les cotes mesurées par le parent', () => {
    // 198 mm : une valeur qui n'est aucune des cotes de départ.
    expect(systeme).not.toContain('198 mm')
    const mesure = construireRequete(catalogue({ ...COTES_DEFAUT, droiteLongue: 198 }), [image])
    expect(mesure.system as string).toContain('198 mm')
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
    expect(blocs[2]!.text).toBe('Photo 2')
    expect(blocs[1]!.source).toEqual({ type: 'base64', media_type: 'image/jpeg', data: 'AAAA' })
    expect(blocs[3]!.source).toEqual({ type: 'base64', media_type: 'image/jpeg', data: 'BBBB' })
    expect(blocs[4]!.text).toContain('2 photos')
  })

  it('impose une sortie structurée limitée aux identifiants du catalogue', () => {
    const format = requete.output_config?.format
    expect(format?.type).toBe('json_schema')
    const texte = JSON.stringify(format?.schema)
    expect(texte).toContain(JSON.stringify(ids))
    // Fermé à chaque niveau : la réponse, une photo, une pièce.
    expect(texte.split('"additionalProperties":false')).toHaveLength(4)
    // Les bornes numériques ne sont pas acceptées par les sorties structurées : la borne est tenue par validerReponse.
    expect(texte).not.toContain('maximum')
  })

  it('demande au service son modèle de repli, comme l’écran de confirmation l’annonce au parent', () => {
    expect(requete.betas).toEqual(['server-side-fallback-2026-07-01'])
    expect(requete.fallbacks).toBe('default')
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
    expect(tailleReduite(1, 10000)).toEqual({ largeur: 1, hauteur: GRAND_COTE })
  })
})

describe('cleValide', () => {
  it('accepte une clé Anthropic : son préfixe, puis un seul mot', () => {
    expect(cleValide('sk-ant-essai-0123456789-abcdefghijklmnop')).toBe(true)
    expect(cleValide('sk-ant-' + 'x'.repeat(293))).toBe(true)
  })

  it('refuse le vide, un mot de passe, les espaces, les retours à la ligne, les accents et les textes démesurés', () => {
    expect(cleValide('')).toBe(false)
    expect(cleValide('sk-ant-court')).toBe(false)
    expect(cleValide('monmotdepassefacebook2024')).toBe(false)
    expect(cleValide('sk-ant-essai 0123456789 abcdefghijklmnop')).toBe(false)
    expect(cleValide('sk-ant-essai-0123456789\nabcdefghijklmnop')).toBe(false)
    expect(cleValide('sk-ant-essai-0123456789\tabcdefghijklmnop')).toBe(false)
    expect(cleValide('sk-ant-essai-0123456789-abcdéfghijklmnop')).toBe(false)
    expect(cleValide('sk-ant-' + 'x'.repeat(294))).toBe(false)
  })
})
