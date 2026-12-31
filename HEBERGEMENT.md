# Mettre le serveur Mondial Code en ligne sur Render

Le serveur et l'espace admin partent ensemble, à la même adresse :

- l'API pour l'appli : `https://mondial-code-serveur.onrender.com` (en ligne depuis le 30 déc. 2026)
- l'espace admin : `https://mondial-code-serveur.onrender.com/admin/`

Tout est déjà réglé dans `render.yaml` : région Francfort, petit serveur de 0,5 processeur et 512 Mo (7 $ par mois), disque de 1 Go
pour les données (0,25 $ par mois), https automatique, contrôle de santé sur `/api/sante`.

## Vos étapes (environ 15 minutes)

1. Allez sur **render.com** et créez un compte avec le bouton **GitHub**, en vous connectant avec votre compte GitHub.
2. Dans **Billing**, ajoutez une carte Visa ou Mastercard qui accepte les paiements en ligne en dollars.
3. Cliquez sur **New**, puis **Blueprint**. Choisissez le dépôt **code-app.** et laissez la branche **main**.
4. Render lit le fichier `render.yaml` et vous demande deux valeurs :
   - **ADMIN_TELEPHONE** : le numéro de téléphone du compte administrateur ;
   - **ADMIN_MOT_DE_PASSE** : un mot de passe de 10 caractères au moins, que vous gardez pour vous.
     Vous le changerez ensuite dans l'espace admin.
5. Cliquez sur **Apply**. Après quelques minutes, le service **mondial-code-serveur** affiche **Live**.
6. Copiez l'adresse affichée en haut du service (elle finit par `.onrender.com`) et envoyez-la à Claude.

Ne communiquez jamais le mot de passe administrateur, ni dans une conversation ni par message.

## Ce qui se fait ensuite

- **Fait le 30 déc. 2026 à 16:05 :** variable GitHub `API_URL` ajoutée. Pour la changer un jour : dépôt code-app., Settings, Secrets and variables, Actions,
  onglet **Variables**, bouton **New repository variable** : nom `API_URL`, valeur
  `https://mondial-code-serveur.onrender.com`. L'APK, la version iPhone et les versions pour les stores
  sont alors branchés sur le vrai serveur au prochain envoi de code.
- **PUBLIC_URL** et **CORS_ORIGINS** sont déjà dans `render.yaml` : Render les ajoute tout seul
  (onglet **Environment** du service pour vérifier).
- Les clés de paiement (voir `server/README.md`, partie « Paiement automatique ») s'ajoutent au même endroit
  quand vos comptes marchands sont ouverts.

Les données sont sur le disque de Render et une copie datée est faite chaque jour dans le même dossier.
Chaque envoi de code sur la branche main met le serveur à jour tout seul.

## Mot de passe admin oublié

1. Sur render.com, ouvrez le service **mondial-code-serveur**, puis **Environment**.
2. À la ligne **ADMIN_MOT_DE_PASSE**, tapez un nouveau mot de passe (10 caractères au moins), puis enregistrez.
3. Attendez que le service affiche de nouveau **Live** (quelques minutes).
4. Connectez-vous sur `https://mondial-code-serveur.onrender.com/admin/` avec le numéro de **ADMIN_TELEPHONE**
   et le nouveau mot de passe. Les comptes et les données restent sur le disque de Render.

## Alertes immédiates (Firebase, gratuit)

Sans Firebase, l'appli Android vérifie les nouveaux messages environ toutes les 15 minutes. Avec Firebase, l'alerte arrive tout de suite, avec son et pastille, même appli fermée.

1. Sur https://console.firebase.google.com, créez un projet « Mondial Code » (sans Google Analytics, c'est inutile ici).
2. Ajoutez une appli **Android** avec l'identifiant `ci.mondialcode.app`. Vous n'avez pas besoin de télécharger le fichier google-services.json.
3. Dans **Paramètres du projet > Général**, notez : la clé d'API Web, l'ID du projet, le numéro du projet (= ID de l'expéditeur) et l'ID de l'appli Android (commence par `1:`).
4. Sur GitHub, dépôt **code-app.** > Settings > Secrets and variables > Actions > onglet **Variables** (l'onglet **Secrets** marche aussi), ajoutez, avec exactement ces noms :
   - `FIREBASE_API_KEY`
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_SENDER_ID`
   - `FIREBASE_ANDROID_APP_ID`
5. Dans Firebase, **Paramètres du projet > Comptes de service > Générer une nouvelle clé privée**. Ouvrez le fichier téléchargé, copiez tout son contenu.
6. Sur Render, service **mondial-code-serveur** > **Environment**, ajoutez `FIREBASE_SERVICE_ACCOUNT_JSON` et collez ce contenu. Enregistrez, attendez **Live**. Ne partagez jamais ce fichier.
7. Envoyez un petit changement de code (ou demandez-le-moi) pour que GitHub refasse l'APK avec Firebase.

Pour l'iPhone (plus tard, avec le compte Apple Developer) : ajoutez une appli **iOS** `ci.mondialcode.app` dans Firebase, mettez son ID dans la variable `FIREBASE_IOS_APP_ID`, activez **Push Notifications** sur l'identifiant de l'appli chez Apple et déposez la clé APNs dans Firebase (Paramètres > Cloud Messaging).
