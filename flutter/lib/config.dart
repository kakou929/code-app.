// Réglages de l'appli. À compléter avant la publication.

/// Adresse du serveur Node.js, donnée au moment de la compilation :
/// `flutter build apk --dart-define=API_URL=https://api.exemple.ci`
/// Vide = appli sans serveur (tout reste sur le téléphone).
const String kApiUrl = String.fromEnvironment('API_URL');

/// `--dart-define=DEMO=true` : serveur simulé dans l'appli, pour l'aperçu web uniquement.
const bool kDemo = bool.fromEnvironment('DEMO');
/// Fabrication des captures des fiches Google Play et App Store : sans filigrane.
const bool kCaptures = bool.fromEnvironment('CAPTURES');

/// Appli séparée « Mondial Moniteur » (--dart-define=MONITEUR=true) : seulement l'espace moniteur, même serveur.
const bool kAppliMoniteur = bool.fromEnvironment('MONITEUR');

/// Vrai quand l'appli travaille avec un serveur (réel ou simulé).
const bool kEnLigne = kApiUrl != '' || kDemo;

class App {
  static const nom = kAppliMoniteur ? 'Mondial Moniteur' : 'Mondial Code';
  static const slogan = 'Le code et la conduite, au même endroit';

  /// Numéro du service d'aide, au format international sans espaces, par exemple '2250700000000'.
  /// Avec un serveur, le numéro saisi dans l'espace admin remplace celui-ci.
  static const telephoneAide = '2250788005332';
  static const version = '1.0.0';

  /// Formule mise en avant sur la page « Nos offres ».
  static const formule = 'Code + conduite';
  static const prixFormule = 35000;

  /// Lien de paiement de la formule (Wave, Orange Money, etc.), en https.
  /// Laisser vide tant qu'il n'est pas choisi : le bouton Payer reste grisé.
  /// Avec un serveur, le lien saisi dans l'espace admin remplace celui-ci.
  static const lienPaiement = '';

  /// Code de la route gratuit pour tous (choix du 30 déc. 2026) : cours, panneaux et questions
  /// s'ouvrent sans formule ni achat. Remettre false pour revenir à la limite [gratuits].
  /// Filigrane « copie interdite » au nom de l'élève sur tout l'écran : retiré à la demande de l'auto-école (31 déc.).
  /// Le blocage des captures d'écran sur Android et l'avertissement sur iPhone restent en place.
  static const bool filigrane = false;

  static bool codeGratuit = true;

  /// Achat « accès complet au code » dans Google Play et l'App Store. Coupé tant que le code est gratuit ;
  /// le code de l'achat reste en place (services/achats.dart, serveur achats-stores.js).
  static const achatsStores = false;

  /// Panneaux et leçons gratuits avant le paiement d'une formule, quand [codeGratuit] vaut false.
  static const gratuits = 5;
}

/// Format de l'examen théorique utilisé dans l'appli (à confirmer auprès de la DGTTC).
class Examen {
  static const questions = 40;
  static const reussite = 35;
  static const dureeMinutes = 30;
}
