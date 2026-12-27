import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'

// La chaîne de GitHub ne tourne pas ici : ces tests lisent ses fichiers et
// tiennent ce qui se casserait sans bruit (une part oubliée, un contrôle
// renommé, une mise en ligne qui n'attend plus les parcours).

type Etape = { name?: string; id?: string; if?: string; uses?: string; run?: string; with?: Record<string, unknown> }
type Tache = {
  name?: string
  if?: string
  needs?: string | string[]
  strategy?: { 'fail-fast'?: boolean; matrix?: Record<string, unknown> }
  'runs-on'?: string
  steps: Etape[]
}
type Chaine = { name: string; on: Record<string, unknown>; concurrency?: Record<string, unknown>; jobs: Record<string, Tache> }

const PARTS = 4
const lire = (fichier: string) => parse(readFileSync(`.github/workflows/${fichier}`, 'utf8')) as Chaine
const tache = (chaine: Chaine, nom: string): Tache => {
  const t = chaine.jobs[nom]
  if (!t) throw new Error(`La chaîne « ${chaine.name} » n'a pas de tâche « ${nom} ».`)
  return t
}
const besoins = (t: Tache) => (t.needs === undefined ? [] : Array.isArray(t.needs) ? t.needs : [t.needs])
const commandes = (t: Tache) => t.steps.map((e) => e.run ?? '').join('\n')
const COMMANDE_PARCOURS = `npx playwright test --shard=\${{ matrix.part }}/${PARTS}`

// Une étape qui lance exactement cette commande, et rien qui permette de la
// sauter ou de tolérer son échec : ni « if », ni « continue-on-error », ni
// suite du genre « || true ». Seul un nom est permis à côté de la commande.
const etapeStricte = (t: Tache, commande: string): Etape[] =>
  t.steps.filter((e) => e.run === commande && Object.keys(e).every((cle) => cle === 'run' || cle === 'name'))

// Les quatre fins possibles d'une tâche dont une autre dépend, d'après GitHub.
const FINS = ['success', 'failure', 'cancelled', 'skipped'] as const

// Joue la synthèse comme GitHub le ferait (« bash -e »), avec la fin donnée à
// chaque besoin. Rend true quand la tâche finirait verte.
const jouerSynthese = (synthese: Tache, fins: Record<string, string>): boolean =>
  synthese.steps.every((etape) => {
    const script = (etape.run ?? 'exit 1').replace(/\$\{\{\s*needs\.(\w+)\.result\s*\}\}/g, (_tout, besoin: string) => fins[besoin] ?? '')
    // Toute autre expression de GitHub serait jouée ici comme du texte : on la refuse.
    if (script.includes('${{')) return false
    return spawnSync('bash', ['-e', '-c', script]).status === 0
  })

const porte = lire('ci.yml')
const ligne = lire('deploy.yml')

describe.each([
  ['la porte', porte],
  ['la mise en ligne', ligne],
])('les parcours de %s', (_nom, chaine) => {
  const parcours = tache(chaine, 'parcours')

  it(`sont répartis sur ${PARTS} machines, toutes menées au bout`, () => {
    expect(parcours.strategy?.matrix?.part).toEqual([1, 2, 3, 4])
    // Une part qui échoue n'arrête pas les autres : on veut tous les échecs d'un coup.
    expect(parcours.strategy?.['fail-fast']).toBe(false)
    expect(commandes(parcours)).toContain(COMMANDE_PARCOURS)
  })

  it('jouent toute leur part : la commande exacte, une seule fois, sans rien autour', () => {
    // « toContain » laissait passer un filtre de fichier, « -g », « || exit 0 » ou un « true » en fin de script.
    expect(etapeStricte(parcours, COMMANDE_PARCOURS)).toHaveLength(1)
    expect(parcours.steps.filter((e) => e.run?.includes('playwright test'))).toHaveLength(1)
  })

  it('ne retirent aucune part de la matrice et ne sautent aucune étape', () => {
    // Ni « exclude » ni « include » : la matrice n'a que ses quatre parts.
    expect(Object.keys(parcours.strategy?.matrix ?? {})).toEqual(['part'])
    // Seules les deux étapes du navigateur ont une condition, tenue par le test du cache.
    const conditionnees = parcours.steps.filter((e) => e.if !== undefined)
    expect(conditionnees.map((e) => e.run)).toEqual([
      'npx playwright install --with-deps chromium',
      'npx playwright install-deps chromium',
    ])
  })

  it('ne sautent rien : ni filtre, ni projet choisi, ni échec toléré', () => {
    expect(commandes(parcours)).not.toMatch(/--grep|--project|--last-failed|--only-changed|--pass-with-no-tests|\|\| *true/)
    expect(JSON.stringify(parcours)).not.toContain('continue-on-error')
    expect(parcours.if).toBeUndefined()
  })

  it('gardent les navigateurs en cache, sous une clé qui suit la version de Playwright', () => {
    const cache = parcours.steps.find((e) => e.uses?.startsWith('actions/cache@'))
    expect(cache?.with?.path).toBe('~/.cache/ms-playwright')
    expect(String(cache?.with?.key)).toMatch(/\$\{\{ steps\.\w+\.outputs\.version \}\}/)
    const installe = parcours.steps.find((e) => e.run?.includes('playwright install --with-deps chromium'))
    expect(installe?.if).toBe(`steps.${cache?.id}.outputs.cache-hit != 'true'`)
    // Le cache ne garde pas les bibliothèques du système : on les remet quand il a servi.
    const bibliotheques = parcours.steps.find((e) => e.run?.includes('playwright install-deps chromium'))
    expect(bibliotheques?.if).toBe(`steps.${cache?.id}.outputs.cache-hit == 'true'`)
  })
})

