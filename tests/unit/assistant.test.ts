import { describe, expect, it } from 'vitest'
import { assainirRecherche, mener, REQUETES_MAX, type Chercher, type Creer } from '../../src/ia/assistant'
import { catalogue, COTES_DEFAUT } from '../../src/domaine/pieces'
import type { Proposition } from '../../src/domaine/solveur'

const pieces = catalogue(COTES_DEFAUT)
const inventaire = { 'courbe-grande': 8, 'droite-longue': 4 }
const demande = { envie: 'un petit tour', inventaire, pieces }

const proposition = (id: string): Proposition => ({
  circuit: { id, nom: 'Le petit tour', elements: [] },
  etiquette: 'Le petit tour',
  famille: 'cercle',
  rails: 8,
  pieces: 8,
  emprise: { largeur: 600, profondeur: 600 } as Proposition['emprise'],
  avecPont: false,
  difficulte: 1,
  restantes: {},
})

const outil = (entree: unknown, id = 't1') => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name: 'chercher_circuits', input: entree }] })
const fin = (objet: unknown) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(objet) }] })
const recherche = { largeur_max_cm: null, profondeur_max_cm: null, au_moins: [], le_plus_grand: false }

/** Un service simulé : rend les réponses dans l'ordre et garde les demandes. */
function service(...reponses: unknown[]) {
  const recues: Array<{ messages: unknown[] }> = []
  const creer: Creer = async (requete) => {
    recues.push(structuredClone(requete) as never)
    return reponses[recues.length - 1] as never
  }
  return { creer, recues }
}

const trouve: Chercher = async () => ({ trouve: [proposition('vrai')], retenu: {} })

describe('assistant', () => {
  it('cherche avec le solveur puis ne rend que des circuits qu’il a vus', async () => {
    const { creer, recues } = service(outil(recherche), fin({ message: 'Voici.', choix: [{ id: 'c1', pourquoi: 'Petit.' }, { id: 'c9', pourquoi: 'Inventé.' }] }))
    const issue = await mener(creer, trouve, demande)
    expect(issue).toMatchObject({ ok: true, message: 'Voici.', choix: [{ pourquoi: 'Petit.', proposition: { circuit: { id: 'vrai' } } }] })
    expect((issue as { choix: unknown[] }).choix).toHaveLength(1)
    // La réponse du modèle repart telle quelle, suivie du résultat de l'outil.
    expect(recues[1]!.messages).toHaveLength(3)
    expect(JSON.stringify(recues[1]!.messages[2])).toContain('"tool_use_id":"t1"')
  })

  it('s’arrête après le nombre de requêtes permis, sans boucler', async () => {
    const { creer, recues } = service(...Array.from({ length: 10 }, (_, i) => outil(recherche, `t${i}`)))
    expect(await mener(creer, trouve, demande)).toEqual({ ok: false, echec: 'illisible' })
    expect(recues).toHaveLength(REQUETES_MAX)
  })

  it.each([
    ['refusal', 'refus'],
    ['max_tokens', 'illisible'],
    ['schema_enforcement_failed', 'illisible'],
  ])('n’exécute aucun outil sur un arrêt %s', async (stop_reason, echec) => {
    const { creer } = service({ ...outil(recherche), stop_reason })
    let appels = 0
    const issue = await mener(creer, async () => (appels++, { trouve: [], retenu: {} }), demande)
    expect(issue).toEqual({ ok: false, echec })
    expect(appels).toBe(0)
  })

  it('dit au modèle qu’un outil a échoué au lieu de s’arrêter', async () => {
    const { creer, recues } = service(outil(recherche), fin({ message: 'Rien.', choix: [] }))
    const issue = await mener(creer, async () => Promise.reject(new Error('solveur')), demande)
    expect(issue).toMatchObject({ ok: true, choix: [] })
    expect(JSON.stringify(recues[1]!.messages[2])).toContain('"is_error":true')
  })

  it('une réponse qui n’est pas l’objet attendu est illisible', async () => {
    const { creer } = service(fin({ message: 3 }))
    expect(await mener(creer, trouve, demande)).toEqual({ ok: false, echec: 'illisible' })
  })
})

