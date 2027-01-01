#!/bin/bash
# Transforme la copie de travail en appli « Mondial Moniteur » avant sa fabrication (GitHub Actions).
# Nom, icône et identifiant Android à part ; même code, même serveur.
# À lancer depuis le dossier flutter/, jamais sur votre copie locale (le script modifie les fichiers).
set -euo pipefail
sed -i 's/applicationId = "ci.mondialcode.app"/applicationId = "ci.mondialcode.moniteur"/' android/app/build.gradle.kts
grep -q 'applicationId = "ci.mondialcode.moniteur"' android/app/build.gradle.kts
sed -i 's/android:label="Mondial Code"/android:label="Mondial Moniteur"/' android/app/src/main/AndroidManifest.xml
grep -q 'android:label="Mondial Moniteur"' android/app/src/main/AndroidManifest.xml
cp -r moniteur/android/res/. android/app/src/main/res/
cp moniteur/web/icons/* web/icons/
cp moniteur/web/favicon.png web/favicon.png
sed -i 's/"name": "Mondial Code"/"name": "Mondial Moniteur"/; s/"short_name": "Mondial Code"/"short_name": "Mondial Moniteur"/; s/"description": "[^"]*"/"description": "L'"'"'espace des moniteurs de conduite : leçons, horaires, élèves."/' web/manifest.json
sed -i 's#<title>[^<]*</title>#<title>Mondial Moniteur, l'"'"'espace des moniteurs</title>#; s#content="Mondial Code"#content="Mondial Moniteur"#' web/index.html
# Les pages d'aide et de confidentialité restent celles de Mondial Code, à l'adresse principale.
rm -rf web/aide web/confidentialite
echo "Copie prête pour Mondial Moniteur (ci.mondialcode.moniteur)."
