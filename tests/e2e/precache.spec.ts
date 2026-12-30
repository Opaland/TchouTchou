import { expect, test } from '@playwright/test'

// Ce que chaque téléphone télécharge d'avance pour marcher sans réseau : tout ce qui sert, rien d'autre.
test('l’application se télécharge d’avance en entier, sans fichier vide ni inutile', async ({ request }, info) => {
  test.skip(info.project.name !== 'ordinateur', 'Aucun écran : une fois suffit.')
  const service = await (await request.get('sw.js')).text()
  const fichiers = [...service.matchAll(/url:"([^"]+)"/g)].map((m) => m[1]!)
  // Ce qu'il faut sans réseau : la page, son écriture, le relief, le jeu et son moteur, la recherche.
  for (const utile of [/^index\.html$/, /-latin-wght/, /-latin-ext-wght/, /\/Vue3D-/, /\/Jeu-.*\.js/, /\/voie-/, /\/solveur\.worker-/, /\/atelier\.worker-/])
    expect(fichiers.some((f) => utile.test(f)), String(utile)).toBe(true)
  // Le client du comptage par photo, deux alphabets que l'application n'écrit pas, des lecteurs d'images jamais appelés.
  expect(fichiers.filter((f) => /analyse-|node\.browser-|devanagari|vietnamese|TextureLoader-/.test(f))).toEqual([])
  const vides: string[] = []
  for (const f of fichiers) {
    const reponse = await request.get(f)
    expect(reponse.ok(), f).toBe(true)
    if ((await reponse.body()).length === 0) vides.push(f)
  }
  expect(vides).toEqual([])
})
