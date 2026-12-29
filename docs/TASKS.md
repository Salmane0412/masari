# Consignes en cours (mis à jour par le chef d'orchestre)

## Testeur (session locale) — plan mis à jour le 14/11 (après le premier rapport)
Contexte : l'émulateur est abandonné (7,4 Go requis, 4 Go libres, pas d'accélération matérielle). On teste sur le VRAI téléphone Android de l'utilisateur, branché en USB, débogage USB activé.
1. `adb devices` : vérifier que le téléphone est vu et autorisé. Sinon, dire à l'utilisateur quoi faire sur l'écran du téléphone (accepter « Autoriser le débogage USB »).
2. Installer l'APK de la release « apk » avec `adb install -r`, lancer l'application (package `app.masari.lock`), prendre des captures (`adb exec-out screencap -p`) et les relire. Vérifier que l'application charge la dernière version du site (service worker `masari-v37`).
3. Test d'écoute réelle : jouer sur les haut-parleurs du PC des fichiers Al-Husary d'everyayah (ex. https://everyayah.com/data/Husary_128kbps/067001.mp3 pour 67:1), le téléphone écoute avec son micro, dans la séance de lecture de l'unité 224 (Al-Mulk). Rejouer ensuite les cas de `tests/follow-replay.pw.js` et noter ce qui marche ou échoue (départ au milieu, répétition, basmala, erreur volontaire). Faire la même chose avec l'examen 🎓.
4. Mesurer le PC (CPU, RAM, GPU, espace libre) et tester un petit modèle de reconnaissance coranique local sur le même audio (précision, temps).
5. Écrire le rapport dans `docs/rapports/` (ce qui a été testé réellement / en simulation, mesures, ce qui demande une action de l'utilisateur).

## Données du mushaf (session locale)
1. Télécharger depuis qul.tarteel.ai : texte Madani avec waqf, horodatages Al-Husary, morphologie ; lire les licences ; convertir en JSON compact.

## Blocage Android (revue)
1. Auditer la fiabilité du blocage (arrêt du service, économiseur de batterie, autres profils, navigateurs, DNS, changement d'heure, désinstallation). Rapport privé.

## Chef d'orchestre
1. Synchronisation automatique par QR code (besoin : jeton GitHub créé par l'utilisateur).
2. Mini-livre interactif des makhârij (17 schémas + vidéos intégrées).

## Testeur — tournée complète sur le vrai téléphone (v41, 14/11 soir)
Pour chaque point : tester réellement (adb + WebView), noter OK/KO et la preuve (capture, log) dans `docs/rapports/<date>-testeur-tournee.md` sur la branche `testeur`. Ne pas toucher à `app.js`.
1. Rotation : après l'installation de l'APK reconstruit (configChanges), faire tourner le téléphone (portrait/paysage) pendant une session de suivi : la page, la position et l'écoute doivent rester. Tester aussi retour depuis une autre appli.
2. Panneau d'erreurs : pendant le suivi, le panneau (`#rec-out`) doit rester en bas sans cacher le verset ; vérifier en portrait et en paysage, thème clair et sombre.
3. Suivi : rejouer `substitution2.wav` (البصر→النظر) et la récitation avec « والعيش » : attendu = les deux signalées. Noter les fausses alertes.
4. Arrêt « قف » : vérifier qu'il ne coupe pas une récitation juste (cas « رضيع البصر » du rapport v40).
5. Pages et fonctions : parcourir chaque écran de l'app (accueil, séance, mushaf, examen 🎓, quiz, paramètres, santé, prières, tâches), relever erreurs console (`DIAG`), éléments coupés, boutons morts, textes mal alignés (RTL).
6. Blocage : vérifier que le blocage tient après redémarrage du téléphone et après fermeture forcée de l'app (sans proposer de contournement).
7. Espace disque et performances : temps de démarrage, mémoire, batterie sur 10 min de suivi.

## Testeur — lot 2 : exploration fonctionnelle et audits (même méthode, rapport séparé)
A. Chaque fonction de l'app, de bout en bout, comme un vrai utilisateur (créer, modifier, supprimer, recharger, hors ligne) : prières, tâches, santé, finances, études, suivi, examen 🎓, 🔊 test vocal (doit annoncer les premiers mots de l'aya, pas un numéro), mushaf, sauvegarde/export. Lister les bugs avec preuve.
B. Accessibilité et confort : tailles de texte, contraste, mode sombre, une main, rotation, clavier à l'écran qui cache un champ.
C. Données du mushaf : télécharger (internet libre sur le PC) le texte Tanzil Uthmani avec marques de pause (waqf) dans `C:\masari-data\qul\`, écrire un script qui l'aligne mot à mot avec `data.js` et mesure les écarts. Ne rien publier dans le dépôt public avant validation du chef.
D. Horodatage mot par mot : si l'utilisateur a créé un compte QUL, récupérer la récitation avec segments d'Al-Husary ; sinon proposer une alternative libre (mesurer les durées par alignement forcé avec le modèle Coran local).
E. Makharij : vérifier que les vidéos YouTube s'intègrent en iframe dans la WebView Android (lecture, plein écran, rotation).
F. Idées : proposer au chef 10 améliorations concrètes, classées par valeur pour le hifz et coût, avec ce qui a été réellement observé.

## Codex (29/12/2026)
Base de travail : la branche `essai-fusion-2026-12`, qui réunit `testeur-2026-12` et `codex-corrections`. `codex-corrections` n'a pas été modifiée. Ne rien pousser sur `main`.

Corrigé pendant la fusion, à reprendre si `codex-corrections` continue seule :
1. `WakeService.kt` : l'appel à `MediaPlayer.create` ne compilait pas (il manque l'argument `SurfaceHolder`, `null` ici).
2. `Alarms.wakeConfig` : la page envoie `on: true/false`. `optInt("on") == 1` ne programmait donc jamais le réveil.
3. `Store.clockCheck` : tout redémarrage, et tout écart de plus de 2 s, comptait comme un incident. Avec l'heure automatique, un redémarrage simple et une correction de moins d'une minute sont maintenant admis, et les délais gardent le temps qui leur restait. Avec l'heure manuelle, rien n'est assoupli.
4. `WakeService` : Moto Actions met le volume d'alarme à 0 à la prise en main ; le service le remet.

À faire, sans compiler Android (le PC de test compile et essaie sur le téléphone) :
1. Relire `Store.afterReboot` et chercher un cas où un délai serait raccourci.
2. Proposer une règle pour un voyage : un changement automatique de fuseau ferme aujourd'hui les exceptions et vide les budgets pendant 24 h.
3. `BlockerService.block` : l'écran d'accueil peut passer après l'écran d'explication, qui reste alors caché. Proposer un ordre sûr.
4. `WakeService` : si la sonnerie par défaut est absente ou illisible, le réveil est muet. Prévoir une sonnerie de secours.
5. Préparer, sans les appliquer, les trois points « soumis à décision » de `docs/rapports/2026-12-codex-corrections.md`.

### Lots web, calculs et données (ajout du 29/12/2026, soir)

Ces lots complètent la liste ci-dessus, ils ne la remplacent pas. Ils ne demandent ni téléphone ni compilation Android. Les prendre dans l'ordre, un par un. Chaque lot est utilisable seul.

#### Règles pour tous les lots
1. **Branche** : une par lot, `codex/<numéro>-<nom>`, créée depuis `essai-fusion-2026-12` à jour. Ne rien pousser sur `main` ni directement sur `essai-fusion-2026-12`.
2. **Fichiers** : créer ou modifier seulement ceux du lot. Plusieurs sessions Claude travaillent en même temps sur les autres.
   - Ne pas toucher : `app.js`, `index.html`, `style.css`, `sw.js`, `manifest.webmanifest`, `data.js`, `waqf.js`, `tajweed.js`, `prog.js`, `hifzui.js`, `locate.js`, `phoneui.js`, `extension/`, `android/`, `docs/TASKS.md`.
   - Si un lot semble demander un de ces fichiers, l'écrire dans le compte rendu au lieu de le modifier.
3. **Forme des modules** : JavaScript sans dépendance, comme `fin.js` ou `tasks.js` (`module.exports` sous Node, objet global dans le navigateur). Fonctions pures : pas de DOM, pas de `localStorage`, pas de réseau. La date du jour est toujours un paramètre `today` (`AAAA-MM-JJ`), jamais lue dans le module. Ne jamais modifier l'objet reçu, sauf si le lot le dit.
4. **Textes** : ce que voit l'utilisateur est en arabe, avec des chiffres latins comme dans le reste de l'application. Les commentaires peuvent être en français.
5. **Donnée absente** : elle vaut `null`, jamais 0. Une moyenne sans donnée vaut `null`.
6. **Tests** : `tests/<nom>.test.js`, qui sort en erreur si un cas échoue. Données inventées seulement. Lancer aussi toute la boucle `tests/*.test.js` une fois avant de pousser.
7. **Dépôt public** : aucune donnée personnelle, aucun secret, aucun texte ou jeu de données protégé. Vérifier et citer la licence de toute donnée importée. Une faiblesse du blocage ne s'écrit ni ici, ni dans un rapport, ni dans un message de commit : la donner directement à l'utilisateur dans la réponse. Cela vaut aussi pour les cinq points de relecture ci-dessus.
8. **Compte rendu** : `docs/rapports/2026-12-codex-<numéro>.md`, une page au plus : fonctions exposées avec un exemple d'appel, ce qui a été testé, ce qui ne l'a pas été, et une partie « À brancher » pour Claude, qui relie le module à l'interface.

#### C1 — Date de fin selon le rythme réel, et rattrapage
- **Fichiers** : `pace.js`, `tests/pace.test.js`.
- **Pourquoi** : `PROG.simulate` suppose que le programme officiel sera suivi. Il manque la date de fin au rythme vraiment tenu.
- **À faire** :
  - `realPace(P, today, days)` : quarts validés par semaine sur les `days` derniers jours, d'après les dates de `P.done` et de `P.extra`. Rendre `null` s'il y a moins de 7 jours d'historique.
  - `finishDate(P, today, days)` : date de fin à ce rythme, ou `null` si le rythme est nul ou inconnu.
  - `catchUp(P, today, perDay)` : étale les quarts en retard à raison de `perDay` par jour, sans retirer ceux du jour. Rend la liste par date et la date où le retard est fini.
- **Tests** : aucun historique, retard de 1 et de 80 quarts, tout terminé, passage d'année, mémorisation ajoutée par nombre (`extra`), même quart jamais compté deux fois.
- **Fini quand** : le module lit la structure de `PROG.blank()` sans modifier `prog.js`.

#### C2 — Séance courte sur les versets qui posent problème
- **Fichiers** : `weak.js`, `tests/weak.test.js`.
- **À faire** : à partir de `errors = { [indice]: { n, ok, last } }`, `rank(errors, today)` classe les versets par nombre d'erreurs, erreurs récentes d'abord, puis réussites. `session(errors, today, max)` choisit au plus `max` versets, regroupe ceux qui se suivent et évite de reproposer un verset réussi le jour même. Chaque choix donne sa raison en une courte phrase arabe.
- **Tests** : liste vide, verset réussi plusieurs fois qui sort de la liste, égalités stables, date absente, `max` à 0 et à 1.
- **Fini quand** : le même appel rend toujours le même résultat.

#### C3 — Versets semblables avec le mot qui change
- **Fichiers** : `mutash.js`, `tests/mutash.test.js`. Lire `data.js` sans le modifier.
- **À faire** : `build(ayas)` groupe les versets au début, au milieu ou à la fin très proche, au-delà des trois premiers mots déjà utilisés par le quiz. `diff(a, b)` rend les positions des mots communs et des mots différents, pour les colorer. `forRange(g1, g2)` rend les groupes utiles à une plage.
- **Tests** : les versets 2 et 3 de la sourate 67 (« الذي خلق »), un verset répété à l'identique, un verset sans semblable. Donner le nombre de groupes et le temps de calcul sur tout le corpus.
- **Fini quand** : la construction complète prend moins de 2 s sous Node. Le texte affiché vient de `data.js`, jamais d'une version normalisée.

#### C4 — Export lisible dans Excel
- **Fichiers** : `exporter.js`, `tests/exporter.test.js`.
- **À faire** : `toCSV(rows, columns)`, puis une fonction par domaine : séances de sport (`S.gym.logs`), poids (`S.health.weights`), opérations de finances (`FIN`), tâches (`TASKS`), avancement du programme (`PROG`). `bundle(state)` rend la liste des fichiers `{ name, type, text }`. UTF-8 avec BOM et séparateur au choix (`;` par défaut).
- **Sécurité** : une cellule de texte qui commence par `=`, `+`, `-`, `@`, une tabulation ou un retour chariot ne doit pas être exécutée par Excel. Les nombres négatifs restent des nombres. `bundle` ne prend que les domaines listés : aucun réglage, jeton, code ou clé de `S`.
- **Tests** : arabe, guillemets, retours à la ligne, séparateur dans le texte, formules, domaine vide, relecture d'un CSV produit par `FIN.parseCSV`. Un test vérifie qu'un faux secret placé dans `S.lock` et `S.settings` ne sort jamais.

#### C5 — Saisie quotidienne en 30 secondes et sommeil
- **Fichiers** : `daily.js`, `tests/daily.test.js`.
- **À faire** : structure `{ v: 1, days: { 'AAAA-MM-JJ': { bed, wake, energy, note, done: {} } } }`. Fonctions `ensure`, `set`, `sleepMinutes` (coucher avant ou après minuit), `week(D, start)` (moyenne, régularité du coucher, jours remplis sur 7) et `summary` (deux phrases arabes neutres, sans conseil médical).
- **Règle** : un jour non rempli reste non rempli. Il n'est ni un échec ni un zéro, et ne baisse aucune moyenne.
- **Tests** : coucher à 23:30 et à 00:30, sieste absente, semaine vide, une seule nuit, heure invalide refusée, changement d'heure d'été.

#### C6 — Agenda : tâches vers un fichier .ics, et lecture d'un .ics
- **Fichiers** : `ics.js`, `tests/ics.test.js`.
- **À faire** : `fromTasks(T, opt)` écrit les tâches datées, avec répétitions (`d`, `wd`, `w`, `m`, `y`), heure ou journée entière, et un `UID` stable pour éviter les doublons. `parse(text)` lit `VEVENT` : titre, début, fin, journée entière, `TZID`, `UTC`, et `RRULE` simple. Ce qui n'est pas géré est signalé dans `warnings`, jamais ignoré en silence.
- **Tests** : aller-retour, lignes de plus de 75 octets avec de l'arabe, virgules et points-virgules échappés, événement sans fin, fichier abîmé.
- **À noter** : la règle du 31 du mois doit suivre `TASKS.nextDue`. Si iCalendar ne le permet pas, le signaler dans `warnings`.

#### C7 — Jeûnes du lundi, du jeudi et des jours blancs
- **Fichiers** : `fasts.js`, `tests/fasts.test.js`.
- **À faire** : `next(today, opt)` et `month(ym, opt)` : lundis, jeudis, 13, 14 et 15 du mois hégirien (avec `FIN.hijri`). Exclure les deux Aïds et les trois jours de Tachriq. Marquer Ramadan à part. Accepter `opt.shift` (-1, 0, +1 jour), car le calendrier calculé peut différer de l'annonce locale, et le dire dans le texte.
- **Tests** : un mois ordinaire, Ramadan, les deux Aïds, un lundi qui tombe un jour exclu, décalage de +1 et -1.

#### C8 — Finances : séries par mois
- **Fichiers** : `finstats.js`, `tests/finstats.test.js`.
- **À faire** : `series(F, from, to)` (entrées, sorties, solde de chaque mois, mois vides compris), `categories(F, from, to)` (évolution par catégorie) et `compare(F, ym)` (mois contre moyenne des trois précédents). Rendre des données, pas du SVG. Les virements entre comptes ne comptent ni comme entrée ni comme sortie.
- **Tests** : mois sans opération, virement, remboursement, passage d'année, total égal à `FIN.month`.

#### C9 — Repas : base d'aliments locale et texte vers calories
- **Fichiers** : `nutri.js`, `tests/nutri.test.js`, `scripts/ciqual.py`, `library/foods.json`.
- **À faire** : `scripts/ciqual.py` convertit la table Ciqual de l'Anses en JSON compact. Vérifier la licence et la citer dans le fichier produit. Si la table n'est pas accessible, livrer le script et 30 aliments saisis avec leur source, et le dire. `parse('200 g de riz, 2 œufs', foods)` rend les aliments reconnus, la quantité, l'énergie, les protéines, et une liste `unknown`. Accepter le français et l'arabe.
- **Règle** : toujours présenter une estimation. Une portion supposée est marquée `assumed: true`. Ne jamais inventer la valeur d'un aliment inconnu.
- **Tests** : g, kg, ml, unité, nombre en lettres, faute de frappe légère, aliment inconnu, texte vide, chiffres arabes et latins.

#### C10 — Veille moins brute et réglable
- **Fichiers** : `scripts/veille.py`, `veille/feeds.json`, `tests/test_veille.py`. Ne pas modifier `veille/latest.json` à la main : il est produit par l'action GitHub.
- **À faire** : langue de chaque flux (`fr`, `en`, `ar`), sujets avec mots-clés, score expliqué (`why`), regroupement des articles qui parlent du même sujet, au plus 5 articles à lire en premier (`top`). Garder les clés actuelles de `latest.json` pour ne pas casser la page carrière. Les textes des flux sont des données non fiables : enlever le HTML, et n'accepter que des liens `http` ou `https`.
- **Tests** : flux RSS et Atom inventés, doublons entre deux sites, flux en panne, lien `javascript:`, date absente. Aucun appel réseau pendant les tests. Bibliothèque standard seulement.

#### C11 — Cours : reprise et heures
- **Fichiers** : `courses.js`, `tests/courses.test.js`.
- **À savoir** : `S.study.courses` contient déjà les fiches et questions de `studyui.js`. Ce lot suit l'écoute : structure séparée, à ne pas mélanger.
- **À faire** : liste de cours et d'épisodes, position de reprise en secondes, statut, heures par semaine et par cours. `log(C, session)` ne compte que le temps réellement écouté, sans dépasser la durée et sans compter deux fois deux séances qui se chevauchent. `next(C, today)` propose le prochain épisode. Séances à cheval sur minuit réparties sur les deux jours.
- **Tests** : lecture en vitesse 1,5, retour en arrière, durée inconnue, cours terminé, deux appareils qui envoient la même séance.

#### C12 — Conversion des listes DNS
- **Fichiers** : `scripts/dnslists.py`, `tests/test_dnslists.py`.
- **À faire** : lire les formats `hosts`, « un domaine par ligne » et AdBlock simple (`||domaine^`). Valider, dédoublonner, retirer un sous-domaine déjà couvert par son parent, appliquer une liste blanche qui gagne toujours. Produire un fichier trié, avec le nombre de domaines, la source, la licence, la date et une empreinte SHA-256. Refuser une nouvelle liste vide, ou plus petite de moitié que la précédente, sauf option explicite.
- **Règle** : ne committer aucune liste réelle, seulement des exemples inventés. Relever la licence de chaque liste dans le compte rendu. Le branchement Android se fait ailleurs.
- **Tests** : commentaires, `0.0.0.0` et `127.0.0.1`, `localhost`, domaine accentué, ligne abîmée, liste blanche sur un parent et sur un sous-domaine.

#### C13 — Questions BTL1 des domaines manquants
- **Fichiers** : `library/btl1-siem.json`, `library/btl1-forensique.json`, `library/btl1-incident.json`, `library/courses.json`, `tests/library.test.js`.
- **À faire** : 40 questions originales par domaine, au format de `library/btl1-partie1.json`, avec une explication (`why`) et une source publique quand un fait est précis. Ne pas recopier le cours ni des questions d'examen. `tests/library.test.js` contrôle tous les paquets : réponse valide, choix distincts, pas de question en double, nombre `n` exact.
- **Fini quand** : le contrôle passe aussi sur les anciens paquets, ou liste leurs défauts sans les corriger.

#### Ordre et arrêt
- D'abord C1, C2, C4, C5. Ensuite C3, C6, C7, C8. Enfin C9 à C13.
- Pousser après chaque lot. Trois lots au plus peuvent attendre leur branchement : au-delà, s'arrêter et le dire.
- Si une consigne ne colle pas au code réel, garder le code, expliquer l'écart dans le compte rendu et passer au lot suivant.
