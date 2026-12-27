# Code, l'appli élèves

Appli mobile (Android, iPhone et web) pour préparer le permis en Côte d'Ivoire : code de la route et suivi de la conduite.
Inspirée d'Ornikar (séries, examen blanc, erreurs, niveau de préparation) et d'En Voiture Simone (offres, réservation de leçons, livret).

## Ce que fait l'élève
- **Cours** : niveau de préparation sur 100, examen blanc chronométré (40 questions, 35 pour réussir, 30 min), séries par thème avec correction expliquée, mes erreurs, cours de théorie (15 leçons), panneaux par catégorie et quiz panneaux, statistiques, série de jours.
- **Conduite** : offres des auto-écoles partenaires (filtre par commune), fiche auto-école, demande d'inscription ou de leçon (jour et heure) envoyée par WhatsApp, mes demandes, livret d'apprentissage (18 compétences), heures de conduite.
- **Profil** : profil élève (nom, téléphone, permis, auto-école, date d'examen avec compte à rebours), progression, numéros d'urgence, conditions, remise à zéro.

Avec le serveur Node.js (dossier `server/`) : comptes élèves en ligne, offres des auto-écoles gérées depuis l'espace admin, demandes envoyées à l'auto-école avec sa réponse dans l'appli, progression sauvegardée et visible par l'auto-école choisie. Sans serveur, l'appli marche seule sur le téléphone. Aucun paiement dans l'appli.

## Serveur Node.js (dossier server/)
- Express 5, mots de passe protégés (scrypt), jetons JWT, limitation des essais de connexion, en-têtes de sécurité (helmet), validation de toutes les données, sauvegarde quotidienne. Données dans un fichier JSON (un seul module à changer pour passer à PostgreSQL).
- Rôles : élève (appli mobile) et, pour l'équipe : administrateur (tout), gestionnaire (auto-écoles, offres, demandes, élèves), support (demandes et élèves), auto-école (ses demandes, ses élèves et sa fiche).
- Équipe : un membre ajouté reçoit un mot de passe provisoire, affiché une seule fois, qu'il doit changer à sa première connexion. Désactivation immédiate, au moins un administrateur gardé, historique de toutes les actions.
- Tests : `cd server && npm test` (11 tests).

## Espace admin (dossier admin/), séparé de l'appli élèves
- Vite + React + TypeScript. Pages : tableau de bord, demandes (confirmer ou refuser avec une réponse), élèves et leur préparation, auto-écoles et offres, mon équipe (ajouter, changer de rôle, nouveau mot de passe provisoire, désactiver), historique des actions, réglages (numéro d'aide), mon compte.
- `cd admin && npm install && npm run build` puis servir `admin/dist` : par le serveur (`ADMIN_DIR=../admin/dist`, à l'adresse `/admin/`) ou sur un autre domaine avec `VITE_API_URL=https://adresse-du-serveur` et ce domaine dans `CORS_ORIGINS`.
- Aperçu sans serveur : `npm run build:apercu` (données de démonstration, comptes « Entrer comme … »).

Lancer en local :
```
cd server && npm install
JWT_SECRET=$(openssl rand -hex 32) ADMIN_TELEPHONE=0700000000 ADMIN_MOT_DE_PASSE="un mot de passe long" npm start
```
Puis, pour l'appli : `EXPO_PUBLIC_API_URL=http://<adresse-du-serveur>:4000 npx expo start`. Pour l'espace admin : `cd admin && VITE_API_URL=http://localhost:4000 npm run dev` (ajouter http://localhost:5173 à CORS_ORIGINS).

Mise en ligne : `server/Dockerfile` (volume /donnees à sauvegarder), réglages dans `server/.env.exemple`. Il faut un serveur ou un hébergeur Node.js avec HTTPS et un disque permanent (pas une offre gratuite qui efface les données).
APK et stores : `eas.json` (profil « apercu » pour un APK à installer, « production » pour les stores), après avoir mis l'adresse du serveur. Il faut un compte Expo, puis les comptes Google Play et App Store.

## Technique
- Expo SDK 58, React Native 0.88, TypeScript strict. Navigation par onglets maison (indépendante de l'adresse web), bouton retour Android géré.
- Icônes d'icones.js.org (Iconify) : Solar, Fluent Emoji Flat, MDI. Régénérer avec `npm run icons`.
- Logique pure dans src/logic/quiz.ts, testée : `npm test` (8 tests). Vérification des types : `npm run typecheck`.

## Lancer
```
npm install
npx expo start          # puis scanner le QR code avec Expo Go
```

## Aperçu web en un seul fichier
```
EXPO_PUBLIC_DEMO=1 npx expo export --platform web --output-dir dist --clear
node scripts/build-preview.mjs   # crée preview/index.html
```
`EXPO_PUBLIC_DEMO=1` remplace le serveur par une simulation dans la page (comptes effacés à la fermeture). À ne jamais utiliser pour l'appli publiée.

## Avant la publication sur les stores
Voir A_VERIFIER.md (règles à confirmer, numéro d'aide, vraies auto-écoles). Il faudra un compte Expo et les comptes Google Play / App Store.

## Version Flutter
Le dossier `flutter/` contient la même appli élèves réécrite en Flutter (Dart), branchée sur le même serveur Node.js et le même espace admin. Mode d'emploi : `flutter/README.md`.
