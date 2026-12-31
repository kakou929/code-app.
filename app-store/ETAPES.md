# Mettre Mondial Code sur l'App Store : ce qui est prêt, ce qui reste à vous

## Déjà prêt

- **Projet iPhone :** identifiant `ci.mondialcode.app`, nom Mondial Code, version 1.0.0, iPhone seulement (pas iPad, donc pas de captures iPad à fournir), icône sans transparence, message d'autorisation pour la position, chiffrement déclaré « standard » (pas de formulaire d'exportation à remplir).
- **Fabrication sur GitHub :** le job `app-store` du fichier `.github/workflows/appli-code.yml`. Il signe l'appli, la fabrique (fichier IPA) et l'envoie sur App Store Connect pour TestFlight. Il ne tourne que quand vous le lancez à la main, et seulement une fois vos clés Apple ajoutées.
- **Fiche App Store :** textes, mots-clés, catégorie et réponses de confidentialité dans `FICHE.md`, 5 captures dans `captures/`.
- **Politique de confidentialité :** brouillon dans `CONFIDENTIALITE.md`, à compléter et à faire relire.
- **Suppression du compte :** déjà dans l'appli (onglet Profil), Apple l'exige.
- **Pages en ligne :** confidentialité https://kakou929.github.io/code-app./confidentialite/ et aide https://kakou929.github.io/code-app./aide/ (nom d'entreprise et adresse à compléter).
- **Alertes immédiates :** l'appli iPhone est prête pour Firebase (projet « code-app » créé le 31 déc. 2026). Le droit « Push Notifications » est ajouté tout seul à la signature quand votre profil Apple le permet (étapes 2, 4 et 7 bis).
- **Sans filigrane :** le filigrane « copie interdite » a été retiré de l'appli (31 déc. 2026).

## À décider avant d'envoyer l'appli à Apple

1. **Le serveur est en ligne : réglé.** https://mondial-code-serveur.onrender.com depuis le 30 déc. 2026, et la variable GitHub `API_URL` est en place.
2. **Le paiement de la partie code : réglé.** Vous avez choisi le code gratuit (30 déc. 2026) : aucun achat intégré à créer. Wave et Orange Money servent seulement à payer la formule, c'est-à-dire la formation et la conduite à l'auto-école, un service réel hors de l'appli, ce qu'Apple accepte.
3. **La photo de l'accueil :** vous devez en avoir les droits.

## Vos étapes (dans l'ordre)

1. **Ouvrir un compte Apple Developer** sur developer.apple.com, à votre nom ou à celui de votre entreprise. Il coûte 99 dollars par an. Pour une entreprise, Apple demande un numéro D-U-N-S.
2. **Créer l'identifiant de l'appli** dans « Certificates, Identifiers & Profiles », rubrique Identifiers : type App IDs, identifiant `ci.mondialcode.app`. Dans la liste des capacités, **cochez Push Notifications** (pour les alertes immédiates).
3. **Créer un certificat « Apple Distribution ».** Il faut un Mac pour l'exporter en fichier `.p12`, avec un mot de passe que vous choisissez.
4. **Créer un profil « App Store »** pour `ci.mondialcode.app` avec ce certificat, puis le télécharger (fichier `.mobileprovision`). Créez-le **après** avoir coché Push Notifications, sinon refaites-le.
5. **Créer l'appli dans App Store Connect** (appstoreconnect.apple.com, « Apps », bouton +) avec le nom, l'identifiant `ci.mondialcode.app` et le SKU de `FICHE.md`.
6. **Créer une clé d'API App Store Connect** (« Utilisateurs et accès », onglet « Intégrations », rôle « App Manager »). Notez son identifiant, l'identifiant de l'émetteur et téléchargez le fichier `.p8` (une seule fois possible).
7. **Ajouter les secrets dans GitHub** : dépôt code-app., Settings, Secrets and variables, Actions.
   - Onglet **Secrets** :
     - `CERTIFICAT_P12_BASE64` : le fichier `.p12` converti en base64 (sur Mac : `base64 -i certificat.p12 | pbcopy`)
     - `CERTIFICAT_MDP` : le mot de passe du `.p12`
     - `PROFIL_BASE64` : le fichier `.mobileprovision` en base64
     - `APPLE_TEAM_ID` : votre identifiant d'équipe (10 caractères, page Membership)
     - `ASC_KEY_ID`, `ASC_ISSUER_ID` : les identifiants de la clé d'API
     - `ASC_PRIVATE_KEY` : tout le contenu du fichier `.p8`
   - Onglet **Variables** :
     - `API_URL` : l'adresse du serveur Mondial Code en ligne
