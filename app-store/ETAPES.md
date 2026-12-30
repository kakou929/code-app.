# Mettre Mondial Code sur l'App Store : ce qui est prêt, ce qui reste à vous

## Déjà prêt

- **Projet iPhone :** identifiant `ci.mondialcode.app`, nom Mondial Code, version 1.0.0, iPhone seulement (pas iPad, donc pas de captures iPad à fournir), icône sans transparence, message d'autorisation pour la position, chiffrement déclaré « standard » (pas de formulaire d'exportation à remplir).
- **Fabrication sur GitHub :** le job `app-store` du fichier `.github/workflows/appli-code.yml`. Il signe l'appli, la fabrique (fichier IPA) et l'envoie sur App Store Connect pour TestFlight. Il ne tourne que quand vous le lancez à la main, et seulement une fois vos clés Apple ajoutées.
- **Fiche App Store :** textes, mots-clés, catégorie et réponses de confidentialité dans `FICHE.md`, 5 captures dans `captures/`.
- **Politique de confidentialité :** brouillon dans `CONFIDENTIALITE.md`, à compléter et à faire relire.
- **Suppression du compte :** déjà dans l'appli (onglet Profil), Apple l'exige.

## À décider avant d'envoyer l'appli à Apple

1. **Le serveur doit être en ligne.** Apple refuse une appli en mode démo. Il faut héberger le serveur Node.js et me donner son adresse.
2. **Le paiement des formules.** Apple impose son propre système de paiement (achats intégrés, avec une commission de 15 à 30 %) pour tout ce qui débloque du contenu dans l'appli, comme l'accès illimité aux cours et aux panneaux. Les leçons de conduite et la voiture, qui sont des services réels, peuvent être payées en dehors d'Apple. Trois choix possibles :
   - laisser les cours et les panneaux gratuits sur iPhone, et ne faire payer que la conduite ;
   - ajouter les achats intégrés d'Apple pour la partie code ;
   - présenter la formule comme un service de l'auto-école, payé auprès d'elle (Apple peut le refuser).

   Le paiement automatique Wave et Orange Money déjà dans l'appli reste permis pour la conduite et la voiture. Pour la partie code, il faudra suivre le choix ci-dessus. Google Play pose la même règle (voir `../play-store/ETAPES.md`), donc le plus simple est de faire le même choix sur les deux stores.
3. **La photo de l'accueil :** vous devez en avoir les droits.

## Vos étapes (dans l'ordre)

1. **Ouvrir un compte Apple Developer** sur developer.apple.com, à votre nom ou à celui de votre entreprise. Il coûte 99 dollars par an. Pour une entreprise, Apple demande un numéro D-U-N-S.
2. **Créer l'identifiant de l'appli** dans « Certificates, Identifiers & Profiles », rubrique Identifiers : type App IDs, identifiant `ci.mondialcode.app`.
3. **Créer un certificat « Apple Distribution ».** Il faut un Mac pour l'exporter en fichier `.p12`, avec un mot de passe que vous choisissez.
4. **Créer un profil « App Store »** pour `ci.mondialcode.app` avec ce certificat, puis le télécharger (fichier `.mobileprovision`).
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
8. **Lancer la fabrication** : onglet Actions, « Appli Code », Run workflow, cocher `app_store`, puis Run. Au bout de 15 à 30 minutes, la version arrive dans App Store Connect, rubrique TestFlight.
9. **Tester avec TestFlight** sur votre iPhone (appli TestFlight d'Apple).
10. **Remplir la fiche** avec `FICHE.md` et `captures/`, mettre en ligne la politique de confidentialité et ajouter son adresse, puis envoyer en vérification. Apple répond en général en 1 à 3 jours.

Je peux vous accompagner à chaque étape. Je ne peux pas ouvrir le compte, payer ni signer à votre place.