describe('la porte', () => {
  it('lance lint, types, tests unitaires et construction à côté des parcours', () => {
    expect(commandes(tache(porte, 'verifications'))).toContain('npm run porte')
  })

  it('ne tolère aucun échec de « npm run porte »', () => {
    const verifications = tache(porte, 'verifications')
    expect(etapeStricte(verifications, 'npm run porte')).toHaveLength(1)
    expect(JSON.stringify(verifications)).not.toContain('continue-on-error')
    expect(verifications.if).toBeUndefined()
  })

  it('finit par un seul contrôle « porte », rouge dès qu’une part ou la vérification n’est pas verte', () => {
    const synthese = tache(porte, 'porte')
    expect(synthese.name ?? 'porte').toBe('porte')
    expect(besoins(synthese).sort()).toEqual(['parcours', 'verifications'])
    // Sans « always() », une part rouge laisserait le contrôle « sauté », que GitHub compte comme vert.
    expect(synthese.if).toBe('always()')
    const verdict = commandes(synthese)
    for (const besoin of besoins(synthese)) expect(verdict).toContain(`\${{ needs.${besoin}.result }}`)
    expect(verdict).toMatch(/exit 1/)
  })

  it('n’est verte que si la vérification et les parcours ont tous deux réussi', () => {
    const synthese = tache(porte, 'porte')
    const vertes: string[] = []
    for (const verifications of FINS)
      for (const parcours of FINS) if (jouerSynthese(synthese, { verifications, parcours })) vertes.push(`${verifications} + ${parcours}`)
    // Seize combinaisons jouées pour de bon : une part annulée ou sautée bloque autant qu'une part rouge.
    expect(vertes).toEqual(['success + success'])
  })

  it('ne peut pas être verte par un autre chemin que son script', () => {
    const synthese = tache(porte, 'porte')
    // Rien d'autre sur la tâche : « continue-on-error » la rendrait verte quoi qu'il arrive.
    expect(Object.keys(synthese).sort()).toEqual(['if', 'needs', 'runs-on', 'steps'])
    // Des étapes faites d'un script seul : ni condition, ni échec toléré, ni autre interpréteur.
    for (const etape of synthese.steps) expect(Object.keys(etape).filter((cle) => cle !== 'name')).toEqual(['run'])
  })

  it('a les mêmes étapes de parcours que la mise en ligne', () => {
    expect(tache(porte, 'parcours').steps).toEqual(tache(ligne, 'parcours').steps)
  })
})

describe('la mise en ligne', () => {
  it('ne publie que si la construction et toutes les parts sont vertes', () => {
    const publier = tache(ligne, 'publier')
    expect(besoins(publier).sort()).toEqual(['construire', 'parcours'])
    // Aucune condition : par défaut, GitHub ne lance la tâche que si tous ses besoins ont réussi.
    expect(publier.if).toBeUndefined()
  })

  it('construit le site une fois, sans y rejouer les parcours', () => {
    const construire = tache(ligne, 'construire')
    expect(commandes(construire)).toContain('npm run porte')
    expect(commandes(construire)).not.toContain('playwright')
    expect(construire.steps.some((e) => e.uses?.startsWith('actions/upload-pages-artifact@'))).toBe(true)
  })
})

describe('la mise en ligne, avant de publier', () => {
  it('ne tolère aucun échec de « npm run porte »', () => {
    const construire = tache(ligne, 'construire')
    expect(etapeStricte(construire, 'npm run porte')).toHaveLength(1)
    expect(JSON.stringify(construire)).not.toContain('continue-on-error')
    expect(construire.if).toBeUndefined()
  })
})

describe('la file d’attente', () => {
  it('une branche repoussée arrête sa série précédente, sans toucher à celles des autres', () => {
    expect(porte.concurrency).toEqual({ group: 'ci-${{ github.ref }}', 'cancel-in-progress': true })
  })

  it('main n’est vérifiée qu’une fois : par la mise en ligne, avant de publier', () => {
    expect(Object.keys(porte.on)).toContain('pull_request')
    expect(Object.keys(porte.on)).not.toContain('push')
    expect(ligne.on.push).toEqual({ branches: ['main'] })
  })

  it('une mise en ligne commencée va au bout : la fusion suivante attend au lieu de l’arrêter', () => {
    // Quatre publications de suite arrêtées ainsi le 27/12 : le site est resté des heures sur l'ancienne version.
    expect(ligne.concurrency).toEqual({ group: 'pages', 'cancel-in-progress': false })
  })
})

describe('le contrôle « build »', () => {
  it('existe toujours sous ce nom, pour la règle de fusion', () => {
    expect(tache(lire('blank.yml'), 'build').name ?? 'build').toBe('build')
  })
})
