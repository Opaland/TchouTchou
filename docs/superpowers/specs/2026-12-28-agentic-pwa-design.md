# Assistant agentic, agents/skills et mise à jour de la PWA

Demande du propriétaire (28/12/2026) : ajouter de l'« agentic » au projet,
avec des agents et des skills ; vérifier la distribution en PWA ; recharger
l'application quand il y a du nouveau. Choix laissés à l'assistant.

## Audit

| Constat | Preuve | Suite |
|---|---|---|
| La seule IA est le comptage par photo : un appel, sans outil | `src/ia/analyse.ts` | Un agent qui cherche des circuits avec le solveur |
| `autoUpdate` recharge la page tout seul : des photos ou un montage en cours peuvent se perdre | issue 472, `register.js` de vite-plugin-pwa | Mode `prompt` : un bandeau, un bouton |
| Une application installée laissée ouverte ne cherche jamais de mise à jour | aucun appel à `update()` | Au retour au premier plan et chaque heure |
| Rien ne dit ce qui a changé après une mise à jour | — | Carte « Quoi de neuf », une fois |
| Le service worker n'a aucun parcours (`serviceWorkers: 'block'`) | `playwright.config.ts` | `tests/e2e/mise-a-jour.spec.ts` |
| Fragments `node.browser-*` préchargés contre l'intention | issue 138 | `globIgnores` |
| Précache d'environ 3,6 Mo, dont le jeu | issue 548 | Laissé : c'est le prix du jeu hors ligne |
| Les enregistrements de sons ne sont pas préchargés | `globPatterns` | Laissé : repli sur les sons fabriqués |
| Manifeste, icônes 192/512/découpe/180 | `installation.spec.ts` vert | Rien |

## L'assistant

« Demander à Claude », sur l'écran Idées : le parent écrit son envie. Claude
dispose d'un seul outil, `chercher_circuits`, qui appelle le solveur de
l'application. Il ne peut recommander que des circuits que le solveur a rendus
pendant la conversation : un identifiant inconnu est écarté.

Approches pesées :

1. **Boucle d'outils dans le navigateur, avec la clé du parent** (retenue) :
   pas de serveur, même modèle de confiance que le comptage par photo.
2. Un seul appel qui traduit la phrase en filtres « Je veux… » : moins cher,
   mais Claude ne voit pas les résultats et ne peut pas corriger sa recherche.
3. Serveur ou Managed Agents : écarté, le site est statique.

Bornes : 4 requêtes au plus par envie, aucune relance automatique, code des
grands avant l'envoi, ce qui part est dit (rails, mesures, phrase).

## Mise à jour

`registerType: 'prompt'`. Le bandeau n'apparaît que sur les onglets, jamais au
milieu d'un montage ou du jeu, et attend la fin d'un comptage ou d'une
recherche. Un autre onglet qui met à jour ne recharge pas celui-ci.

Passage depuis la 1.0.0 : ses pages ouvertes ne savent pas demander
l'activation ; la nouvelle version arrive une fois l'application fermée partout.

## Agents et skills (développement)

Skills `verifier-pwa`, `audit-lot`, `release` ; agents `pwa` et `gardien-ia`.
