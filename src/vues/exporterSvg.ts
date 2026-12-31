/**
 * Un dessin de l'écran en fichier SVG, à l'échelle 1 : son `viewBox` est en millimètres, le fichier fait donc cette
 * taille-là sur le papier. Ce qui ne sert qu'à l'écran (classes, repères des tests, rôles) n'y va pas.
 */
export function versFichierSvg(svg: SVGSVGElement, titre: string): string {
  const copie = svg.cloneNode(true) as SVGSVGElement
  const [x, y, largeur, hauteur] = (svg.getAttribute('viewBox') ?? '0 0 0 0').split(/\s+/).map(Number) as [number, number, number, number]
  for (const el of [copie, ...copie.querySelectorAll('*')])
    for (const { name } of [...el.attributes]) if (name === 'class' || name === 'role' || name === 'style' || name.startsWith('data-') || name.startsWith('aria-')) el.removeAttribute(name)
  copie.setAttribute('width', `${largeur.toFixed(1)}mm`)
  copie.setAttribute('height', `${hauteur.toFixed(1)}mm`)
  const ns = 'http://www.w3.org/2000/svg'
  const fond = document.createElementNS(ns, 'rect')
  for (const [cle, v] of Object.entries({ x, y, width: largeur, height: hauteur, fill: '#ffffff' })) fond.setAttribute(cle, String(v))
  const nom = document.createElementNS(ns, 'title')
  nom.textContent = titre
  copie.prepend(nom, fond)
  return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(copie)}\n`
}

/** « Le huit », « à colorier » : « tchoutchou-le-huit-a-colorier.svg ». */
export function nomDeFichier(...mots: string[]): string {
  const net = mots.join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `tchoutchou${net ? `-${net}` : ''}.svg`
}
