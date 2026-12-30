
## Sécurité en production
- `JWT_SECRET` : 32 caractères au moins, à garder secret (jamais dans le dépôt). `openssl rand -hex 32`.
- `NODE_ENV=production`, `FORCE_HTTPS=1` et `TRUST_PROXY=1` derrière l'hébergeur : toute demande en http est refusée.
- `CORS_ORIGINS` : seulement l'adresse de l'espace admin (jamais `*`).
- Comptes : mots de passe hachés (scrypt), mots de passe trop faciles refusés, 5 essais faux bloquent le numéro 15 minutes, 20 essais par adresse en 15 minutes, 300 appels par minute et par adresse.
- Sessions : 30 jours pour l'élève, 12 heures pour l'équipe ; coupées dès que le mot de passe change, que le rôle change ou que le compte est désactivé.
- Paiements : l'élève déclare seulement une référence ; seul l'administrateur ou le gestionnaire valide, et le montant ne peut pas dépasser le reste à payer.

## Paiement automatique (Wave et Orange Money)

Sans clés, le paiement automatique reste fermé et l'élève paie avec la référence (validation dans l'espace admin, page Paiements et reçus). Les clés se mettent **uniquement** dans les variables d'environnement de l'hébergeur, jamais dans le dépôt.

| Variable | Rôle |
|---|---|
| `PUBLIC_URL` | Adresse https du serveur, par exemple `https://api.ovolant.ci` (obligatoire : sans https, rien ne s'ouvre) |
| `WAVE_API_KEY` | Clé API Wave Business avec le droit « Checkout API » |
| `WAVE_WEBHOOK_SECRET` | Secret de signature du webhook Wave (méthode « signing secret ») |
| `CINETPAY_APIKEY`, `CINETPAY_SITE_ID`, `CINETPAY_SECRET_KEY` | Clés du compte marchand CinetPay (menu Intégrations), pour Orange Money |

Adresses à déclarer chez les fournisseurs :
- Wave Business > Développeurs > Webhooks : `PUBLIC_URL/api/paiements/wave/webhook`, événement `checkout.session.completed`.
- CinetPay : rien à déclarer, le serveur envoie lui-même `PUBLIC_URL/api/paiements/cinetpay/notification`.

Sécurité : le montant vient toujours du serveur ; le webhook Wave est refusé sans signature valide ou s'il a plus de 5 minutes ; une notification CinetPay est refusée sans jeton `x-token` valide, puis le serveur redemande l'état du paiement à CinetPay avant d'enregistrer ; chaque paiement ne compte qu'une fois ; un montant différent passe « À vérifier » sans ouvrir l'accès.

## Achats intégrés (Google Play et App Store)

L'accès complet au code (cours, panneaux, quiz) s'achète dans l'appli installée depuis un store. L'appli envoie seulement le jeton d'achat (Google) ou le numéro de transaction (Apple) ; le serveur redemande l'achat au store avec ses propres clés, l'accepte une seule fois pour un seul compte, puis ouvre l'accès (notification « Accès complet débloqué »). Les achats Google sont confirmés auprès de Google (sinon Google les rembourse au bout de 3 jours). Liste dans l'espace admin, page « Achats dans les stores ».

Sans clés, les achats restent fermés et le bouton n'apparaît pas dans l'appli. Variables, à mettre **uniquement** chez l'hébergeur :

- `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` : contenu complet du fichier JSON du compte de service (API Google Play Android Developer).
- `GOOGLE_PLAY_PACKAGE` : facultatif, `ci.mondialcode.app` par défaut.
- `APPLE_IAP_KEY_ID`, `APPLE_IAP_ISSUER_ID`, `APPLE_IAP_PRIVATE_KEY` : clé « Achat intégré » d'App Store Connect (contenu du fichier `.p8`).
- `APPLE_BUNDLE_ID` : facultatif, `ci.mondialcode.app` par défaut.
- `STORE_PRODUIT_CODE` : facultatif, `acces_code` par défaut (identifiant du produit dans les deux stores).

Les remboursements faits par Google ou Apple ne retirent pas encore l'accès tout seuls : à suivre dans Play Console et App Store Connect.

