# Mettre Mondial Code sur Google Play : ce qui est prêt, ce qui reste à vous

## Déjà prêt

- **Identifiant de l'appli :** `ci.mondialcode.app`, le même que sur l'App Store. Il ne pourra plus changer après la première publication.
- **Signature avec votre propre clé :** le projet Android lit la clé de publication dans des secrets GitHub. Sans ces secrets, il signe avec une clé d'essai, seulement pour l'APK de test.
- **Fabrication sur GitHub :** le job `play-store` du fichier `.github/workflows/appli-code.yml` fabrique le fichier AAB signé, celui que Google Play demande. Il ne tourne que quand vous le lancez à la main. Il refuse de tourner tant que l'adresse du serveur (`API_URL`) est vide ou ne commence pas par https.
- **Fiche Google Play :** textes dans `FICHE.md`, 6 captures (1080 x 1920) dans `captures/`, image de présentation `image-presentation-1024x500.png`, icône `icone-512.png`.
- **Sécurité des données :** réponses du formulaire de Google dans `SECURITE_DONNEES.md`.
- **Politique de confidentialité :** brouillon commun aux deux stores dans `../app-store/CONFIDENTIALITE.md`.
- **Suppression du compte :** déjà dans l'appli (onglet Profil). Google demande aussi une page web pour la demander (voir l'étape 9).

## À décider avant d'envoyer l'appli à Google

1. **Le serveur doit être en ligne en https.** Google refuse une appli en mode démo. Une fois hébergé, ajoutez son adresse dans GitHub : Settings, Secrets and variables, Actions, onglet **Variables**, nom `API_URL`.
2. **Le paiement des formules.** Comme Apple, Google impose son propre système de paiement (Google Play Billing, commission de 15 % sur le premier million de dollars par an) pour ce qui débloque du contenu dans l'appli, comme l'accès illimité aux cours et aux panneaux. Les leçons de conduite et la voiture, qui sont des services réels, peuvent être payées par Wave ou Orange Money. Les choix possibles sont les mêmes que pour l'iPhone (voir `../app-store/ETAPES.md`).
3. **La photo de l'accueil :** vous devez en avoir les droits.

## Vos étapes (dans l'ordre)

1. **Ouvrir un compte Google Play Console** sur play.google.com/console. Il coûte 25 dollars, une seule fois. Choisissez « Organisation » si Mondial Code est une entreprise : Google demande alors un numéro D-U-N-S, et vous évitez le test fermé obligatoire de l'étape 8. Google vérifie votre identité, ce qui peut prendre quelques jours.
2. **Créer votre clé de publication**, sur un ordinateur avec Java installé :
   ```
   keytool -genkeypair -v -keystore mondial-code.jks -alias mondialcode -keyalg RSA -keysize 2048 -validity 10000
   ```
   Choisissez un mot de passe solide et notez-le. Gardez le fichier `mondial-code.jks` en lieu sûr, en double, et ne l'envoyez à personne. Avec la « signature des applications par Google Play » (activée par défaut), Google peut vous aider si vous perdez cette clé.
3. **Ajouter les secrets dans GitHub** : dépôt code-app., Settings, Secrets and variables, Actions, onglet **Secrets**, bouton « New repository secret ».
   - `ANDROID_KEYSTORE_BASE64` : le fichier `mondial-code.jks` converti en base64 (Mac : `base64 -i mondial-code.jks | pbcopy`, Windows PowerShell : `[Convert]::ToBase64String([IO.File]::ReadAllBytes("mondial-code.jks")) | Set-Clipboard`)
   - `ANDROID_KEYSTORE_MDP` : le mot de passe choisi à l'étape 2
   - `ANDROID_CLE_ALIAS` : `mondialcode`
   - `ANDROID_CLE_MDP` : le mot de passe de la clé, s'il est différent (sinon, inutile)
4. **Fabriquer le fichier AAB** : onglet Actions du dépôt, « Appli Code (Android et iPhone) », bouton **Run workflow**, cochez **Google Play**, puis Run. Au bout d'environ 10 minutes, téléchargez « Mondial Code-google-play » en bas de la page du job.
5. **Créer l'appli dans Play Console** : « Créer une application », nom « Mondial Code : code et conduite », langue français, Application, Gratuite.
6. **Remplir « Présentation de l'application »** avec `FICHE.md`, les captures, l'image de présentation et l'icône.
7. **Remplir les déclarations** (menu « Contenu de l'application ») :
   - Politique de confidentialité : l'adresse de la page en ligne (texte prêt dans `../app-store/CONFIDENTIALITE.md`, à compléter et à faire relire)
   - Accès à l'application : un compte élève de test pour les vérificateurs de Google (numéro et mot de passe que vous créez sur le vrai serveur)
   - Annonces : non
   - Classification du contenu : questionnaire IARC, catégorie « Référence, actualités ou éducation », réponses « non » partout, résultat attendu « Tout public »
   - Public cible : 18 ans et plus
   - Sécurité des données : avec `SECURITE_DONNEES.md`
   - Applications gouvernementales : non ; fonctionnalités financières : aucune
8. **Tester avant la mise en ligne.** Pour un compte personnel créé récemment, Google exige un test fermé avec au moins 12 testeurs inscrits pendant 14 jours de suite. Envoyez le fichier AAB dans « Tests fermés », ajoutez les adresses Gmail des testeurs, et demandez-leur d'installer l'appli par le lien de test.
9. **Ajouter la page de suppression du compte** dans « Sécurité des données » : une page web (ou un formulaire) où un élève peut demander la suppression de son compte sans l'appli. Je peux la préparer avec la politique de confidentialité.
10. **Envoyer en production** : « Production », « Créer une version », fichier AAB, puis « Envoyer pour examen ». La vérification prend en général de quelques heures à 7 jours.

## Plus tard : envoi automatique

Après la première version envoyée à la main, GitHub peut envoyer chaque nouvelle version en « test interne » tout seul. Créez un compte de service Google Cloud avec l'accès à votre appli dans Play Console (« Utilisateurs et autorisations »), téléchargez sa clé JSON, et ajoutez-la dans le secret `PLAY_SERVICE_ACCOUNT_JSON`.
