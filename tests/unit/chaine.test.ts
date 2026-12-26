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
  steps: Etape[]
}
type Chaine = { name: string; jobs: Record<string, Tache> }

const PARTS = 4
const lire = (fichier: string) => parse(readFileSync(`.github/workflows/${fichier}`, 'utf8')) as Chaine
const tache = (chaine: Chaine, nom: string): Tache => {
  const t = chaine.jobs[nom]
  if (!t) throw new Error(`La chaîne « ${chaine.name} » n'a pas de tâche « ${nom} ».`)
  return t
}
const besoins = (t: Tache) => (t.needs === undefined ? [] : Array.isArray(t.needs) ? t.needs : [t.needs])
const commandes = (t: Tache) => t.steps.map((e) => e.run ?? '').join('\n')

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
    expect(commandes(parcours)).toContain(`npx playwright test --shard=\${{ matrix.part }}/${PARTS}`)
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

describe('le contrôle « build »', () => {
  it('existe toujours sous ce nom, pour la règle de fusion', () => {
    expect(tache(lire('blank.yml'), 'build').name ?? 'build').toBe('build')
  })
})
