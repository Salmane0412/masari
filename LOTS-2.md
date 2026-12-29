# Suite des lots pour Codex

Les règles de `docs/TASKS.md` (« Règles pour tous les lots ») et de `CANAL.md` restent valables. Cette suite ajoute quatre familles : les pages (P), de nouveaux calculs et contenus (C14 à C19), les corrections et mesures (Q), et les relectures (V).

## P — Pages des lots déjà faits
Codex écrit maintenant aussi la page de ses modules, dans un fichier `*ui.js` à part. Claude n'a plus qu'à ajouter la ligne `<script>`, l'entrée du cache et le lien de menu.

**Règles communes**
1. Branche `codex/P<n>-<nom>`, créée depuis la branche du lot C correspondant, sans attendre sa relecture.
2. Forme de `gymui.js` et `careerui.js` : fonction immédiate, `views.<nom> = () => html`, un seul écouteur avec son attribut `data-…` propre, `route()` après une modification.
3. Données dans `S.<nom>`, créées par la fonction `ensure` du module, puis `save()`. Une page ouverte sans rien modifier n'appelle pas `save()`.
4. Tout texte venu de l'utilisateur ou d'un fichier passe par `esc()`. Les liens doivent être en `http` ou `https`.
5. Arabe, droite à gauche, utilisable d'une main à 360 px de large, thèmes clair et sombre. Reprendre les classes existantes (`btn`, `row`, `note`, `field`, `kpis`, `chip`). Pas de nouvelle règle dans `style.css`.
6. Une page montre d'abord une seule action principale. Le reste est replié dans `<details class="more">`.
7. Test `tests/<nom>ui.test.js` sous Node avec un faux environnement minimal : page vide, page remplie, texte contenant `<script>` rendu inoffensif.
8. Dans « À brancher » : le nom de la page, le menu conseillé et les scripts à charger, dans l'ordre.

| Lot | Fichier | Page |
|---|---|---|
| P2 | `weakui.js` | `views.weak` : la séance courte, avec un bouton vers le verset dans le Mushaf et « réussi / raté » |
| P5 | `dailyui.js` | `views.daily` : coucher, lever, énergie et une note sur un seul écran, puis la semaine repliée |
| P6 | `icsui.js` | `views.agenda` : exporter les tâches, lire un fichier et montrer les événements avant tout ajout |
| P8 | `finstatsui.js` | `views.finstats` : barres par mois et par catégorie en SVG, valeurs aussi écrites en texte |
| P9 | `nutriui.js` | `views.nutri` : saisir une phrase, corriger les quantités, puis valider. Rien n'est ajouté sans validation |
| P11 | `coursesui.js` | `views.courses` : prochain épisode, reprise, heures de la semaine |

L'export, les quiz, la veille et les listes DNS ont déjà leur place : pas de page à écrire pour C4 (page `#/sync`), C10, C12 et C13.

## C14 — Bilan de la semaine
- **Fichiers** : `bilan.js`, `tests/bilan.test.js`.
- **À faire** : `week(state, start)` réunit, pour sept jours, la mémorisation, la révision, les séances de sport, les tâches finies et la saisie quotidienne. Rendre trois points réussis au plus, un seul point à améliorer et une question ouverte. Ton neutre : aucun reproche sur un retard ou un jour vide.
- **Tests** : semaine vide, domaine absent, semaine à cheval sur deux années.

