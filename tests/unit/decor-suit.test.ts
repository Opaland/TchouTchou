import { beforeEach, describe, expect, it } from 'vitest'
import { avancerPartiel, echantillonner, tracer, type Circuit } from '../../src/domaine/circuit'
import { situer, type DecorPose } from '../../src/domaine/decor-pose'
import { decorsDu, direFiguresSansPlace, direSansPlace, direTunnelsEnTrop, ecrireDecors } from '../../src/domaine/decor-suit'
import { decoder, encoder } from '../../src/domaine/partage'
import { catalogue, COTES_DEFAUT, indexer } from '../../src/domaine/pieces'
import { assainir, DONNEES_DEFAUT } from '../../src/domaine/sauvegarde'
import { useMagasin } from '../../src/etat/magasin'

const cat = indexer(catalogue(COTES_DEFAUT))
const largeur = COTES_DEFAUT.largeur
const circuit = (code: string): Circuit => ({ id: code, nom: code, elements: decoder(code)! })
/** Deux côtés différents : ni le miroir ni le demi-tour ne le laissent tel quel. */
const BOUCLE = 'GGGGLCCGGGGCLC'
const POSES: DecorPose[] = [
  { genre: 'animal', x: -250, y: 260, variante: 1 },
  { genre: 'arbre', x: 420, y: 90, variante: 2 },
  { genre: 'tunnel', x: 0, y: 0, rang: 4, variante: 0 },
]

/** À quelle distance de chaque morceau de voie se trouve chaque décor : ne change ni en tournant ni en retournant. */
const allure = (code: string, liste: DecorPose[]) => {
  const c = circuit(code)
  const voie = echantillonner(c, cat, 3000)
  const milieux = c.elements.map((e, i) => avancerPartiel(tracer(c, cat).poses[i]!, e, cat, 0.5))
  return liste.map((d) => {
    const ou = d.rang === undefined ? d : milieux[d.rang]!
    expect(voie.length).toBeGreaterThan(0)
    return `${d.genre} ${milieux.map((m) => Math.round(Math.hypot(m.x - ou.x, m.y - ou.y) / 10)).sort((a, b) => a - b).join(' ')}`
  })
}

const miroir = (s: string) => [...s].map((x) => ({ G: 'D', D: 'G' })[x] ?? x).join('')
const tourne = (s: string, k: number) => s.slice(k) + s.slice(0, k)
const envers = (s: string) => miroir([...s].reverse().join(''))

describe('les décors d’un circuit tourné ou retourné', () => {
  it.each([
    ['commencé ailleurs', tourne(BOUCLE, 5)],
    ['en miroir', miroir(BOUCLE)],
    ['parcouru dans l’autre sens', envers(BOUCLE)],
    ['tout à la fois', tourne(miroir(envers(BOUCLE)), 9)],
  ])('%s : chacun garde sa place par rapport à la voie', (_, code) => {
    expect(code).not.toBe(BOUCLE)
    const { liste } = decorsDu({ [BOUCLE]: POSES }, circuit(code), cat)
    expect(allure(code, liste)).toEqual(allure(BOUCLE, POSES))
    expect(liste[2]!.rang).toBeDefined()
  })

  it.each([
    ['commencé ailleurs', tourne(BOUCLE, 5)],
    ['en miroir', miroir(BOUCLE)],
    ['parcouru dans l’autre sens', envers(BOUCLE)],
  ])('%s : une bête qu’on a tournée regarde toujours le même bout de voie (#631)', (_, code) => {
    const bete: DecorPose = { genre: 'animal', x: -250, y: 260, variante: 1, tour: 3 }
    /** L'écart entre le regard de la bête et la direction de chaque rail, au signe près (le miroir l'inverse). */
    const regard = (lettres: string, l: DecorPose[]) => {
      const c = circuit(lettres)
      const d = situer(l, c, cat, largeur)[0]!
      return c.elements
        .map((e, i) => avancerPartiel(tracer(c, cat).poses[i]!, e, cat, 0.5))
        .map((m) => Math.round(Math.cos((d.cap * Math.PI) / 180 - Math.atan2(m.y - d.y, m.x - d.x)) * 20))
        .sort((a, b) => a - b)
    }
    const { liste } = decorsDu({ [BOUCLE]: [bete] }, circuit(code), cat)
    expect(regard(code, liste)).toEqual(regard(BOUCLE, [bete]))
  })

  it('un autre circuit n’en reçoit aucun', () => {
    expect(decorsDu({ [BOUCLE]: POSES }, circuit('GGGGLLGGGGLL'), cat).liste).toEqual([])
  })

  it('une voie ouverte commencée ailleurs n’est pas le même tracé', () => {
    expect(decorsDu({ GGLLC: POSES }, circuit('LLCGG'), cat).liste).toEqual([])
  })

  it('une voie ouverte en miroir est reconnue, même si ses lettres se lisent aussi en commençant ailleurs', () => {
    expect(decorsDu({ GD: POSES.slice(0, 1) }, circuit('DG'), cat).liste).toEqual([{ ...POSES[0]!, y: -POSES[0]!.y }])
  })

  it('ce qui est gardé sous les mêmes lettres passe avant', () => {
    const code = tourne(BOUCLE, 3)
    expect(decorsDu({ [BOUCLE]: POSES, [code]: POSES.slice(0, 1) }, circuit(code), cat).liste).toEqual(POSES.slice(0, 1))
  })

  it('changer les décors d’un circuit tourné n’en fait pas deux jeux, et tout enlever les enlève', () => {
    const code = tourne(BOUCLE, 3)
    const change = ecrireDecors({ [BOUCLE]: POSES }, code, POSES.slice(0, 2), cat)
    expect(Object.keys(change)).toEqual([code])
    expect(ecrireDecors({ [BOUCLE]: POSES, [code]: POSES }, code, [], cat)).toEqual({})
  })
})

