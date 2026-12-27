# Code — appli élèves en Flutter

Même appli que la version Expo (dossier principal de code-app), réécrite en Flutter (Dart).
Elle utilise le même serveur Node.js (`../server`) et le même espace admin (`../admin`).

## Ce que l'élève peut faire
- **Cours** : encart « Offre promotionnelle » (photo, offres des auto-écoles), examen blanc chronométré
  (40 questions, 35 pour réussir, 30 min), séries par thème avec correction, mes erreurs, 15 leçons,
  38 panneaux et quiz panneaux, statistiques.
- **Conduite** : commander un véhicule (auto-école, boîte manuelle ou automatique, jour, heure, durée,
  départ à l'auto-école ou adresse de prise en charge), offres des auto-écoles, inscription et leçon,
  suivi des demandes, livret d'apprentissage, heures de conduite, aide par téléphone et WhatsApp.
- **Profil** : compte (inscription, connexion, suppression), date d'examen, progression, numéros d'urgence.

## Lancer
```
flutter pub get
flutter run                                    # sans serveur : tout reste sur le téléphone
flutter run --dart-define=API_URL=http://10.0.2.2:4000   # avec le serveur Node.js en local (émulateur Android)
```

## Fabriquer l'appli Android
```
flutter build apk --release --dart-define=API_URL=https://api.votre-domaine.ci
flutter build appbundle --release --dart-define=API_URL=https://api.votre-domaine.ci   # pour Google Play
```
Avant Google Play : signer l'appli avec votre propre clé (voir la documentation Flutter « Build and release an Android app »),
remplir le numéro d'aide dans l'espace admin et faire relire les questions (../A_VERIFIER.md).

## Aperçu web
```
flutter build web --release --csp --no-web-resources-cdn --dart-define=DEMO=true
```
`DEMO=true` remplace le serveur par un serveur simulé dans l'appli (comptes effacés à la fermeture).
Ne jamais l'utiliser pour l'appli publiée.

## Organisation du code
- `lib/config.dart` : nom, numéro d'aide, format de l'examen, adresse du serveur.
- `lib/models.dart`, `lib/content.dart` : données ; contenus dans `assets/data` (questions, cours, panneaux).
- `lib/logic/quiz.dart` : logique de l'entraînement (examen, niveau de préparation, séries de jours).
- `lib/services/api.dart` : client du serveur Node.js ; `demo_backend.dart` : serveur simulé de l'aperçu.
- `lib/state/app_state.dart` : état de l'appli (compte, progression synchronisée, demandes).
- `lib/screens/` : écrans par onglet ; `lib/widgets/` : composants partagés.

## Tests
```
flutter analyze
flutter test                                    # 14 tests : contenus, logique, parcours de l'élève
flutter test --update-goldens                   # régénère les captures de test/captures
```
Test avec le vrai serveur (voir l'en-tête de `test/serveur_test.dart`) :
```
SERVEUR_URL=http://localhost:4000 ADMIN_TELEPHONE=... ADMIN_MOT_DE_PASSE=... flutter test test/serveur_test.dart
```

Contenus exportés depuis l'appli Expo par `outils/export.mjs`. Icônes : icones.js.org. Police : Inter.

## Fabriquer l'appli Android et iPhone

Le fichier `.github/workflows/appli-code.yml` (à la racine de code-app) fait fabriquer l'appli par GitHub, gratuitement, à chaque envoi de code :
- **Android :** un fichier `Code.apk` à télécharger dans l'onglet Actions du dépôt, à installer sur un téléphone Android.
- **iPhone :** une version non signée, pour vérifier qu'elle se fabrique. L'installer sur un iPhone ou la mettre sur l'App Store demande un compte Apple Developer et des certificats de signature.

Sans variable `API_URL` dans le dépôt, l'appli tourne en mode démo (comptes simulés sur le téléphone).
