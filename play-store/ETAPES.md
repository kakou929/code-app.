# Mettre Mondial Code sur Google Play : ce qui est prêt, ce qui reste à vous

## Déjà prêt

- **Identifiant de l'appli :** `ci.mondialcode.app`, le même que sur l'App Store. Il ne pourra plus changer après la première publication.
- **Signature avec votre propre clé :** le projet Android lit la clé de publication dans des secrets GitHub. Sans ces secrets, il signe avec une clé d'essai, seulement pour l'APK de test.
- **Fabrication sur GitHub :** le job `play-store` du fichier `.github/workflows/appli-code.yml` fabrique le fichier AAB signé, celui que Google Play demande. Il ne tourne que quand vous le lancez à la main. Il refuse de tourner tant que l'adresse du serveur (`API_URL`) est vide ou ne commence pas par https.
- **Fiche Google Play :** textes dans `FICHE.md`, 6 captures (1080 x 1920) dans `captures/`, image de présentation `image-presentation-1024x500.png`, icône `icone-512.png`.
- **Sécurité des données :** réponses du formulaire de Google dans `SECURITE_DONNEES.md`.
- **Politique de confidentialité :** brouillon commun aux deux stores dans `../app-store/CONFIDENTIALITE.md`.
- **Suppression du compte :** déjà dans l'appli (onglet Profil), et la page web https://kakou929.github.io/code-app./aide/#supprimer pour la demander sans l'appli.
- **Achat intégré Google Play :** l'accès complet au code (cours, panneaux, quiz) s'achète dans l'appli avec Google Play Billing (produit `acces_code`). Le serveur redemande chaque achat à Google avant d'ouvrir l'accès, puis le confirme. Le bouton n'apparaît que lorsque le produit existe dans Play Console et que le serveur a sa clé (voir l'étape 6 bis). Wave et Orange Money restent pour la formule, c'est-à-dire la formation et la conduite à l'auto-école.
- **Point à surveiller à l'examen de Google :** une formule payée par Wave ou Orange Money ouvre aussi l'accès au code, comme partie de l'inscription à l'auto-école. Google accepte en général un service réel payé hors de Google Play, mais peut demander que la partie numérique passe par Google Play. Si c'est le cas, il suffit que la formule n'ouvre plus l'accès dans l'appli des stores.
- **Pages en ligne :** confidentialité https://kakou929.github.io/code-app./confidentialite/ et aide https://kakou929.github.io/code-app./aide/

## À décider avant d'envoyer l'appli à Google

1. **Le serveur doit être en ligne en https.** Google refuse une appli en mode démo. Une fois hébergé, ajoutez son adresse dans GitHub : Settings, Secrets and variables, Actions, onglet **Variables**, nom `API_URL`.
2. **Le paiement de la partie code : choisi.** Vous avez choisi le paiement intégré de Google (Google Play Billing). Google prend une commission de 15 % sur le premier million de dollars encaissé par an. La Côte d'Ivoire fait partie des pays où l'on peut vendre sur Google Play, avec des versements en dollars.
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
6 bis. **Créer l'achat intégré et brancher le serveur** (une seule fois) :
   - **Profil de paiement :** dans Play Console, « Paramètres » puis « Profil de paiement », créez votre profil marchand et ajoutez votre compte bancaire pour recevoir l'argent.
   - **Produit :** après avoir envoyé un premier fichier AAB (même en test interne), ouvrez « Monétiser » puis « Produits » puis « Produits intégrés ». Créez le produit avec l'identifiant exact `acces_code`, le nom « Accès complet au code », une description courte, puis votre prix en FCFA. Activez-le.
   - **Clé du serveur :** dans Google Cloud Console, créez un projet, activez « Google Play Android Developer API », puis créez un compte de service et téléchargez sa clé au format JSON. Dans Play Console, « Utilisateurs et autorisations », invitez l'adresse du compte de service avec les droits « Afficher les données financières » et « Gérer les commandes et les abonnements ».
   - **Render :** dans le service mondial-code-serveur, onglet « Environment », ajoutez `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` et collez tout le contenu du fichier JSON. Ne l'envoyez à personne et ne le mettez jamais sur GitHub.
   - **Essai sans payer :** dans « Paramètres » puis « Test de licence », ajoutez votre adresse Gmail. Vos achats d'essai sont alors gratuits ; ils apparaissent comme « Achat de test » dans l'espace admin.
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
