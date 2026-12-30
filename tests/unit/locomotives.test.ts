import { describe, expect, it } from 'vitest'
import { locomotive, LOCOMOTIVES, MODELE_DEFAUT } from '../../src/domaine/locomotives'
import { NIVEAUX } from '../../src/domaine/relief'

const canaux = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const ecart = (a: string, b: string) => Math.max(...canaux(a).map((v, k) => Math.abs(v - canaux(b)[k]!)))

describe('teintes des locomotives', () => {
  // La légende des hauteurs : bois au sol, orange en pente, rouge tout en haut, bleu des piliers.
  const legende = { ...Object.fromEntries(Object.entries(NIVEAUX).map(([k, v]) => [k, v.couleur])), pilier: '#2a5fb0' }

  it('aucune locomotive, aucun wagon ne reprend une couleur de la légende des hauteurs', () => {
    for (const l of LOCOMOTIVES) {
      for (const [partie, teinte] of [['caisse', l.caisse], ['toit', l.toit], ['wagon 1', l.wagons[0]], ['wagon 2', l.wagons[1]]] as const) {
        for (const [niveau, couleur] of Object.entries(legende)) {
          // Seule exception, demandée par le propriétaire : l'orange du train à grande vitesse de la première
          // génération. Aucun orange franc ne s'écarte de 64 à la fois de la pente et du haut ; il en reste
          // tout de même à 52, plus rouge que la pente et plus vif que le rouge.
          const mini = teinte === '#ff6600' && l.id === 'grandeVitesse' ? 52 : 64
          expect(ecart(teinte, couleur), `${l.nom}, ${partie} ${teinte} contre « ${niveau} » ${couleur}`).toBeGreaterThanOrEqual(mini)
        }
      }
    }
  })

  it('les huit trains se distinguent par leur caisse', () => {
    LOCOMOTIVES.forEach((a, i) => LOCOMOTIVES.slice(i + 1).forEach((b) => expect(ecart(a.caisse, b.caisse), `${a.nom} / ${b.nom}`).toBeGreaterThanOrEqual(64)))
  })
})

describe('trains inspirés de vrais trains', () => {
  it('huit trains au choix : les quatre du début, puis le tram-train et les trois autres', () => {
    expect(LOCOMOTIVES.map((l) => l.id)).toEqual(['electrique', 'vapeur', 'diesel', 'grandeVitesse', 'tramtrain', 'regional', 'marchandises', 'autorail'])
    expect(MODELE_DEFAUT).toBe('electrique')
  })

  it('chacun a son nom entier, et un nom court qui en fait partie', () => {
    expect(['tramtrain', 'regional', 'marchandises', 'autorail'].map((id) => locomotive(id).designation)).toEqual([
      'Tram-train de l’Ouest lyonnais',
      'Train régional à étage',
      'Locomotive de marchandises',
      'Petit autorail bleu',
    ])
    // Le lecteur d'écran dit le nom entier ; ce qu'on lit sur le bouton doit s'y retrouver.
    for (const l of LOCOMOTIVES) {
      expect(l.designation.toLowerCase(), l.id).toContain(l.nom.toLowerCase())
      // Un mot ne se coupe pas : aucun ne dépasse les douze lettres de « Marchandises ». Un nom de
      // plusieurs mots passe à la ligne dans son bouton, sur trois lignes au plus.
      for (const mot of l.nom.split(' ')) expect(mot.length, `« ${mot} » tient sur un bouton`).toBeLessThanOrEqual(12)
      expect(l.nom.length, `${l.nom} tient sur trois lignes`).toBeLessThanOrEqual(22)
    }
    expect(locomotive('electrique').designation).toBe('Locomotive à piles')
    expect(new Set(LOCOMOTIVES.map((l) => l.designation)).size).toBe(8)
  })

  it('chaque train a sa vitesse la plus grande, en kilomètres à l’heure', () => {
    for (const l of LOCOMOTIVES) {
      expect(Number.isInteger(l.vitesseMax), l.id).toBe(true)
      expect(l.vitesseMax, l.id).toBeGreaterThan(0)
    }
    const max = (id: string) => locomotive(id).vitesseMax
    expect([max('tramtrain'), max('regional'), max('marchandises'), max('autorail')]).toEqual([100, 160, 140, 140])
    // Le tram-train est le moins rapide des trains inspirés, le train à grande vitesse reste le plus rapide de tous.
    expect(Math.max(...LOCOMOTIVES.map((l) => l.vitesseMax))).toBe(max('grandeVitesse'))
  })

  it('le tram-train a quatre caisses et une cloche, l’autorail roule seul', () => {
    expect(locomotive('tramtrain').voitures).toBe(3)
    expect(locomotive('tramtrain').avertisseur).toBe('Cloche')
    expect(locomotive('autorail').voitures).toBe(0)
    for (const id of ['electrique', 'vapeur', 'diesel', 'grandeVitesse', 'regional', 'marchandises']) expect(locomotive(id).voitures, id).toBe(2)
    expect(LOCOMOTIVES.filter((l) => l.fumee).map((l) => l.id)).toEqual(['vapeur'])
  })

  it('deux trains qui ne sonnent pas pareil n’ont pas le même avertisseur', () => {
    expect(new Set(LOCOMOTIVES.map((l) => l.avertisseur)).size).toBe(LOCOMOTIVES.length)
  })

  it('aucun nom de marque dans ce qui s’affiche ou se dit', () => {
    for (const l of LOCOMOTIVES) {
      for (const texte of [l.nom, l.designation, l.avertisseur]) {
        // Sans les accents : « Régiolis » se lit « regiolis ».
        expect(texte.normalize('NFD').replace(/\p{M}/gu, ''), l.id).not.toMatch(/sncf|tgv|inoui|ouigo|\bter\b|citadis|dualis|regio(?!n)|alstom/i)
      }
    }
  })

  it('un modèle inconnu ou effacé rend la locomotive à piles', () => {
    expect(locomotive('tramtrain').id).toBe('tramtrain')
    expect(locomotive('inconnu').id).toBe('electrique')
    expect(locomotive(null).id).toBe('electrique')
  })
})

it('un train inconnu donne le train par défaut, où qu’il soit dans la liste', () => {
  LOCOMOTIVES.reverse()
  try {
    expect(locomotive('fusee').id).toBe(MODELE_DEFAUT)
  } finally {
    LOCOMOTIVES.reverse()
  }
})
