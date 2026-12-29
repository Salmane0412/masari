# Masari sur tous les écrans : architecture et mode d'emploi

## Principe
Un seul code, celui de la PWA. Chaque appareil affiche la même application ; seule la mise en page change.

| Appareil | Comment | État |
|---|---|---|
| Téléphone | APK `app.masari.lock` (charge la PWA + blocage natif) | existe |
| Web | le site, dans un navigateur | mise en page large ajoutée |
| PC Windows | la PWA installée depuis Edge ou Chrome, plus l'extension `extension/` pour le blocage du navigateur | mise en page large ajoutée |
| Tablette / Home Assistant | la page `#/wall` dans un tableau de bord « Page web » | ajoutée, pas encore essayée dans Home Assistant |

Pas de Tauri ni d'Electron pour l'instant : un second paquet à compiler et à mettre à jour, utile seulement quand il faudra lire les fichiers du PC (recherche locale, outils PDF). Ces outils peuvent alors vivre dans un petit programme local séparé.

## Données
- `merge.js` : fusion à trois voies, sans réseau ni interface. Dernière copie commune + cet appareil + copie distante.
  - ajouts des deux côtés gardés ; suppressions transmises ; supprimé ici et modifié là : la modification reste ;
  - compteurs (répétitions, erreurs, minutes) additionnés ;
  - un quart garde la révision la plus récente en bloc ;
  - vraie contradiction : la plus récente gagne, l'autre valeur est gardée dans la copie précédente ;
  - mode de verrouillage contradictoire : le plus strict gagne.
- `sync.js` : lecture, fusion, écriture dans le dépôt privé (`masari.json`). Si un autre appareil écrit en même temps, on relit et on refusionne. Une copie distante illisible n'est jamais remplacée. La copie commune et les 12 dernières copies sont dans IndexedDB.
- Rien n'est envoyé sans trace locale durable (IndexedDB) : sinon une réponse perdue ferait compter deux fois. Changer de dépôt pendant une synchronisation l'annule.
- Plusieurs fenêtres : chaque copie porte `_vv`, le nombre d'écritures de chaque fenêtre qu'elle contient. On sait donc si une copie reçue est déjà contenue, plus récente ou parallèle, quel que soit l'ordre d'arrivée. `syncWrite()` est la seule écriture de `masari.v1` et relit le stockage avant d'écrire. Stockage plein : chaque fenêtre garde son travail dans IndexedDB (`u:…`), repris au démarrage et effacé une fois écrit.
- Ancienne version ouverte à côté (elle ne connaît pas `_vv`) : `tabWho()` la reconnaît (`_vv.at` différent de `updatedAt`) et compte toutes ses écritures comme celles d'une seule fenêtre. Deux anciennes fenêtres ouvertes ensemble se remplacent toujours l'une l'autre.
- « Tout effacer » (`syncReset()`) date l'effacement dans `_vv.z` : tout ce qui a été écrit avant, dans une autre fenêtre ou une copie de secours, est ignoré.
- La fusion attend si une récitation, un test, une saisie ou une fiche est en cours.
- **Toutes les installations doivent avoir cette version.** Un appareil resté sur l'ancien code remplace encore tout par sa copie.
- Limite connue : un même paiement récurrent validé sur deux appareils avant synchronisation donne deux opérations.

## Installer sur le PC
Ouvrir le site dans Edge ou Chrome, puis « Installer l'application » dans la barre d'adresse. Le lier une fois : Paramètres → code de liaison. La fenêtre installée et l'onglet du même navigateur partagent les données et se suivent en direct.

## Home Assistant
1. Paramètres → Tableaux de bord → Ajouter → Page web.
2. Adresse : `https://salmane0412.github.io/masari/#/wall`.
3. Dans cette page : « ما يظهر هنا » → « الربط والأجهزة » → cocher « جهاز عرض فقط », puis lier avec un code.
4. Utiliser pour cet écran un jeton distinct limité à la **lecture** de Contents : la case seule n'empêche pas quelqu'un d'utiliser un jeton d'écriture resté sur la tablette.

La page montre l'heure, les prières et le passage du jour. Les tâches sont masquées par défaut. Finances et santé n'y figurent jamais.

## Export
Copie complète JSON dans `#/sync`. Le bouton CSV charge `exporter.js` (`EXPORTER.bundle(S)`), présent dans `SHELL` de `sw.js`, donc disponible hors ligne.

## Tests
`node tests/merge.test.js` et `tests/sync.pw.js` (GitHub simulé, plusieurs appareils, données inventées), `tests/update.pw.js` (cache et arrivée des mises à jour).
