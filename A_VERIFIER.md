# À vérifier avant la publication

Les règles viennent de sources secondaires (presse, sites spécialisés) consultées le 26/12/2026.
Elles doivent être confirmées par un moniteur agréé ou la DGTTC.

## Format de l'examen
- 40 questions, 35 bonnes réponses, 30 minutes (src/config.ts) : source blog.iambeezy.app, non confirmé par servicepublic.gouv.ci.

## Règles citées dans les questions et les cours
- Vitesse en agglomération : 50 km/h (questions ro01, cours vit-limites). Hors agglomération et autoroute : non chiffré dans l'appli faute de source officielle.
- Alcool : présentation au procureur à partir de 0,80 g/l depuis le 1er décembre 2024 (co05, cond-alcool). Source : le360.ma.
- Permis à points : capital de 12 points, arrêté du 27 février 2023 (co10, cond-points). Source : erooamba.com.
- Amendes pour excès de vitesse, décret n° 2022-631 : 2 000 / 3 000 / 5 000 / 10 000 FCFA (di03). Source : koaci.com (janvier 2023). Montants susceptibles d'avoir changé.
- Numéros d'urgence : pompiers 180, SAMU 185, police 110 / 111 / 170.
- Panneaux de danger placés à environ 150 m hors agglomération (sig-formes) : règle de la convention de Vienne, à confirmer.
- Catégories de permis : B = jusqu'à 3 500 kg et 8 places en plus du conducteur (co08). Source : Fraternité Matin, 2021.

## Contenu à fournir
- Numéro du service d'aide : src/config.ts (telephoneAide). Les boutons Appeler et WhatsApp restent grisés tant qu'il est vide.
- Vraies auto-écoles partenaires, offres, prix et numéros : src/data/partners.ts (actuellement des exemples).
- Questions officielles ou relues par un moniteur : src/data/questions.ts.

## Mise en production
- Héberger le serveur (server/) avec HTTPS et un disque permanent, puis mettre son adresse dans eas.json et .env.
- Créer le premier compte administrateur (ADMIN_TELEPHONE et ADMIN_MOT_DE_PASSE, ou npm run creer-admin).
- Saisir les vraies auto-écoles et leurs offres dans l'espace admin, puis ajouter l'équipe et un compte « Auto-école » pour chacune.
- Faire relire la page Conditions et confidentialité (données personnelles des élèves) par un juriste, au regard de la loi ivoirienne sur les données personnelles (ARTCI).

## Ajouts du 27 décembre (panneaux de danger et leçons)
- 16 panneaux de danger ajoutés d'après la liste de l'article Wikipédia « Road signs in France » (signalisation française, proche de celle de la Côte d'Ivoire, convention de Vienne). À faire vérifier : traversée de bus et de tramway, pont mobile, avions à basse altitude sont peu utiles à Abidjan. Dessins et textes écrits pour Code.
- Leçons ajoutées : panneaux de danger, passages à niveau, pluie et nuit, panne ou accident (triangle à environ 30 m), ceinture, casque et enfants. À faire relire par un moniteur, surtout : distance du triangle, siège enfant et âge pour l'avant, casque du passager de moto.

## Contenu officiel du 29 décembre (cours et panneaux)

Sources utilisées :
- Décret n° 2016-864 du 3 novembre 2016 relatif à l'usage des voies routières ouvertes à la circulation publique (dépassement, priorités, giratoire, stop, passages à niveau, feux, stationnement, autoroute, permis, piétons).
- Décret n° 2022-631 du 3 août 2022 (montants des amendes).
- Ministère des Transports (transports.gouv.ci) : permis à points, entré en vigueur le 1er mars 2023 (12 points, retraits de 2, 3, 4 ou 6 points, récupération).

Non trouvés dans un texte officiel, à faire confirmer par un moniteur :
- Les vitesses maximales par type de route citées dans les cours (ville, route, autoroute).
- Les règles sur la ceinture, le casque et le transport des enfants (sauf l'amende enfant de moins de 5 ans sur un deux-roues, décret 2022-631).
- Le format de l'examen (40 questions, 35 bonnes réponses).
- Les numéros d'urgence (180 pompiers, 185 SAMU, 110/111/170 police).
- Les dessins des 93 panneaux suivent le modèle international (Convention de Vienne) utilisé en Côte d'Ivoire ; un moniteur doit relire chaque explication simple avant la publication.

## Paiement Wave et Orange Money
- Les numéros affichés dans l'aperçu sont des exemples. Il faut ouvrir un compte marchand Wave Business et un compte marchand Orange Money, puis saisir les numéros dans l'espace admin > Réglages.
- Aujourd'hui l'élève paie lui-même puis envoie la référence ; l'équipe vérifie sur son compte marchand et valide dans l'espace admin > Paiements (reçu, notification et reste à payer automatiques). Un paiement validé automatiquement demanderait l'API marchande de Wave ou d'Orange, avec contrat.

## Photos
- Les sites de photos libres (Unsplash, Pexels, Wikimedia) ne sont pas joignables depuis l'environnement de travail. Les photos des encarts se changent dans l'espace admin > Images des rubriques.