describe('un circuit retouché dans l’atelier', () => {
  const m = () => useMagasin.getState()
  const ovale = circuit('GGGGLLGGGGLL')
  const GRAND = 'GGGGLLLGGGGLLL'
  const retoucher = () => {
    m().ouvrirAtelier(ovale)
    m().retirer(6)
    m().poser(decoder(GRAND.slice(6))!)
  }

  beforeEach(() => {
    useMagasin.setState({ ...DONNEES_DEFAUT, ouvert: null, onglet: 'rails' })
  })

  it('emporte les décors ; l’ancien garde les siens', () => {
    m().definirDecors(ovale, POSES)
    retoucher()
    m().garderBrouillon()
    const neuf = decorsDu(m().decors, m().ouvert!, cat).liste
    expect(neuf.map((d) => d.genre)).toEqual(['animal', 'arbre', 'tunnel'])
    expect(situer(neuf, m().ouvert!, cat, largeur)).toHaveLength(3)
    expect(decorsDu(m().decors, ovale, cat).liste).toEqual(POSES)
  })

  it('le tunnel reste sur la droite la plus proche d’où il était', () => {
    m().definirDecors(ovale, POSES)
    retoucher()
    m().garderBrouillon()
    const tunnel = decorsDu(m().decors, m().ouvert!, cat).liste.find((d) => d.genre === 'tunnel')!
    const ou = (c: Circuit, rang: number) => avancerPartiel(tracer(c, cat).poses[rang]!, c.elements[rang]!, cat, 0.5)
    const [avant, apres] = [ou(ovale, 4), ou(m().ouvert!, tunnel.rang!)]
    expect(Math.hypot(avant.x - apres.x, avant.y - apres.y)).toBeLessThan(120)
  })

  it('un brouillon d’avant, aux pièces refaites en droites, emporte encore les décors après un rechargement', () => {
    // Une version d'avant refaisait les deux droites de 108 mm en une longue et rappelait les lettres de la fiche.
    const special = circuit('GGGGUUGGGGUU')
    m().definirDecors(special, POSES.slice(0, 2))
    const ancien = { elements: decoder('GGGGLGGGGL')!, nom: 'x', origine: 'GGGGLGGGGL', decorsDe: encoder(special), refait: true }
    useMagasin.setState({ atelier: true, brouillon: assainir(JSON.parse(JSON.stringify({ brouillon: ancien }))).brouillon })
    expect(m().brouillon!.decorsDe).toBe(encoder(special))
    m().retirer()
    m().poser(decoder('GLGGG')!)
    m().garderBrouillon()
    expect(decorsDu(m().decors, m().ouvert!, cat).liste).toHaveLength(2)
  })

  it('un circuit déjà décoré garde ses propres décors', () => {
    m().definirDecors(ovale, POSES)
    m().definirDecors(circuit(GRAND), POSES.slice(1, 2))
    retoucher()
    m().garderBrouillon()
    expect(decorsDu(m().decors, m().ouvert!, cat).liste).toEqual(POSES.slice(1, 2))
  })
})

