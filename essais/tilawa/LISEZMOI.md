# Essai Tilawa hors ligne (page séparée, rien n'est branché dans Masari)

But : mesurer sur le vrai téléphone la vitesse, le retard et la mémoire de Tilawa v6, que ses auteurs ne publient pas.

## Lancer sur le téléphone (PC + USB)
1. Depuis la racine du dépôt : `python -m http.server 8799`
2. `adb reverse tcp:8799 tcp:8799`
3. Ouvrir dans Chrome du téléphone : `http://localhost:8799/essais/tilawa/` (localhost suffit pour le micro).
4. « Charger le moteur », puis « Mesurer la vitesse ». Noter le bloc de mesures et `adb shell dumpsys meminfo com.android.chrome`.
5. Réciter, ou choisir un fichier audio **resté sur l'appareil**.
6. Refaire l'étape 4 en mode avion après un premier chargement : la page doit rester ouverte, seuls les modèles sont gardés.
7. À la fin : `adb reverse --remove tcp:8799`.

## Règles
- Le son est traité sur l'appareil, ni envoyé ni enregistré. La télémétrie de Tilawa, active par défaut, est coupée (`telemetry: false`).
- Les modèles viennent de `https://tilawa.dev/v6/` et restent dans le cache du navigateur. Ne committer ni poids, ni audio.

## Reconstruire `essai.js`
`npm i @tilawa/core@3.1.0 onnxruntime-web@1.30.0 esbuild` hors du dépôt, puis
`esbuild main.js --bundle --minify --format=esm --outfile=essai.js`.
La version 1.30.0 est voulue : c'est celle dont tilawa.dev sert le moteur WASM.

## Licences
Tilawa (code et modèles v6) : MIT, Copyright (c) 2026 yazinsai. ONNX Runtime Web : MIT, Copyright (c) Microsoft Corporation. Texte du Coran : Tanzil, CC BY 3.0. Textes complets : `LICENCES.txt`.
