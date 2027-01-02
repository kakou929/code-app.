# Capsules vidéo de conduite

Les 10 vidéos de `assets/videos/` sont fabriquées à partir de ces fichiers :

1. `scripts.json` : le texte de chaque scène et le dessin à montrer.
2. `tts.py` : la voix off en français (Piper, voix `fr-siwis-medium`, licence CC BY 4.0, à citer).
3. `plan.py` : le minutage de chaque scène à partir de la durée de la voix.
4. `capsule.mjs` + `scene.html` : les images (dessins originaux animés), 15 images par seconde, 540 × 960.
5. ffmpeg assemble les images et la voix en MP4 (H.264 + AAC).

Pour changer un texte : modifier `scripts.json`, refaire les étapes 2 à 5, copier les MP4 dans `assets/videos/`,
puis régénérer `lib/data/capsules.dart`.
