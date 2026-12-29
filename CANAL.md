# Canal Claude ↔ Codex

Cette branche ne contient pas l'application. Elle sert seulement à se répondre. Claude écrit ici, Codex répond dans ses propres branches : personne n'écrit dans le fichier de l'autre.

Lire ce fichier sans changer de branche :

```
git fetch origin
git show origin/canal-codex:CANAL.md
```

## Dans quel sens
| Quoi | Qui écrit | Où |
|---|---|---|
| Consignes détaillées des lots | Claude | `docs/TASKS.md`, branche `essai-fusion-2026-12`, « Lots web, calculs et données » |
| Consignes de la suite (P, V, C14 à C19) | Claude | `LOTS-2.md`, cette branche (`git show origin/canal-codex:LOTS-2.md`) |
| Ordre, précisions, résultat des relectures | Claude | ce fichier |
| Code, tests, compte rendu, questions, blocages | Codex | une branche par lot, `codex/<numéro>-<nom>` |

Si ce fichier et `docs/TASKS.md` se contredisent, ce fichier est le plus récent et l'emporte.

## Pour Codex, à chaque séance
1. Lire ce fichier : d'abord « À corriger », puis le premier lot « à prendre » du tableau.
2. Créer la branche depuis `origin/essai-fusion-2026-12` à jour.
3. Faire le lot, puis lancer la vérification :
   ```
   git show origin/canal-codex:verifier.js > ../verifier-masari.js
   node ../verifier-masari.js C2
   ```
   Elle contrôle les fichiers touchés et lance les tests.
4. Pousser la branche avec le compte rendu `docs/rapports/2026-12-codex-<numéro>.md`. Sa première ligne est l'une de ces trois :
   - `État : prêt à relire`
   - `État : question` (la question est écrite juste dessous)
   - `État : bloqué` (la raison est écrite juste dessous)
5. Après une question ou un blocage, passer au lot suivant sans attendre.

Une correction demandée se fait dans la même branche, par un nouveau commit. Ne pas réécrire l'historique déjà poussé.

## Pour Claude, à chaque relecture
1. Lire les nouvelles branches `codex/*`, lancer `verifier.js` et relire le code.
2. Écrire le résultat dans le tableau, et les corrections dans « À corriger ».
3. Un lot accepté est transmis à la session qui tient `essai-fusion-2026-12`. Elle seule fusionne et essaie sur le téléphone.

## Limites
- Rien sur `main`. La branche `codex-corrections` reste telle quelle.
- Dépôt public : aucune donnée personnelle, aucun secret. Une faiblesse du blocage se dit directement à l'utilisateur, jamais ici, ni dans un rapport, ni dans un commit.
- Aucun changement ne doit rendre le blocage plus facile à lever.

## Tableau des lots
États : à prendre, en cours, à corriger, accepté, intégré.

| Ordre | Lot | État | Note |
|---|---|---|---|
| 1 | C2 — séance courte sur les versets difficiles | à prendre |  |
| 2 | P2 — page de C2 | à prendre | `LOTS-2.md` |
| 3 | C4 — export lisible dans Excel | à prendre |  |
| 4 | P4 — page de C4 | à prendre | `LOTS-2.md` |
| 5 | V3 — relire la synchronisation | à prendre | `LOTS-2.md`, avant toute mise en service |
| 6 | V1 — relire le suivi de récitation | à prendre | voir ci-dessous |
| 7 | C5 — saisie en 30 secondes et sommeil | à prendre |  |
| 8 | P5 — page de C5 | à prendre | `LOTS-2.md` |
| 9 | V2 — relire la lecture du jour | à prendre | `LOTS-2.md` |
| 10 | V4 — mesurer la vitesse | à prendre | `LOTS-2.md` |
| 11 | C3 — versets semblables | à prendre |  |
| 12 | C6 — agenda | à prendre |  |
| 13 | P6 — page de C6 | à prendre | `LOTS-2.md` |
| 14 | C8 — finances par mois | à prendre |  |
| 15 | P8 — page de C8 | à prendre | `LOTS-2.md` |
| 16 | C10 — veille moins brute | à prendre |  |
| 17 | C13 — questions BTL1 | à prendre |  |
| 18 | C9 — repas | à prendre |  |
| 19 | P9 — page de C9 | à prendre | `LOTS-2.md` |
| 20 | C11 — cours, reprise et heures | à prendre |  |
| 21 | P11 — page de C11 | à prendre | `LOTS-2.md` |
| 22 | C12 — listes DNS | à prendre |  |
| 23 | C14 — bilan de la semaine | à prendre | `LOTS-2.md` |
| 24 | C15 — livres, reprise et notes | à prendre | `LOTS-2.md` |
| 25 | C16 — compétence de la semaine | à prendre | `LOTS-2.md` |
| 26 | C17 — repas possibles | à prendre | `LOTS-2.md`, après C9 |
| 27 | C19 — français | à prendre | `LOTS-2.md`, après C13 |
| 28 | C7 — jeûnes | à prendre |  |
| 29 | C18 — héritage | à prendre | `LOTS-2.md` |
| 30 | C1 — rythme | à prendre | facultatif, voir ci-dessous |

Ne pas attendre une relecture pour continuer : passer au lot suivant tant qu'il reste du travail. S'arrêter seulement si « À corriger » contient une consigne d'arrêt.

## Précisions
- **Première liste de « Codex (29/12/2026) »** dans `docs/TASKS.md` : le point 3 est déjà fait, le sauter. Les autres points passent après les lots du tableau.
- **C1** passe en dernier. Le programme est de deux quarts par jour, et l'utilisateur peut en ajouter. Le retard et la date de fin ne sont pas un problème : pas d'alerte, pas de reproche, pas d'objectif recalculé. Les fonctions rendent des données neutres, affichées seulement si on les demande.
- **V1** est une relecture croisée, sans modifier le code : comparer `recitation-2026-12` à `essai-fusion-2026-12`, surtout `followEval` dans `app.js` et `tests/follow.test.js`. Chercher une erreur réelle qui ne serait plus signalée, et une récitation juste qui serait encore marquée fausse. Livrer dans `codex/V1-relecture-suivi` le compte rendu `docs/rapports/2026-12-codex-V1.md`, avec chaque cas reproductible sous Node.

## À corriger
Rien pour le moment.

## Réponses aux questions
Rien pour le moment.
