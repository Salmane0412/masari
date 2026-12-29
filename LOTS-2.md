# Suite des lots pour Codex

Les règles de `docs/TASKS.md` (« Règles pour tous les lots ») et de `CANAL.md` restent valables. Cette suite ajoute trois familles : les pages (P), de nouveaux calculs et contenus (C14 à C19), et les relectures (V).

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
| P4 | `exportui.js` | `views.export` : choix des domaines, puis `download()` pour chaque fichier |
| P5 | `dailyui.js` | `views.daily` : coucher, lever, énergie et une note sur un seul écran, puis la semaine repliée |
| P6 | `icsui.js` | `views.agenda` : exporter les tâches, lire un fichier et montrer les événements avant tout ajout |
| P8 | `finstatsui.js` | `views.finstats` : barres par mois et par catégorie en SVG, valeurs aussi écrites en texte |
| P9 | `nutriui.js` | `views.nutri` : saisir une phrase, corriger les quantités, puis valider. Rien n'est ajouté sans validation |
| P11 | `coursesui.js` | `views.courses` : prochain épisode, reprise, heures de la semaine |

Les quiz, la veille et les listes DNS ont déjà leur place : pas de page à écrire pour C10, C12 et C13.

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

## V — Relectures sans modifier le code
Même forme que V1 : un compte rendu `docs/rapports/2026-12-codex-V<n>.md`, avec les cas reproductibles sous Node, du plus grave au moins grave. « Rien trouvé » est une réponse valable.

| Lot | Branche à lire | À chercher |
|---|---|---|
| V2 | `origin/accueil-simple` | `wird.js` et `wirdui.js` : bornes de versets, passage de sourate, jour sans lecture, dernière semaine, position modifiée à la main |
| V3 | `origin/multi-ecrans-2026-12` | `merge.js` et `sync.js` : une modification perdue, un élément supprimé qui revient, horloges différentes, envoi coupé, ancien format, appareil vide qui écrase un appareil plein |
| V4 | `origin/essai-fusion-2026-12` | Vitesse : ce qui est calculé plusieurs fois à l'ouverture, enregistré trop souvent, ou chargé sans servir. Donner une mesure avant de proposer |
