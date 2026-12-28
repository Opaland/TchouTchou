import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LOCOMOTIVES } from '../../src/domaine/locomotives'
import { aRedemander, avanceDuRythme, boucler, CARILLON, hertz, intervalleEchappement, periodeDuBattement, prochainCoup, SONS, vitesseDeLecture } from '../../src/domaine/sons'

const racine = join(import.meta.dirname, '..', '..')

describe('le catalogue des sons enregistrés', () => {
  it('chaque son a son fichier dans public/sons, et rien d’autre n’y traîne', () => {
    for (const s of SONS) expect(existsSync(join(racine, 'public', 'sons', s.fichier)), s.fichier).toBe(true)
    expect(readdirSync(join(racine, 'public', 'sons')).sort()).toEqual(SONS.map((s) => s.fichier).sort())
  })

  it('tous les sons ensemble pèsent moins de 2 Mo', () => {
    const poids = SONS.reduce((total, s) => total + statSync(join(racine, 'public', 'sons', s.fichier)).size, 0)
    expect(poids).toBeGreaterThan(0)
    expect(poids).toBeLessThan(2_000_000)
  })

  it('chaque son est en Creative Commons 0, avec titre, auteur, adresse Freesound et date de consultation', () => {
    expect(SONS.length).toBeGreaterThan(0)
    for (const s of SONS) {
      expect(s.licence, s.fichier).toBe('Creative Commons 0')
      expect(s.titre.trim(), s.fichier).not.toBe('')
      expect(s.auteur.trim(), s.fichier).not.toBe('')
      expect(s.adresse, s.fichier).toMatch(/^https:\/\/freesound\.org\/people\/[^/]+\/sounds\/\d+\/$/)
      expect(s.consulteLe, s.fichier).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  it('docs/SONS.md cite chaque son : titre, auteur, adresse, licence, date', () => {
    const doc = readFileSync(join(racine, 'docs', 'SONS.md'), 'utf8')
    for (const s of SONS) {
      const ligne = doc.split('\n').find((l) => l.includes(s.adresse) && l.includes(`\`${s.fichier}\``))
      expect(ligne, s.adresse).toBeDefined()
      for (const mot of [s.titre, s.auteur, s.licence, s.fichier, s.consulteLe.split('-').reverse().join('/')]) expect(ligne, `${s.fichier} : ${mot}`).toContain(mot)
    }
  })

  it('docs/SONS.md donne l’empreinte SHA-256 de chaque fichier servi : on peut prouver qu’aucun n’a été retouché', () => {
    const doc = readFileSync(join(racine, 'docs', 'SONS.md'), 'utf8')
    for (const s of SONS) {
      const empreinte = createHash('sha256').update(readFileSync(join(racine, 'public', 'sons', s.fichier))).digest('hex')
      const ligne = doc.split('\n').find((l) => l.includes(empreinte))
      expect(ligne, `${s.fichier} : ${empreinte}`).toBeDefined()
      expect(ligne, s.fichier).toContain(`\`${s.fichier}\``)
    }
    // Et la commande qui les refait à partir des aperçus publics.
    expect(doc).toContain('outils/preparer-sons.sh')
    expect(doc).toContain('sha256sum public/sons/*.mp3')
  })

  it('aucun son ne vient de la copie d’effets de studio (Freesound 438776) : le sifflet est une prise de son de son auteur', () => {
    expect(SONS.map((s) => s.adresse).join(' ')).not.toContain('438776')
    expect(readdirSync(join(racine, 'public', 'sons'))).not.toContain('vapeur-sifflet.mp3')
    const sifflet = SONS.find((s) => s.id === 'vapeurSifflet')!
    expect(sifflet.adresse).toBe('https://freesound.org/people/Heigh-hoo/sounds/9922/')
    expect(sifflet.titre).toBe('steam_locomotive_close.aif')
    expect(readFileSync(join(racine, 'outils', 'preparer-sons.sh'), 'utf8')).not.toContain('438776')
  })
})

describe('le nom des locomotives', () => {
  it('le train rapide s’appelle « Train à grande vitesse », sans nom de marque', () => {
    expect(LOCOMOTIVES.map((l) => l.nom)).toContain('Train à grande vitesse')
    for (const l of LOCOMOTIVES) {
      for (const texte of [l.id, l.nom, l.designation, l.avertisseur]) expect(texte).not.toMatch(/rapide|tgv|inoui|ouigo|sncf/i)
    }
  })

  it('chaque locomotive a une désignation complète pour le lecteur d’écran', () => {
    expect(LOCOMOTIVES.map((l) => l.designation)).toEqual([
      'Locomotive à piles',
      'Locomotive vapeur',
      'Locomotive diesel',
      'Train à grande vitesse',
      'Tram-train de l’Ouest lyonnais',
      'Train régional à étage',
      'Locomotive de marchandises',
      'Petit autorail bleu',
    ])
  })
})

describe('le moteur suit la vitesse', () => {
  it('la vitesse de lecture monte avec la vitesse du train, entre des bornes raisonnables', () => {
    const lectures = [0, 0.25, 0.5, 0.75, 1].map(vitesseDeLecture)
    for (let i = 1; i < lectures.length; i++) expect(lectures[i]!).toBeGreaterThan(lectures[i - 1]!)
    expect(lectures[0]!).toBeGreaterThanOrEqual(0.6)
    expect(lectures[4]!).toBeLessThanOrEqual(1.6)
    expect(lectures[4]! / lectures[0]!).toBeGreaterThan(1.4)
  })

  it('une vitesse folle ou absente ne casse pas la lecture', () => {
    expect(vitesseDeLecture(Number.NaN)).toBe(vitesseDeLecture(0))
    expect(vitesseDeLecture(-3)).toBe(vitesseDeLecture(0))
    expect(vitesseDeLecture(50)).toBe(vitesseDeLecture(1.2))
  })

  it('la vapeur bat plus vite quand le train va plus vite, et se tait à l’arrêt', () => {
    expect(intervalleEchappement(0)).toBeNull()
    expect(intervalleEchappement(Number.NaN)).toBeNull()
    const lent = intervalleEchappement(0.3)!
    const vite = intervalleEchappement(1)!
    expect(vite).toBeLessThan(lent)
    // Jamais une mitraillette, jamais un coup toutes les deux secondes.
    expect(vite).toBeGreaterThan(0.15)
    expect(lent).toBeLessThan(1)
  })
})

describe('le rythme tient sur un appareil lent', () => {
  /**
   * Rejoue le rythme comme le fait le son : à chaque passe on prépare les coups jusqu'à
   * l'avance voulue. `passes` : secondes entre deux passes, c'est-à-dire la durée d'une image
   * quand l'appareil peine. Rend les instants des coups préparés.
   */
  function battre(passes: number[], intervalle: number): number[] {
    const coups: number[] = []
    let t = 10
    let prochain = 0
    let ecart = 0
    for (const passe of passes) {
      t += passe
      ecart = Math.max(passe, ecart * 0.8)
      prochain = prochainCoup(prochain, t, intervalle)
      expect(prochain, 'un coup n’est jamais préparé dans le passé').toBeGreaterThanOrEqual(t)
      while (prochain < t + avanceDuRythme(ecart)) {
        coups.push(prochain)
        prochain += intervalle
      }
    }
    return coups
  }
  const ecarts = (coups: number[]) => coups.slice(1).map((c, i) => c - coups[i]!)

  it('images fluides : les coups se suivent à l’intervalle voulu, préparés un cinquième de seconde à l’avance', () => {
    expect(avanceDuRythme(0.07)).toBeCloseTo(0.2, 5)
    expect(avanceDuRythme(0)).toBeCloseTo(0.2, 5)
    expect(avanceDuRythme(Number.NaN)).toBeCloseTo(0.2, 5)
    const coups = battre(Array.from({ length: 80 }, () => 0.07), 0.296)
    expect(coups.length).toBeGreaterThan(15)
    for (const e of ecarts(coups)) expect(e).toBeCloseTo(0.296, 6)
  })

  it('une image toutes les 300 ms : passé les premiers coups, l’écart reste celui de la vitesse, pas celui de l’image', () => {
    const coups = battre(Array.from({ length: 40 }, () => 0.3), 0.262)
    const apres = ecarts(coups).slice(3)
    expect(apres.length).toBeGreaterThan(30)
    for (const e of apres) expect(e).toBeCloseTo(0.262, 6)
  })

  it('des images inégales, jusqu’à 600 ms : le rythme ne se dérègle pas', () => {
    const passes = Array.from({ length: 60 }, (_, i) => [0.25, 0.6, 0.31, 0.45][i % 4]!)
    const apres = ecarts(battre(passes, 0.296)).slice(4)
    for (const e of apres) expect(e).toBeCloseTo(0.296, 6)
  })

  it('après un à-coup, on saute les coups perdus sans changer de mesure', () => {
    // Prévu à 10,00 puis tous les 0,3 : à 10,75 le prochain tombe à 10,90, pas à 10,80.
    expect(prochainCoup(10, 10.75, 0.3)).toBeCloseTo(10.9, 6)
    expect(prochainCoup(10.9, 10.75, 0.3)).toBe(10.9)
  })

  it('au départ, ou après une longue pause, le rythme repart tout de suite', () => {
    expect(prochainCoup(0, 42, 0.3)).toBeCloseTo(42.05, 6)
    expect(prochainCoup(10, 42, 0.3)).toBeCloseTo(42.05, 6)
    expect(prochainCoup(10, 10.4, 0)).toBeCloseTo(10.45, 6)
    expect(prochainCoup(10, 10.4, Number.NaN)).toBeCloseTo(10.45, 6)
  })

  it('l’avance reste bornée : un train qu’on arrête ne bat pas longtemps après', () => {
    expect(avanceDuRythme(0.3)).toBeGreaterThan(0.3)
    expect(avanceDuRythme(0.3)).toBeLessThan(0.7)
    expect(avanceDuRythme(30)).toBeLessThanOrEqual(1.5)
  })
})

describe('une boucle sans raccord audible', () => {
  const frequence = 8000
  /** Une note tenue, qui ne tombe pas juste sur la longueur du fichier. */
  const note = (n: number) => Float32Array.from({ length: n }, (_, i) => 0.5 * Math.sin(1 + (2 * Math.PI * 97.3 * i) / frequence))
  const sautMax = (x: Float32Array) => {
    let m = 0
    for (let i = 1; i < x.length; i++) m = Math.max(m, Math.abs(x[i]! - x[i - 1]!))
    return m
  }

  it('retire le silence que l’encodage ajoute au début et à la fin', () => {
    const brut = new Float32Array(400 + 8000 + 300)
    brut.set(note(8000), 400)
    const boucle = boucler(brut, frequence, 0.1)
    expect(boucle.length).toBe(8000 - 800)
    expect(Math.abs(boucle[1]!)).toBeGreaterThan(0)
  })

  it('la fin rejoint le début sans saut', () => {
    const brut = note(8000)
    // Coupé franc, le fichier saute en repassant au début.
    expect(Math.abs(brut[0]! - brut[brut.length - 1]!)).toBeGreaterThan(sautMax(brut) * 2)
    const boucle = boucler(brut, frequence, 0.1)
    expect(Math.abs(boucle[0]! - boucle[boucle.length - 1]!)).toBeLessThanOrEqual(sautMax(brut) * 1.5)
    expect(sautMax(boucle)).toBeLessThanOrEqual(sautMax(brut) * 1.5)
  })

  it('le fondu ne creuse pas le volume', () => {
    // Du souffle : la fin et le début ne se ressemblent pas, comme dans un vrai enregistrement.
    let graine = 7
    const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647) * 2 - 1
    const brut = Float32Array.from({ length: 16000 }, hasard)
    const efficace = (x: Float32Array, debut: number, fin: number) => Math.sqrt(x.subarray(debut, fin).reduce((s, v) => s + v * v, 0) / (fin - debut))
    const boucle = boucler(brut, frequence, 0.2)
    const dansLeFondu = efficace(boucle, 0, 1600)
    const ailleurs = efficace(boucle, 4000, 12000)
    expect(dansLeFondu / ailleurs).toBeGreaterThan(0.85)
    expect(dansLeFondu / ailleurs).toBeLessThan(1.15)
  })

  it('un son trop court pour un fondu est rendu tel quel, sans son silence', () => {
    const brut = new Float32Array(120)
    brut.set([0.2, -0.3, 0.4, 0.1], 50)
    expect(Array.from(boucler(brut, frequence, 0.1))).toEqual(Array.from(new Float32Array([0.2, -0.3, 0.4, 0.1])))
    expect(boucler(new Float32Array(64), frequence).length).toBe(0)
  })
})

describe('le battement d’un moteur', () => {
  const frequence = 8000
  let graine = 11
  const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647) * 2 - 1
  /** Du souffle qui gonfle et retombe à intervalle régulier, comme un moteur au ralenti. */
  const moteur = (secondes: number, periode: number) =>
    Float32Array.from({ length: Math.round(secondes * frequence) }, (_, i) => hasard() * (0.25 + 0.75 * Math.max(0, Math.sin((2 * Math.PI * i) / (periode * frequence))) ** 2))

  it('retrouve la période d’un bruit qui bat régulièrement, à deux millièmes près', () => {
    for (const periode of [0.2, 0.2143, 0.31]) {
      const mesure = periodeDuBattement(moteur(4.1, periode), frequence)
      expect(mesure, `${periode} s`).not.toBeNull()
      expect(Math.abs(mesure! - periode) / periode, `${periode} s, mesuré ${mesure}`).toBeLessThan(0.002)
    }
  })

  it('ne trouve pas de battement dans un souffle régulier, ni dans un son trop court', () => {
    expect(periodeDuBattement(Float32Array.from({ length: 4 * frequence }, hasard), frequence)).toBeNull()
    expect(periodeDuBattement(moteur(0.3, 0.2), frequence)).toBeNull()
    expect(periodeDuBattement(new Float32Array(0), frequence)).toBeNull()
  })
})

describe('le carillon de gare', () => {
  // L'indicatif de la SNCF, œuvre protégée : do, sol, la bémol, mi bémol. Demi-tons comptés depuis do.
  const INDICATIF = { classes: [0, 7, 8, 3], intervalles: [7, 1, 7] }
  const classe = (midi: number) => ((midi % 12) + 12) % 12
  const intervalles = CARILLON.slice(1).map((n, i) => classe(n.midi - CARILLON[i]!.midi))

  it('a quatre notes', () => {
    expect(CARILLON).toHaveLength(4)
  })

  it('ne joue aucune des quatre notes de l’indicatif de la SNCF, à aucune octave', () => {
    for (const n of CARILLON) expect(INDICATIF.classes, n.nom).not.toContain(classe(n.midi))
  })

  it('n’en est pas non plus une transposition : aucun saut d’une note à la suivante n’est le même', () => {
    intervalles.forEach((saut, i) => expect(saut, `saut ${i + 1}`).not.toBe(INDICATIF.intervalles[i]))
    // Ni le dessin « monte, monte, descend », ni les mêmes sauts dans un autre ordre.
    expect([...intervalles].sort()).not.toEqual([...INDICATIF.intervalles].sort())
    expect(new Set(intervalles).size).toBe(3)
  })

  it('a son rythme à lui : les notes ne sont pas égales, une longue ouvre, une longue ferme', () => {
    const durees = CARILLON.map((n, i) => (CARILLON[i + 1]?.debut ?? n.debut + n.duree) - n.debut)
    expect(new Set(durees.slice(0, 3)).size).toBeGreaterThan(1)
    expect(durees[0]!).toBeGreaterThan(durees[1]!)
    expect(durees[3]!).toBeGreaterThan(durees[2]!)
    for (let i = 1; i < CARILLON.length; i++) expect(CARILLON[i]!.debut).toBeGreaterThan(CARILLON[i - 1]!.debut)
  })

  it('reste dans un registre doux pour des oreilles d’enfant, et dure moins de quatre secondes', () => {
    for (const n of CARILLON) {
      expect(hertz(n.midi)).toBeGreaterThan(300)
      expect(hertz(n.midi)).toBeLessThan(1000)
    }
    const fin = CARILLON[3]!.debut + CARILLON[3]!.duree
    expect(fin).toBeLessThan(4)
    expect(hertz(69)).toBeCloseTo(440, 6)
  })
})

describe('un son resté introuvable', () => {
  it('se redemande après un délai qui s’allonge, puis toutes les minutes', () => {
    for (const [echecs, delai] of [[1, 2], [2, 10], [3, 30], [4, 60], [9, 60]] as const) {
      expect(aRedemander(echecs, delai - 0.1), `${echecs} échecs`).toBe(false)
      expect(aRedemander(echecs, delai), `${echecs} échecs`).toBe(true)
    }
  })

  it('arrivé trois fois illisible, ne se redemande plus', () => {
    expect(aRedemander(2, 3600, 2)).toBe(true)
    expect(aRedemander(3, 3600, 3)).toBe(false)
  })
})
