# Mettre Mondial Code sur Google Play : ce qui est prêt, ce qui reste à vous

## Déjà prêt

- **Identifiant de l'appli :** `ci.mondialcode.app`, le même que sur l'App Store. Il ne pourra plus changer après la première publication.
- **Signature avec votre propre clé :** le projet Android lit la clé de publication dans des secrets GitHub. Sans ces secrets, il signe avec une clé d'essai, seulement pour l'APK de test.
- **Fabrication sur GitHub :** le job `play-store` du fichier `.github/workflows/appli-code.yml` fabrique le fichier AAB signé, celui que Google Play demande. Il ne tourne que quand vous le lancez à la main. Il refuse de tourner tant que l'adresse du serveur (`API_URL`) est vide ou ne commence pas par https.
- **Fiche Google Play :** textes dans `FICHE.md` (mis à jour le 2 janv. 2027), 7 captures (1080 x 1920) dans `captures/`, image de présentation `image-presentation-1024x500.png`, icône `icone-512.png`.
- **Sécurité des données :** réponses du formulaire de Google dans `SECURITE_DONNEES.md`.
- **Politique de confidentialité :** brouillon commun aux deux stores dans `../app-store/CONFIDENTIALITE.md`.
- **Suppression du compte :** déjà dans l'appli (onglet Profil), et la page web https://kakou929.github.io/code-app./aide/#supprimer pour la demander sans l'appli.
- **Code de la route gratuit :** tous les cours, panneaux et quiz sont gratuits dans l'appli, pour que chaque candidat puisse étudier. Il n'y a donc aucun achat dans Google Play. Wave et Orange Money servent seulement à payer la formule, c'est-à-dire la formation et la conduite à l'auto-école, un service réel hors de l'appli, ce que Google accepte.
- **Achat intégré prêt mais coupé :** le paiement Google Play (produit `acces_code`) reste dans le code, éteint. Il suffira de le rallumer si un jour le code devient payant (voir l'étape 6 bis).
- **Pages en ligne :** confidentialité https://kakou929.github.io/code-app./confidentialite/ et aide https://kakou929.github.io/code-app./aide/

## À décider avant d'envoyer l'appli à Google

1. **Le serveur en ligne en https : fait.** Il tourne sur Render depuis le 30 déc. 2026 et l'appli est branchée dessus (`API_URL`).
2. **Le paiement de la partie code : réglé.** Vous avez choisi le code gratuit (30 déc. 2026). Rien à créer dans « Monétiser ».
3. **La photo de l'accueil :** vous devez en avoir les droits.

## Vos étapes (dans l'ordre)

1. **Ouvrir un compte Google Play Console** sur play.google.com/console. Il coûte 25 dollars, une seule fois. Choisissez « Organisation » si Mondial Code est une entreprise : Google demande alors un numéro D-U-N-S, et vous évitez le test fermé obligatoire de l'étape 8. Google vérifie votre identité, ce qui peut prendre quelques jours.
2. **Créer votre clé de publication**, une seule fois. Sans ordinateur, le plus simple est Google Cloud Shell, un terminal gratuit qui s'ouvre dans le navigateur du téléphone avec votre compte Google, sans carte bancaire.
   - Ouvrez https://shell.cloud.google.com et connectez-vous avec votre compte Google. Acceptez les conditions de Google Cloud si elles s'affichent.
   - Tapez cette ligne, puis Entrée :
     ```
     keytool -genkeypair -v -keystore mondial-code.jks -alias mondialcode -keyalg RSA -keysize 2048 -validity 10000 -storetype PKCS12
     ```
   - Choisissez un mot de passe solide (il ne s'affiche pas quand vous tapez), tapez-le deux fois et notez-le sur papier. Répondez aux questions : votre nom, « Mondial Code », ville « Abidjan », pays « CI », puis « oui ».
   - Gardez une copie du fichier : `cloudshell download mondial-code.jks`. Rangez-le en lieu sûr, en double. Ne l'envoyez à personne.
   - Préparez le texte pour GitHub : `base64 -w0 mondial-code.jks > cle-texte.txt` puis `cloudshell edit cle-texte.txt`. Le texte s'ouvre : sélectionnez tout et copiez-le.
   Avec un ordinateur, la même ligne `keytool` marche dans l'Invite de commandes ou le Terminal, après avoir installé Java 17 depuis adoptium.net.
3. **Ajouter les secrets dans GitHub** : dépôt code-app., Settings, Secrets and variables, Actions, onglet **Secrets**, bouton « New repository secret ».
   - `ANDROID_KEYSTORE_BASE64` : le texte copié depuis `cle-texte.txt` (sur ordinateur : Mac `base64 -i mondial-code.jks | pbcopy`, Windows PowerShell `[Convert]::ToBase64String([IO.File]::ReadAllBytes("mondial-code.jks")) | Set-Clipboard`)
   - `ANDROID_KEYSTORE_MDP` : le mot de passe choisi à l'étape 2
   - `ANDROID_CLE_ALIAS` : `mondialcode`
   - `ANDROID_CLE_MDP` : le mot de passe de la clé, s'il est différent (sinon, inutile)
4. **Fabriquer le fichier AAB** : onglet Actions du dépôt, « Appli Code (Android et iPhone) », bouton **Run workflow**, cochez **Google Play**, puis Run. Au bout d'environ 10 minutes, téléchargez « Mondial Code-google-play » en bas de la page du job.
5. **Créer l'appli dans Play Console** : « Créer une application », nom « Mondial Code : code et conduite », langue français, Application, Gratuite.
6. **Remplir « Présentation de l'application »** avec `FICHE.md`, les captures, l'image de présentation et l'icône.
6 bis. **Seulement si le code redevient payant un jour** (à ne pas faire pour l'instant) : créer l'achat intégré et brancher le serveur. Il faudra aussi rallumer l'achat dans l'appli (`App.codeGratuit` et `App.achatsStores` dans `flutter/lib/config.dart`).
   - **Profil de paiement :** dans Play Console, « Paramètres » puis « Profil de paiement », créez votre profil marchand et ajoutez votre compte bancaire pour recevoir l'argent.
   - **Produit :** après avoir envoyé un premier fichier AAB (même en test interne), ouvrez « Monétiser » puis « Produits » puis « Produits intégrés ». Créez le produit avec l'identifiant exact `acces_code`, le nom « Accès complet au code », une description courte, puis votre prix en FCFA. Activez-le.
   - **Clé du serveur :** dans Google Cloud Console, créez un projet, activez « Google Play Android Developer API », puis créez un compte de service et téléchargez sa clé au format JSON. Dans Play Console, « Utilisateurs et autorisations », invitez l'adresse du compte de service avec les droits « Afficher les données financières » et « Gérer les commandes et les abonnements ».
   - **Render :** dans le service mondial-code-serveur, onglet « Environment », ajoutez `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` et collez tout le contenu du fichier JSON. Ne l'envoyez à personne et ne le mettez jamais sur GitHub.
   - **Essai sans payer :** dans « Paramètres » puis « Test de licence », ajoutez votre adresse Gmail. Vos achats d'essai sont alors gratuits ; ils apparaissent comme « Achat de test » dans l'espace admin.
7. **Remplir les déclarations** (menu « Contenu de l'application ») :
   - Politique de confidentialité : l'adresse de la page en ligne (texte prêt dans `../app-store/CONFIDENTIALITE.md`, à compléter et à faire relire)
   - Accès à l'application : un compte élève de test pour les vérificateurs de Google (numéro et mot de passe que vous créez sur le vrai serveur)
   - Annonces : oui (la bannière publicitaire des partenaires en haut des rubriques)
   - Classification du contenu : questionnaire IARC, catégorie « Référence, actualités ou éducation », réponses « non » partout, résultat attendu « Tout public »
   - Public cible : 18 ans et plus
   - Sécurité des données : avec `SECURITE_DONNEES.md`
   - Applications gouvernementales : non ; fonctionnalités financières : aucune
8. **Tester avant la mise en ligne.** Pour un compte personnel créé récemment, Google exige un test fermé avec au moins 12 testeurs inscrits pendant 14 jours de suite. Envoyez le fichier AAB dans « Tests fermés », ajoutez les adresses Gmail des testeurs, et demandez-leur d'installer l'appli par le lien de test.
9. **Ajouter la page de suppression du compte** dans « Sécurité des données » : une page web (ou un formulaire) où un élève peut demander la suppression de son compte sans l'appli. Je peux la préparer avec la politique de confidentialité.
10. **Envoyer en production** : « Production », « Créer une version », fichier AAB, puis « Envoyer pour examen ». La vérification prend en général de quelques heures à 7 jours.

## Plus tard : envoi automatique

Après la première version envoyée à la main, GitHub peut envoyer chaque nouvelle version en « test interne » tout seul. Créez un compte de service Google Cloud avec l'accès à votre appli dans Play Console (« Utilisateurs et autorisations »), téléchargez sa clé JSON, et ajoutez-la dans le secret `PLAY_SERVICE_ACCOUNT_JSON`.
