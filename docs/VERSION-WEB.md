# Version web de décembre 2026 (branche `web-2026-12`, cache v75)

Partie de `main`, sans changement dans `android/`, `extension/` ni `phoneui.js` : les règles de blocage et les messages envoyés au téléphone restent les mêmes.

Contient : ouverture depuis le cache et mises à jour au calme, polices embarquées, affichage large, corrections du suivi de récitation et du quiz, séance courte `#/weak`, export CSV dans les paramètres, dates impossibles dans les tâches, une seule date de fin.

Laissé pour la suite (branche `multi-ecrans-2026-12`) : `merge.js`, `sync.js`, page `#/sync`, écran mural `#/wall`, idées dans la sauvegarde. La synchronisation GitHub reste l'ancienne : la copie la plus récente remplace l'autre, donc ne pas lier un deuxième appareil avant la nouvelle. L'écran mural et les idées en dépendent : liés à l'ancienne, ils pourraient faire perdre des données.

Pour réunir ensuite `multi-ecrans-2026-12` : dans `app.js`, `index.html`, `sw.js` et `ideas.js`, garder sa version ; cache au-dessus de v75.

Tests : `tests/*.test.js`, `coherence`, `weak`, `update`, `plan-sante`, `perfect-quran`, et `apk-actuel.pw.js` (faux pont Android limité aux méthodes de l'application publiée, comparaison possible avec l'ancienne version).