describe('les bornes de la boucle', () => {
  it('à la dernière requête payée, le modèle doit répondre : plus d’outil', async () => {
    const { creer, recues } = service(outil(recherche, 'a'), outil(recherche, 'b'), outil(recherche, 'c'), fin({ message: 'Voici.', choix: [] }))
    expect(await mener(creer, trouve, demande)).toMatchObject({ ok: true })
    const choix = recues.map((r) => (r as { tool_choice?: { type: string } }).tool_choice?.type)
    expect(choix).toEqual([undefined, undefined, undefined, 'none'])
  })

  it('pas plus de trois recherches, même demandées d’un coup', async () => {
    const cinq = { stop_reason: 'tool_use', content: [1, 2, 3, 4, 5].map((n) => outil(recherche, `t${n}`).content[0]) }
    const { creer, recues } = service(cinq, fin({ message: 'Voici.', choix: [] }))
    let appels = 0
    await mener(creer, async () => (appels++, { trouve: [], retenu: {} }), demande)
    expect(appels).toBe(REQUETES_MAX - 1)
    expect(JSON.stringify(recues[1]!.messages[2])).toContain('"tool_use_id":"t5"')
  })

  it('l’outil ne propose que les pièces qu’on peut vraiment exiger d’un circuit', async () => {
    const { creer, recues } = service(fin({ message: 'Voici.', choix: [] }))
    await mener(creer, trouve, { ...demande, inventaire: { ...inventaire, gare: 1, pilier: 2, rampe: 2 } })
    const [chercher] = (recues[0] as unknown as { tools: { input_schema: { properties: { au_moins: { items: { properties: { piece: { enum: string[] } } } } } } }[] }).tools
    const permises = chercher!.input_schema.properties.au_moins.items.properties.piece.enum
    expect(permises).toContain('rampe')
    expect(permises).not.toContain('gare')
    expect(permises).not.toContain('pilier')
  })

  it.each([
    ['trouvés', [proposition('vrai')]],
    ['introuvables', 'taille' as const],
  ])('la caisse n’a pas autant de pièces que demandé : le modèle l’apprend, circuits %s', async (_nom, resultat) => {
    const { creer, recues } = service(outil({ ...recherche, au_moins: [{ piece: 'rampe', nombre: 6 }, { piece: 'droite-longue', nombre: 2 }] }), fin({ message: 'Voici.', choix: [] }))
    await mener(creer, async () => ({ trouve: resultat, retenu: { rampe: 2, 'droite-longue': 2 } }), { ...demande, inventaire: { ...inventaire, rampe: 2 } })
    const rendu = JSON.parse((recues[1]!.messages[2] as { content: { content: string }[] }).content[0]!.content) as Record<string, unknown>
    expect(rendu.demande_reduite_par_la_caisse).toEqual([{ piece: 'rampe', demande: 6, cherche_avec: 2 }])
  })

  it('la demande tient dans la caisse : rien de plus à dire', async () => {
    const { creer, recues } = service(outil({ ...recherche, au_moins: [{ piece: 'droite-longue', nombre: 2 }] }), fin({ message: 'Voici.', choix: [] }))
    await mener(creer, async () => ({ trouve: [proposition('vrai')], retenu: { 'droite-longue': 2 } }), demande)
    expect(JSON.stringify(recues[1]!.messages[2])).not.toContain('reduite')
  })

  it('un bloc de texte vide après la réponse ne la rend pas illisible', async () => {
    const reponse = fin({ message: 'Voici.', choix: [] })
    const { creer } = service({ ...reponse, content: [...reponse.content, { type: 'text', text: '' }] })
    expect(await mener(creer, trouve, demande)).toMatchObject({ ok: true, message: 'Voici.' })
  })
})

describe('entrée de l’outil', () => {
  const permises = ['courbe-grande', 'droite-longue', 'rampe']
  it('borne les dimensions et les quantités, écarte ce qui n’est pas dans la caisse', () => {
    expect(
      assainirRecherche(
        { largeur_max_cm: 5, profondeur_max_cm: 999999, au_moins: [{ piece: 'rampe', nombre: 500 }, { piece: 'gare', nombre: 2 }, { piece: 'droite-longue', nombre: -1 }], le_plus_grand: true },
        permises,
      ),
    ).toEqual({ espace: { largeur: 300, profondeur: 20000 }, voulu: { rampe: 500 }, grand: true })
  })

  it('une seule dimension laisse l’autre large, aucune ne limite rien', () => {
    expect(assainirRecherche({ ...recherche, largeur_max_cm: 150 }, permises).espace).toEqual({ largeur: 1500, profondeur: 6000 })
    expect(assainirRecherche(recherche, permises)).toEqual({ espace: undefined, voulu: {}, grand: false })
    expect(assainirRecherche('n’importe quoi', permises)).toEqual({ espace: undefined, voulu: {}, grand: false })
  })
})
