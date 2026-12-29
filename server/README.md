
## Sécurité en production
- `JWT_SECRET` : 32 caractères au moins, à garder secret (jamais dans le dépôt). `openssl rand -hex 32`.
- `NODE_ENV=production`, `FORCE_HTTPS=1` et `TRUST_PROXY=1` derrière l'hébergeur : toute demande en http est refusée.
- `CORS_ORIGINS` : seulement l'adresse de l'espace admin (jamais `*`).
- Comptes : mots de passe hachés (scrypt), mots de passe trop faciles refusés, 5 essais faux bloquent le numéro 15 minutes, 20 essais par adresse en 15 minutes, 300 appels par minute et par adresse.
- Sessions : 30 jours pour l'élève, 12 heures pour l'équipe ; coupées dès que le mot de passe change, que le rôle change ou que le compte est désactivé.
- Paiements : l'élève déclare seulement une référence ; seul l'administrateur ou le gestionnaire valide, et le montant ne peut pas dépasser le reste à payer.