7 bis. **Alertes immédiates sur iPhone (Firebase)** :
   - Chez Apple, « Certificates, Identifiers & Profiles », rubrique **Keys**, bouton + : cochez **Apple Push Notifications service (APNs)**, enregistrez, téléchargez le fichier `.p8` (une seule fois possible) et notez son identifiant (Key ID).
   - Dans Firebase (projet « code-app »), **Paramètres du projet**, onglet **Général**, **Ajouter une application**, icône **Apple** : identifiant `ci.mondialcode.app`. Ignorez le fichier GoogleService-Info.plist.
   - Toujours dans Firebase, **Paramètres du projet**, onglet **Cloud Messaging**, rubrique de l'appli Apple : **Importer** la clé d'authentification APNs (le fichier `.p8`, son Key ID et votre Team ID).
   - Dans GitHub, onglet **Variables**, ajoutez `FIREBASE_IOS_APP_ID` : l'**ID de l'application** Apple affiché dans Firebase (il commence par `1:` et contient `:ios:`).
8. **Lancer la fabrication** : onglet Actions, « Appli Code », Run workflow, cocher `app_store`, puis Run. Au bout de 15 à 30 minutes, la version arrive dans App Store Connect, rubrique TestFlight.
8 bis. **Seulement si le code redevient payant un jour** (à ne pas faire pour l'instant) : créer l'achat intégré et brancher le serveur. Il faudra aussi rallumer l'achat dans l'appli (`App.codeGratuit` et `App.achatsStores` dans `flutter/lib/config.dart`).
   - **Contrat et banque :** dans App Store Connect, « Accords, taxes et banque », signez le contrat « Paid Apps » et ajoutez vos informations bancaires et fiscales.
   - **Produit :** dans l'appli, « Monétisation » puis « Achats intégrés », créez un achat de type « Non consommable » avec l'identifiant exact `acces_code`, le nom « Accès complet au code » et votre prix. Ajoutez la capture demandée par Apple.
   - **Clé du serveur :** « Utilisateurs et accès », onglet « Intégrations », rubrique « Achat intégré », créez une clé et téléchargez le fichier `.p8` (une seule fois possible). Notez son identifiant et l'identifiant de l'émetteur.
   - **Render :** dans le service mondial-code-serveur, onglet « Environment », ajoutez `APPLE_IAP_KEY_ID`, `APPLE_IAP_ISSUER_ID` et `APPLE_IAP_PRIVATE_KEY` (tout le contenu du fichier `.p8`). Ne les mettez jamais sur GitHub.
   - **Essai sans payer :** créez un « testeur Sandbox » dans « Utilisateurs et accès » et achetez avec ce compte depuis TestFlight.
9. **Tester avec TestFlight** sur votre iPhone (appli TestFlight d'Apple).
10. **Remplir la fiche** avec `FICHE.md` et `captures/`, mettre en ligne la politique de confidentialité et ajouter son adresse, puis envoyer en vérification. Apple répond en général en 1 à 3 jours.

Je peux vous accompagner à chaque étape. Je ne peux pas ouvrir le compte, payer ni signer à votre place.