## C15 — Livres : reprise, rythme et notes
- **Fichiers** : `reader.js`, `tests/reader.test.js`.
- **À faire** : pour un livre (nombre de pages, page courante, notes liées à une page), `log`, `resume`, `pace` et `searchNotes` (recherche arabe sans voyelles ni variantes d'alif). Statut du livre : acheté, prêté, domaine public, à acheter. Aucun fichier de livre dans le dépôt.
- **Tests** : retour en arrière, page hors limites, deux séances le même jour, note vide, recherche avec et sans voyelles.

## C16 — Compétence de la semaine
- **Fichiers** : `skills.js`, `library/skills.json`, `tests/skills.test.js`.
- **À faire** : 40 compétences utiles (réparations simples, vélo, cuisine, premiers secours, couture, administratif, communication), chacune avec durée, matériel, étapes courtes, critère de réussite et précaution si nécessaire. `pick(done, today)` propose la même pendant toute la semaine et évite celles déjà faites. Pour les gestes d'urgence, l'électricité et le gaz : renvoyer vers une formation ou un professionnel, avec une source officielle.
- **Tests** : même choix du dimanche au samedi, toutes faites, identifiants uniques.

## C17 — Repas possibles avec ce qu'il y a
- **Après C9. Fichiers** : `meals.js`, `library/meals.json`, `tests/meals.test.js`.
- **À faire** : 40 recettes simples et originales, sans porc ni alcool, avec quantités. `suggest(have, left, meals)` classe selon les ingrédients présents, ce qui manque et l'énergie restante si elle est connue. Dire toujours ce qui manque.
- **Tests** : frigo vide, allergène exclu, énergie inconnue, égalité stable.

## C18 — Héritage
- **Fichiers** : `mirath.js`, `tests/mirath.test.js`.
- **À faire** : parts fixes, `'awl`, `radd`, résidu, exclusions, dettes et legs dans la limite du tiers. Calcul en fractions exactes. Quand les écoles divergent, rendre chaque avis avec son nom, sans en choisir un. Tout cas non couvert rend une erreur claire, jamais un résultat approché. Texte affiché : outil d'aide, à confirmer auprès d'une personne compétente.
- **Tests** : au moins 40 cas tirés d'ouvrages cités dans le compte rendu. Un cas sans source n'est pas gardé.

## C19 — Français : dictées et questions
- **Fichiers** : `library/francais-1.json`, `library/courses.json`, `tests/library.test.js`.
- **À faire** : 60 questions originales (accords, homophones, ponctuation, vocabulaire professionnel) au format des paquets existants, avec explication. Le contrôle de C13 s'applique.
- **Après C13**, dans une branche créée depuis celle de C13, car les deux touchent `library/courses.json`.

## Q — Corrections et mesures
Q1 et Q2 modifient un fichier existant : c'est une exception, limitée aux fichiers cités.

- **Q1 — Saisie rapide des tâches.** Fichiers : `tasks.js`, `tests/tasks.test.js`. `parseQuick` accepte aujourd'hui « 25:99 » et « 45/13 ». Un nombre impossible doit rester dans le titre, sans date ni heure. Tester 23:59, 24:00, le 29/02 hors année bissextile et le 31/04.
- **Q2 — Une seule flèche de retour.** Fichiers : `finui.js`, `tests/finui.test.js`. Les sous-pages des finances montrent deux flèches. Garder celle du haut (page précédente), retirer celle de `head()`. Chaque sous-page garde un chemin vers `#/fin`.
- **Q3 — Essai avec deux ans de données.** Fichier : `tests/charge.pw.js`. Données inventées : 730 jours de prières, 3 000 opérations, 1 500 tâches, 300 séances, 500 fawa'id. Mesurer chaque page avec le processeur ralenti 6 fois, la taille de `masari.v1` et le temps de `save()`. Signaler toute page au-dessus de 300 ms. Ne rien corriger.
- **Q4 — Contraste et boutons sans nom.** Fichier : `tests/acces.pw.js`. Sur chaque page, thèmes clair et sombre : contraste sous 4,5:1, bouton sans nom lisible, zone d'appui sous 40 px. Rendre une liste, sans rien corriger.

Q3 et Q4 demandent Playwright. S'il n'est pas disponible, écrire `État : bloqué` et passer au lot suivant : ne pas livrer de mesure supposée.

## Précisions venues de la vérification du 29/12
- **C5 et P5** : prière, sport et hifz déjà notés dans l'application s'affichent tout seuls. L'utilisateur ajoute seulement le sommeil, l'énergie et une note facultative.
- **P8** : montrer d'abord trois mois comparés, le graphique ensuite.
- **C9 et P9** : prévoir une liste de repas habituels, ajoutés en un appui. Le texte vient après.
- **C11 et C15** : rendre une même forme `{ id, kind, title, position, total, last }`, pour une seule liste « reprendre où j'en étais ».

## V — Relectures sans modifier le code
Même forme que V1 : un compte rendu `docs/rapports/2026-12-codex-V<n>.md`, avec les cas reproductibles sous Node, du plus grave au moins grave. « Rien trouvé » est une réponse valable.

| Lot | Branche à lire | À chercher |
|---|---|---|
| V2 | `origin/essai-fusion-2026-12` | `wird.js` et `wirdui.js` : bornes de versets, passage de sourate, jour sans lecture, dernière semaine, position modifiée à la main |
| V3 | `origin/essai-fusion-2026-12` | `merge.js` et `sync.js` : une modification perdue, un élément supprimé qui revient, horloges différentes, envoi coupé, ancien format, appareil vide qui écrase un appareil plein |
| V5 | `origin/multi-ecrans-2026-12` (à partir de `0b6cb33`) | `tabHear`, `tabTake` et `syncWrite` dans `sync.js`, puis les trois cas de V3 : ils doivent maintenant passer. Chercher aussi un ajout perdu entre deux ou trois fenêtres, une fenêtre fermée ou rechargée pendant un envoi, un stockage plein, un message reçu deux fois ou dans le désordre, et toute écriture de `masari.v1` en dehors de `save()` et `syncWrite()` |

Pour V5, créer la branche `codex/V5-relecture-sync-2` depuis `origin/multi-ecrans-2026-12`, puis vérifier avec `node ../verifier-masari.js V5 origin/multi-ecrans-2026-12`. Rejouer chaque défaut trouvé sous Node.

**V6** — Lire `origin/multi-ecrans-2026-12` à partir de `c932c8a`. Branche `codex/V6-relecture-sync-3`, créée depuis `origin/multi-ecrans-2026-12` ; vérifier avec `node ../verifier-masari.js V6 origin/multi-ecrans-2026-12`. Deux changements à éprouver :
- chaque fenêtre a son propre compteur de versions : ordre inversé, version déjà contenue dans une autre, trois fenêtres, fenêtre dupliquée ou rechargée qui reprend le même identifiant, ancienne donnée sans compteur, taille du compteur après des centaines d'ouvertures ;
- si le stockage est plein, le travail est gardé dans IndexedDB : reprise après rechargement, copie de secours plus ancienne que le stockage, reprise faite deux fois, IndexedDB aussi indisponible, fermeture au milieu de l'écriture, remise à zéro voulue par l'utilisateur.

Rejouer aussi les cas de V3 et de V5. Si Playwright est disponible, ouvrir deux vraies fenêtres du même contexte et bloquer l'une pendant 1,5 s : deux ajouts de 1 à un compteur doivent donner 2 partout.

**V7** — Lire `sync.js` dans `origin/multi-ecrans-2026-12` à partir de `97dfc83`. Branche `codex/V7-relecture-sync-4`, créée depuis `origin/multi-ecrans-2026-12` ; vérifier avec `node ../verifier-masari.js V7 origin/multi-ecrans-2026-12`. Trois changements à éprouver :
- **une ancienne version ouverte à côté** (`tabWho`, `tabAt`, `tabHash`) : elle est comptée comme une seule fenêtre, avec `updatedAt` pour compteur. Essayer deux anciennes fenêtres en même temps, une ancienne fenêtre qui a chargé des données avec `_vv` puis les réécrit, deux écritures avec le même `updatedAt`, une horloge reculée, un changement de jour, des écritures reçues dans le désordre, deux nouvelles fenêtres qui reçoivent la même écriture ancienne, et plus de 12 versions, au-delà de ce que garde `tab.hist` ;
- **une copie de secours par fenêtre** (clés `u:…`, `debts`, `tabSweep`) : trois fenêtres avec le stockage plein, fermeture puis reprise, reprise par deux fenêtres à la fois, copie encore utile effacée par une autre fenêtre, copie déjà écrite et reprise deux fois, ancienne clé `unsaved` déjà présente ;
- **la remise à zéro** (`syncReset`, `z`) : autre fenêtre ouverte avec un travail non enregistré, copie de secours arrivée après, ancienne version encore ouverte, remise à zéro dans deux fenêtres, données saisies juste après, puis synchronisation avec un second appareil.

Dans chaque cas, vérifier trois choses : aucun ajout perdu, aucun compteur gonflé, aucun élément supprimé qui revient. Rejouer les cas de V3, V5 et V6 : les trois écarts de V6 doivent avoir disparu. Pour l'ancienne version, prendre le vrai code de `origin/main` et l'ouvrir dans le même contexte Chromium que la nouvelle, si Playwright est disponible. Classer chaque écart : perte de données, compteur faux, ou gêne sans perte.