describe('les tunnels et passages restés sans droite (#671)', () => {
  const t = (genre: 'tunnel' | 'passage', rang: number): DecorPose => ({ genre, x: 0, y: 0, rang, variante: 0 })

  it('on les nomme, au singulier comme au pluriel', () => {
    expect(direSansPlace([t('tunnel', 4)], [])).toEqual({ quoi: 'le tunnel', plusieurs: false, genre: 'tunnel' })
    expect(direSansPlace([t('tunnel', 4), t('tunnel', 5), t('passage', 10)], [])).toEqual({ quoi: '2 tunnels et le passage à niveau', plusieurs: true, genre: 'tunnel' })
    expect(direSansPlace([t('passage', 4), t('passage', 5)], [t('passage', 4)])).toEqual({ quoi: 'le passage à niveau', plusieurs: false, genre: 'passage' })
  })

  it('rien à dire quand tous ont leur droite, ni pour les arbres', () => {
    expect(direSansPlace([t('tunnel', 4), { genre: 'arbre', x: 0, y: 0, variante: 0 }], [t('tunnel', 7)])).toBeNull()
  })
})

describe('plus de tunnels posés que la caisse n’en a (#673)', () => {
  it('rien à dire tant que la caisse suffit', () => {
    expect(direTunnelsEnTrop(0, 0, 0)).toBeNull()
    expect(direTunnelsEnTrop(2, 2, 0)).toBeNull()
    expect(direTunnelsEnTrop(1, 2, 1)).toBeNull()
  })

  it('la caisse n’en a aucun de libre', () => {
    expect(direTunnelsEnTrop(1, 0, 0)).toBe('Le tunnel posé sur le plan n’est pas dans la caisse.')
    expect(direTunnelsEnTrop(3, 0, 0)).toBe('Les 3 tunnels posés sur le plan ne sont pas dans la caisse.')
    expect(direTunnelsEnTrop(1, 1, 1)).toBe('Le tunnel posé sur le plan n’est pas dans la caisse : elle n’en a qu’un, et il tient le pont.')
    expect(direTunnelsEnTrop(2, 2, 2)).toBe('Les 2 tunnels posés sur le plan ne sont pas dans la caisse : ses 2 tunnels tiennent le pont.')
  })

  it('elle en a, mais pas assez ; celui du pont ne sert pas deux fois', () => {
    expect(direTunnelsEnTrop(3, 2, 0)).toBe('Le plan montre 3 tunnels posés, mais la caisse n’en a que 2 : il en manque 1.')
    expect(direTunnelsEnTrop(4, 2, 1)).toBe('Le plan montre 4 tunnels posés. La caisse en a 2, dont 1 pour le pont : il en manque 3.')
  })
})

describe('la gare, les arbres et les bêtes restés sans place (#625)', () => {
  const n = (genre: DecorPose['genre'], combien: number): DecorPose[] => Array.from({ length: combien }, () => ({ genre, x: 0, y: 0, variante: 0 }))

  it('on les nomme, au singulier comme au pluriel', () => {
    expect(direFiguresSansPlace(n('gare', 1), [])).toEqual({ quoi: 'la gare', genre: 'gare' })
    expect(direFiguresSansPlace(n('arbre', 9), n('arbre', 1))).toEqual({ quoi: '8 arbres', genre: 'arbre' })
    expect(direFiguresSansPlace([...n('gare', 1), ...n('arbre', 1), ...n('animal', 2)], [])).toEqual({ quoi: 'la gare, un arbre et 2 vaches', genre: 'gare' })
  })

  it('rien à dire quand tous sont dessinés, ni pour les tunnels', () => {
    expect(direFiguresSansPlace([...n('arbre', 2), ...n('tunnel', 1)], n('arbre', 2))).toBeNull()
  })
})
