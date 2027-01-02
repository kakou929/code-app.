// État de l'appli : progression du code, compte élève, auto-écoles, conduite.
// Avec un serveur (API_URL) : compte en ligne, offres et demandes du serveur, progression synchronisée.
// Sans serveur : tout reste sur le téléphone (profil local, offres d'exemple).
import 'dart:async';
import 'dart:math';
import 'package:flutter/foundation.dart';
import '../config.dart';
import '../content.dart';
import '../logic/calendrier.dart';
import '../logic/quiz.dart';
import '../models.dart';
import '../services/achats.dart';
import '../services/api.dart';
import '../services/pastille.dart';
import '../services/rappels.dart';
import '../services/push.dart';
import '../services/veille_messages.dart';
import '../services/storage.dart';

class Session {
  final String jeton;
  final Map<String, dynamic> utilisateur;
  const Session(this.jeton, this.utilisateur);
  factory Session.fromJson(Map<String, dynamic> j) => Session(j['jeton'], Map<String, dynamic>.from(j['utilisateur']));
  Map<String, dynamic> toJson() => {'jeton': jeton, 'utilisateur': utilisateur};
  String get role => utilisateur['role'] ?? '';
}

class SuiviVehicule {
  final String statut, reponse;
  final Point? depart, arrivee, position;
  final String? positionLe;
  const SuiviVehicule({required this.statut, this.reponse = '', this.depart, this.arrivee, this.position, this.positionLe});
  factory SuiviVehicule.fromJson(Map<String, dynamic> j) {
    Point? p(Object? v) => v is Map ? Point.fromJson(Map<String, dynamic>.from(v)) : null;
    return SuiviVehicule(statut: '${j['statut']}', reponse: '${j['reponse'] ?? ''}', depart: p(j['depart']), arrivee: p(j['arrivee']), position: p(j['position']),
        positionLe: j['position'] is Map ? '${(j['position'] as Map)['le'] ?? ''}' : null);
  }
}

const formulesParDefaut = [
  Formule('code-conduite', 'Code + conduite', 35000, details: ['Formation au code et à la conduite', 'Ouverture et suivi de ton dossier', "Plus rien d'autre à payer à l'auto-école"]),
  Formule('abcde', 'Catégories A, B, C, D et E', 110000, versements: [50000, 30000, 30000], details: ['Toutes les catégories de permis', 'Formation code et conduite']),
  Formule('ab', 'Catégories A et B', 85000, details: ['Permis moto et voiture', 'Formation code et conduite']),
  Formule('a', 'Catégorie A', 65000, details: ['Permis moto', 'Formation code et conduite']),
];

const _cle = 'code.v1', _cleSession = 'code.session', _cleEcoles = 'code.ecoles', _cleImages = 'code.images', _cleConfig = 'code.config', _cleCours = 'code.cours', _cleQuestions = 'code.questions', _cleCalendrier = 'code.calendrier', _cleAffiches = 'code.affiches', _cleAffichesVues = 'code.affichesVues';

class AppState extends ChangeNotifier {
  AppState({required this.content, required this.storage, Backend? backend, Boutique? boutique}) : backend = backend ?? Backend.create(), boutique = boutique ?? Boutique.creer();

  final Content content;
  final Storage storage;
  final Backend? backend;

  /// Achats intégrés Google Play / App Store (accès complet au code). Absent sur le web et en démo.
  final Boutique? boutique;
  Map<String, dynamic> _achatsConfig = const {};
  StreamSubscription<AchatStore>? _ecouteAchats;
  bool achatEnCours = false;
  String achatMessage = '';

  Progress progress = const Progress();
  Profil? profil;
  Conduite conduite = const Conduite();
  int majLe = 0;
  Session? session;
  late List<AutoEcole> autoEcoles = backend == null ? content.autoEcolesExemple : [];
  String telephoneAide = App.telephoneAide;
  String lienPaiement = App.lienPaiement;
  int prixFormule = App.prixFormule;

  /// Numéros et lien des comptes marchands Wave et Orange Money (réglés dans l'espace admin).
  String waveNumero = '', waveLien = '', orangeNumero = '';
  /// Frais du permis payés en dehors de l'auto-école, affichés sous la formule 35 000 F.
  int fraisVisite = 21100, fraisPermis = 12500;
  /// Dates de visite médicale, du code et de la conduite, et où en est l'élève aujourd'hui.
  CalEtat calendrier = CalEtat.vide;
  /// Paiement automatique ouvert sur le serveur (clés du fournisseur réglées chez l'hébergeur).
  Map<String, bool> paiementAuto = const {'wave': false, 'orange': false};

  /// Notes données par le moniteur ou l'équipe, la plus récente d'abord.
  List<NoteEleve> notes = [];
  /// Notes chiffrées seulement : un commentaire du moniteur sans note ne compte pas dans la moyenne.
  List<NoteEleve> get notesChiffrees => [for (final n in notes) if (n.note != null) n];
  double? get moyenneNotes => notesChiffrees.isEmpty ? null : (notesChiffrees.fold<double>(0, (a, n) => a + n.note!) / notesChiffrees.length * 10).round() / 10;

  /// Tarif du trajet en véhicule (réglé dans l'espace admin).
  int prixPriseEnCharge = 1000, prixKm = 300;

  /// Formules proposées (remplacées par celles du serveur au chargement).
  List<Formule> formules = formulesParDefaut;

  /// Formules et versements de l'élève connecté.
  List<Commande> commandes = [];

  /// Notifications, messages avec l'équipe et attestations de l'élève connecté.
  List<NotifEleve> notifications = [];
  List<MessageEleve> messages = [];
  List<AttestationEleve> attestations = [];
  int get notificationsNonLues => notifications.where((n) => !n.lu).length;
  int get messagesNonLus => messages.where((m) => m.deLEquipe && !m.lu).length;

  /// Nombre affiché sur l'icône de l'appli : messages et nouvelles non lus (programme du jour à part).
  int get nonLusIcone => messagesNonLus + notifications.where((n) => !n.lu && n.type != 'programme').length;
  bool _echangesCharges = false;

  @override
  void notifyListeners() {
    super.notifyListeners();
    if (session == null) {
      _echangesCharges = false;
      unawaited(Pastille.mettre(0));
    } else if (session!.role == 'eleve' && _echangesCharges) {
      unawaited(Pastille.mettre(nonLusIcone));
    }
  }

  /// Temps passé dans l'appli depuis la dernière mise au propre de [Progress.secondes].
  final Stopwatch _chrono = Stopwatch();

  /// Images des rubriques choisies dans l'espace admin (clé de rubrique → adresse complète).
  Map<String, String> images = {};
  String? image(String cle) => images[cle];

  /// Affiches des offres lancées depuis l'espace admin, la plus récente en premier.
  List<AfficheOffre> affiches = [];

  /// Première affiche que l'élève n'a pas encore vue en grand (fenêtre « Nouvelle offre »).
  AfficheOffre? get nouvelleAffiche {
    final vues = (storage.lire<List<dynamic>>(_cleAffichesVues) ?? const []).map((e) => '$e').toSet();
    for (final a in affiches) {
      if (!vues.contains(a.id)) return a;
    }
    return null;
  }

  Future<void> marquerAfficheVue(String id) async {
    final vues = (storage.lire<List<dynamic>>(_cleAffichesVues) ?? const []).map((e) => '$e').toList();
    if (vues.contains(id)) return;
    vues.add(id);
    await storage.ecrire(_cleAffichesVues, vues.length > 200 ? vues.sublist(vues.length - 200) : vues);
    notifyListeners();
  }

  void _appliquerAffiches(List<dynamic>? l) {
    if (l == null) return;
    try {
      affiches = [for (final x in l) AfficheOffre.fromJson(Map<String, dynamic>.from(x), backend!.absolu)];
    } catch (_) {
      // Réponse inattendue : on garde les affiches déjà affichées.
    }
  }

  /// Affiches lancées, relues sur le serveur (à l'ouverture et quand l'appli revient au premier plan).
  Future<void> rafraichirAffiches() async {
    if (!enLigne) return;
    try {
      final l = await backend!.call('GET', '/affiches') as List;
      _appliquerAffiches(l);
      await storage.ecrire(_cleAffiches, l);
      notifyListeners();
    } catch (_) {
      // Hors connexion ou serveur ancien : on garde les affiches en cache.
    }
  }
  Timer? _synchro;

  bool get enLigne => backend != null;
  bool get connecte => session != null;
  List<Question> get questions => content.questions;

  /// Chargement : données locales, session, puis données du serveur.
  Future<void> charger() async {
    final d = storage.lire<Map<String, dynamic>>(_cle) ?? {};
    progress = Progress.fromJson(d['progress'] as Map<String, dynamic>?);
    profil = d['profil'] == null ? null : Profil.fromJson(Map<String, dynamic>.from(d['profil']));
    conduite = Conduite.fromJson(d['conduite'] as Map<String, dynamic>?);
    majLe = (d['majLe'] as num?)?.round() ?? 0;
    final cal = storage.lire<Map<String, dynamic>>(_cleCalendrier);
    if (cal != null) calendrier = CalEtat.fromJson(cal);
    unawaited(Rappels.planifier(calendrier, content));
    if (enLigne) {
      final s = storage.lire<Map<String, dynamic>>(_cleSession);
      session = s == null ? null : Session.fromJson(s);
      if (session?.role == 'eleve') {
        // Sans l'autorisation des notifications (Android 13 et plus), ni point ni son appli fermée.
        unawaited(Rappels.demanderAutorisation());
        unawaited(_demarrerAlertes());
      }
      if (session?.role == 'moniteur') {
        notifyListeners();
      }
      final cache = storage.lire<List<dynamic>>(_cleEcoles) ?? [];
      autoEcoles = [for (final a in cache) AutoEcole.fromJson(Map<String, dynamic>.from(a))];
      _appliquerImages(storage.lire<Map<String, dynamic>>(_cleImages));
      _appliquerAffiches(storage.lire<List<dynamic>>(_cleAffiches));
      _appliquerConfig(storage.lire<Map<String, dynamic>>(_cleConfig));
      _appliquerCours(storage.lire<Map<String, dynamic>>(_cleCours));
      _appliquerQuestions(storage.lire<Map<String, dynamic>>(_cleQuestions));
      unawaited(_rafraichirCatalogue());
      unawaited(rafraichirAffiches());
      if (session != null) unawaited(rafraichirEchanges());
    }
    notifyListeners();
  }

  Future<void> _rafraichirCatalogue() async {
    try {
      final l = await backend!.call('GET', '/auto-ecoles') as List;
      autoEcoles = [for (final a in l) AutoEcole.fromJson(Map<String, dynamic>.from(a))];
      await storage.ecrire(_cleEcoles, l);
      final c = Map<String, dynamic>.from(await backend!.call('GET', '/config') as Map);
      _appliquerConfig(c);
      await storage.ecrire(_cleConfig, c);
      try {
        _achatsConfig = Map<String, dynamic>.from(await backend!.call('GET', '/achats/config') as Map);
        unawaited(_preparerBoutique());
      } catch (_) {
        // Serveur sans achats intégrés : rien à proposer.
      }
      final im = Map<String, dynamic>.from(await backend!.call('GET', '/images') as Map);
      _appliquerImages(im);
      await storage.ecrire(_cleImages, im);
      final co = Map<String, dynamic>.from(await backend!.call('GET', '/cours') as Map);
      _appliquerCours(co);
      await storage.ecrire(_cleCours, co);
      final qs = Map<String, dynamic>.from(await backend!.call('GET', '/contenu/questions') as Map);
      _appliquerQuestions(qs);
      await storage.ecrire(_cleQuestions, qs);
      notifyListeners();
    } catch (_) {
      // Hors connexion : on garde les auto-écoles en cache.
    }
  }

  /// Cours modifiés dans l'espace admin : remplacent ceux livrés avec l'appli.
  void _appliquerCours(Map<String, dynamic>? c) {
    final l = c?['cours'];
    if (l is! List || l.isEmpty) return;
    try {
      content.chapters = [
        for (final x in l)
          Chapter.fromJson(Map<String, dynamic>.from(x)).avecImages(backend!.absolu),
      ];
    } catch (_) {
      // Réponse inattendue : on garde les cours déjà affichés.
    }
  }

  /// Questions et séries modifiées dans l'espace admin : remplacent celles livrées avec l'appli.
  void _appliquerQuestions(Map<String, dynamic>? c) {
    final q = c?['questions'], s = c?['series'];
    if (q is! List || q.isEmpty || s is! List || s.isEmpty) return;
    try {
      final series = [for (final x in s) ThemeQ.fromJson(Map<String, dynamic>.from(x))];
      final ids = {for (final t in series) t.id};
      final questions = [for (final x in q) Question.fromJson(Map<String, dynamic>.from(x)).avecImage(backend!.absolu)].where((x) => ids.contains(x.theme)).toList();
      if (questions.length < 10) return;
      content.themes = series;
      content.questions = questions;
    } catch (_) {
      // Réponse inattendue : on garde les questions déjà affichées.
    }
  }

  /// Notifications, messages et attestations de l'élève connecté.
  Future<void> rafraichirEchanges() async {
    if (!enLigne || session == null || session!.role != 'eleve') return;
    unawaited(verifierPromo());
    try {
      final n = await _appel('GET', '/moi/notifications') as List;
      notifications = [for (final x in n) NotifEleve.fromJson(Map<String, dynamic>.from(x))];
      final m = await _appel('GET', '/moi/messages') as List;
      messages = [for (final x in m) MessageEleve.fromJson(Map<String, dynamic>.from(x))];
      final a = await _appel('GET', '/moi/attestations') as List;
      attestations = [for (final x in a) AttestationEleve.fromJson(Map<String, dynamic>.from(x))];
      final no = await _appel('GET', '/moi/notes') as List;
      notes = [for (final x in no) NoteEleve.fromJson(Map<String, dynamic>.from(x))];
      final cal = await _appel('GET', '/moi/calendrier');
      if (cal is Map) _appliquerCalendrier(CalEtat.fromJson(Map<String, dynamic>.from(cal)));
      _echangesCharges = true;
      notifyListeners();
    } catch (_) {
      // Hors connexion : on garde ce qui est affiché.
    }
  }

  void _appliquerCalendrier(CalEtat c) {
    calendrier = c;
    storage.ecrire(_cleCalendrier, c.toJson());
    unawaited(Rappels.planifier(c, content));
  }

  /// Enregistre les dates : la visite fixe le code (+14 j), le code fixe la conduite (+10 j), sauf date donnée.
  Future<void> enregistrerCalendrier({String? visite, String? code, String? conduite}) async {
    if (enLigne && session != null && session!.role == 'eleve') {
      final r = await _appel('PUT', '/moi/calendrier', {'visite': ?visite, 'code': ?code, 'conduite': ?conduite});
      _appliquerCalendrier(CalEtat.fromJson(Map<String, dynamic>.from(r as Map)));
      unawaited(rafraichirEchanges());
    } else {
      _appliquerCalendrier(calendrier.avec(visite: visite, code: code, conduite: conduite));
    }
    if (calendrier.code != null && profil != null) profil = profil!.copyWithExamen(calendrier.code);
    _sauver();
    notifyListeners();
    unawaited(Rappels.demanderAutorisation());
  }

  Future<void> marquerNotificationsLues() async {
    if (notificationsNonLues == 0) return;
    await _appel('POST', '/moi/notifications/lues');
    unawaited(effacerNotificationMessages());
    notifications = [for (final n in notifications) NotifEleve(id: n.id, titre: n.titre, message: n.message, type: n.type, creeLe: n.creeLe, lu: true)];
    notifyListeners();
  }

  /// Vrai quand le chat est à l'écran : ses nouveaux messages ne font pas sonner de notification.
  bool chatOuvert = false;

  /// Relit seulement les messages (chat en direct) et rend les nouveaux messages de l'équipe.
  Future<List<MessageEleve>> rafraichirMessages() async {
    if (!enLigne || session == null || session!.role != 'eleve') return const [];
    try {
      final m = await _appel('GET', '/moi/messages') as List;
      final connus = {for (final x in messages) x.id};
      final l = [for (final x in m) MessageEleve.fromJson(Map<String, dynamic>.from(x))];
      final nouveaux = [for (final x in l) if (!connus.contains(x.id) && x.deLEquipe && !x.lu) x];
      final change = l.length != messages.length || nouveaux.isNotEmpty || l.where((x) => x.lu).length != messages.where((x) => x.lu).length;
      messages = l;
      if (change) notifyListeners();
      return nouveaux;
    } catch (_) {
      return const [];
    }
  }

  /// Relit seulement les notifications (envoyées depuis l'espace admin) et rend les nouvelles non lues.
  Future<List<NotifEleve>> rafraichirNotifications() async {
    if (!enLigne || session == null || session!.role != 'eleve') return const [];
    try {
      final n = await _appel('GET', '/moi/notifications') as List;
      final connues = {for (final x in notifications) x.id};
      final l = [for (final x in n) NotifEleve.fromJson(Map<String, dynamic>.from(x))];
      final nouvelles = _echangesCharges ? [for (final x in l) if (!connues.contains(x.id) && !x.lu) x] : <NotifEleve>[];
      final change = l.length != notifications.length || l.where((x) => x.lu).length != notifications.where((x) => x.lu).length || nouvelles.isNotEmpty;
      notifications = l;
      _echangesCharges = true;
      if (change) notifyListeners();
      return nouvelles;
    } catch (_) {
      return const [];
    }
  }

  Future<void> envoyerMessage(String texte) async {
    final m = MessageEleve.fromJson(Map<String, dynamic>.from(await _appel('POST', '/moi/messages', {'texte': texte})));
    messages = [...messages, m];
    notifyListeners();
  }

  Future<void> marquerMessagesLus() async {
    if (messagesNonLus == 0) return;
    await _appel('POST', '/moi/messages/lus');
    unawaited(effacerNotificationMessages());
    messages = [for (final m in messages) MessageEleve(id: m.id, de: m.de, texte: m.texte, creeLe: m.creeLe, parNom: m.parNom, lu: m.deLEquipe ? true : m.lu)];
    notifyListeners();
  }

  void _appliquerConfig(Map<String, dynamic>? c) {
    if (c == null) return;
    final bn = c['banniere'];
    banniere = bn is Map
        ? (active: bn['active'] == true, texte: '${bn['texte'] ?? ''}', lien: '${bn['lien'] ?? ''}')
        : (active: false, texte: '', lien: '');
    telephoneAide = '${c['telephoneAide'] ?? ''}';
    final l = '${c['lienPaiement'] ?? ''}';
    lienPaiement = l.isNotEmpty ? l : App.lienPaiement;
    prixFormule = (c['prixFormule'] as num?)?.round() ?? App.prixFormule;
    prixPriseEnCharge = (c['prixPriseEnCharge'] as num?)?.round() ?? prixPriseEnCharge;
    prixKm = (c['prixKm'] as num?)?.round() ?? prixKm;
    final pm = c['paiement'];
    if (pm is Map) {
      waveNumero = '${pm['wave']?['numero'] ?? ''}';
      waveLien = '${pm['wave']?['lien'] ?? ''}';
      orangeNumero = '${pm['orange']?['numero'] ?? ''}';
    }
    fraisVisite = (c['fraisVisite'] as num?)?.round() ?? fraisVisite;
    fraisPermis = (c['fraisPermis'] as num?)?.round() ?? fraisPermis;
    final pa = c['paiementAuto'];
    if (pa is Map) paiementAuto = {'wave': pa['wave'] == true, 'orange': pa['orange'] == true};
    if (c['formules'] is List && (c['formules'] as List).isNotEmpty) {
      formules = [for (final f in c['formules'] as List) Formule.fromJson(Map<String, dynamic>.from(f))];
    }
  }

  // ——— Accès à la formation ———

  /// Accès illimité : donné par le serveur dès le premier versement. Sans serveur, rien n'est bloqué.
  bool get accesIllimite => !enLigne || session?.utilisateur['acces'] == true;

  /// Cours, panneaux et questions ouverts : toujours tant que le code est gratuit.
  bool get codeOuvert => App.codeGratuit || accesIllimite;

  // ----- Achats intégrés (Google Play, App Store) -----
  String get produitStore => '${_achatsConfig['produit'] ?? 'acces_code'}';
  bool get storeOuvert => enLigne && boutique != null && _achatsConfig[boutique!.store] == true && boutique!.pret;
  String? get prixStore => boutique?.prix;
  String get nomStore => boutique?.store == 'apple' ? "l'App Store" : 'Google Play';

  Future<void> _preparerBoutique() async {
    final b = boutique;
    if (b == null || _achatsConfig[b.store] != true) return;
    _ecouteAchats ??= b.achats.listen(_surAchat);
    try {
      await b.preparer(produitStore);
    } catch (_) {
      // Store indisponible : le bouton n'apparaît pas.
    }
    notifyListeners();
  }

  /// Lance l'achat dans le store. La suite arrive par [_surAchat], après vérification par le serveur.
  Future<void> debloquerParStore() async {
    if (!storeOuvert || session == null) return;
    achatMessage = '';
    achatEnCours = true;
    notifyListeners();
    var lance = false;
    try {
      lance = await boutique!.acheter(produitStore, '${session!.utilisateur['id']}');
    } catch (_) {}
    if (!lance) {
      achatEnCours = false;
      achatMessage = "Le store n'a pas pu ouvrir l'achat. Réessayez dans un instant.";
      notifyListeners();
    }
  }

  /// Retrouve un achat déjà fait (nouveau téléphone, appli réinstallée).
  Future<void> restaurerAchats() async {
    if (!storeOuvert || session == null) return;
    achatMessage = 'Recherche de vos achats…';
    notifyListeners();
    try {
      await boutique!.restaurer('${session!.utilisateur['id']}');
    } catch (_) {
      achatMessage = 'Impossible de joindre $nomStore pour le moment.';
      notifyListeners();
    }
  }

  Future<void> _surAchat(AchatStore a) async {
    final b = boutique!;
    if (a.annule) {
      achatEnCours = false;
      achatMessage = '';
      notifyListeners();
      await b.terminer(a);
      return;
    }
    if (a.erreur != null) {
      achatEnCours = false;
      achatMessage = a.erreur!;
      notifyListeners();
      await b.terminer(a);
      return;
    }
    if (a.enAttente) {
      achatMessage = "Paiement en attente chez $nomStore. L'accès s'ouvrira dès qu'il sera confirmé.";
      notifyListeners();
      return;
    }
    // Sans compte connecté, l'achat reste en attente : le store le renverra au prochain démarrage.
    if (session == null) return;
    try {
      final r = Map<String, dynamic>.from(await _appel('POST', a.store == 'google' ? '/achats/google' : '/achats/apple',
          a.store == 'google' ? {'produit': a.produit, 'jeton': a.preuve} : {'produit': a.produit, 'transaction': a.preuve}) as Map);
      if (r['attente'] == true) {
        achatMessage = "Paiement en attente chez $nomStore. L'accès s'ouvrira dès qu'il sera confirmé.";
        return;
      }
      session = Session(session!.jeton, {...session!.utilisateur, 'acces': true});
      await storage.ecrire(_cleSession, session!.toJson());
      achatMessage = 'Accès complet débloqué. Bonne révision !';
      await b.terminer(a);
      unawaited(rafraichirEchanges());
    } on ApiError catch (e) {
      achatMessage = e.message;
      // Sur iPhone, une transaction refusée doit être terminée pour ne pas revenir sans fin.
      // Sur Android, on ne confirme pas un achat refusé : Google le rembourse de lui-même.
      if (b.store == 'apple' && (e.status == 400 || e.status == 402 || e.status == 409)) await b.terminer(a);
    } catch (_) {
      achatMessage = 'Connexion impossible. Votre achat sera vérifié au prochain démarrage.';
    } finally {
      achatEnCours = false;
      notifyListeners();
    }
  }
  // Avant paiement : 5 panneaux gratuits par groupe de panneaux, 5 leçons gratuites par chapitre.
  String? _groupeDuPanneau(String id) => content.signCategories.where((c) => c.signs.any((s) => s.id == id)).firstOrNull?.id;
  int _vusDansGroupe(String? groupe) =>
      content.signCategories.where((c) => c.id == groupe).expand((c) => c.signs).where((s) => progress.signsSeen.containsKey(s.id)).length;
  int _lusDansChapitre(String? chapitre) =>
      content.chapters.where((c) => c.id == chapitre).expand((c) => c.lessons).where((l) => progress.lessonsSeen.containsKey(l.id)).length;
  int panneauxGratuitsRestants(String groupe) => (App.gratuits - _vusDansGroupe(groupe)).clamp(0, App.gratuits);
  int leconsGratuitesRestantes(String chapitre) => (App.gratuits - _lusDansChapitre(chapitre)).clamp(0, App.gratuits);
  bool peutVoirPanneau(String id) => codeOuvert || progress.signsSeen.containsKey(id) || _vusDansGroupe(_groupeDuPanneau(id)) < App.gratuits;
  bool peutVoirLecon(String id) => codeOuvert || progress.lessonsSeen.containsKey(id) || _lusDansChapitre(content.chapterOf(id)?.id) < App.gratuits;

  /// L'élève a ouvert un panneau ou une leçon : noté pour son relevé et pour la limite gratuite.
  void voirPanneau(String id) {
    if (progress.signsSeen.containsKey(id)) return;
    _changer(() => progress = progress.copyWith(signsSeen: {...progress.signsSeen, id: DateTime.now().millisecondsSinceEpoch}));
  }

  void voirLecon(String id) {
    if (progress.lessonsSeen.containsKey(id)) return;
    _changer(() => progress = progress.copyWith(lessonsSeen: {...progress.lessonsSeen, id: DateTime.now().millisecondsSinceEpoch}));
  }

  // ——— Temps passé dans l'appli ———

  /// Appelés quand l'appli passe au premier plan ou en arrière-plan.
  void reprendreChrono() => _chrono.start();
  void suspendreChrono() {
    _chrono.stop();
    _rangerChrono(sauver: true);
  }

  int get secondesDansAppli => progress.secondes + _chrono.elapsed.inSeconds;

  void _rangerChrono({bool sauver = false}) {
    final s = _chrono.elapsed.inSeconds;
    if (s <= 0) return;
    _chrono.reset();
    progress = progress.copyWith(secondes: progress.secondes + s);
    if (sauver) {
      majLe = DateTime.now().millisecondsSinceEpoch;
      _sauver();
      _planifierSynchro();
    }
  }

  // ——— Formules et paiements ———

  Commande? get commandeEnCours => commandes.where((c) => c.statut != 'payee').firstOrNull ?? commandes.firstOrNull;

  Future<Commande> choisirFormule(String formuleId, String mode) async {
    final c = Commande.fromJson(Map<String, dynamic>.from(await _appel('POST', '/moi/commandes', {'formuleId': formuleId, 'mode': mode})));
    commandes = [c, ...commandes.where((x) => x.id != c.id && x.versements.isNotEmpty)];
    notifyListeners();
    return c;
  }

  /// Inscription à la promotion Code + conduite, réservée aux élèves qui ont un compte Mondial Code :
  /// elle est liée au compte, et l'équipe rappelle l'élève. Déjà inscrit : rien n'est envoyé deux fois.
  Future<void> inscrirePromo({required String prenom, required String nom, required String telephone, required String commune, String message = ''}) async {
    if (backend == null) throw const ApiError("L'inscription a besoin d'Internet et du serveur de Mondial Code.", 0);
    if (session == null) throw const ApiError("Créez d'abord votre compte Mondial Code pour vous inscrire à la promotion.", 401);
    try {
      await _appel('POST', '/promo/inscriptions', {'prenom': prenom, 'nom': nom, 'telephone': telephone, 'commune': commune, if (message.isNotEmpty) 'message': message});
      promoStatut = 'a_rappeler';
    } on ApiError catch (e) {
      if (e.status != 409) rethrow;
    }
    promoInscrite = true;
    notifyListeners();
    unawaited(verifierPromo());
  }

  /// Vrai quand l'élève connecté est déjà inscrit à la promotion (par son compte ou son numéro).
  bool promoInscrite = false;
  String promoStatut = '';

  /// Bannière publicitaire réglée dans l'espace admin.
  ({bool active, String texte, String lien}) banniere = (active: false, texte: '', lien: '');

  /// Demande au serveur si l'élève connecté est déjà inscrit à la promotion.
  Future<void> verifierPromo() async {
    if (!enLigne || session?.role != 'eleve') return;
    try {
      final r = Map<String, dynamic>.from(await _appel('GET', '/moi/promo') as Map);
      promoInscrite = r['inscrit'] == true;
      promoStatut = '${r['statut'] ?? ''}';
      notifyListeners();
    } catch (_) {}
  }

  /// Relit les formules payées, les reçus et l'accès (après la validation d'un paiement par l'auto-école).
  /// L'élève a payé par Wave ou Orange Money : il envoie la référence, l'équipe vérifie puis envoie le reçu.
  Future<void> declarerPaiement(Commande c, {required String moyen, required int montant, required String reference, required String telephone}) async {
    await _appel('POST', '/moi/commandes/${c.id}/declarations', {'moyen': moyen, 'montant': montant, 'reference': reference, 'telephone': telephone});
    await rafraichirPaiements();
  }

  /// Paiement automatique : le serveur crée le paiement chez Wave ou CinetPay et renvoie la page à ouvrir.
  Future<({String ref, String url})> demarrerPaiementAuto(Commande c, String moyen) async {
    final r = Map<String, dynamic>.from(await _appel('POST', '/moi/commandes/${c.id}/payer', {'moyen': moyen}));
    return (ref: '${r['ref']}', url: '${r['url'] ?? ''}');
  }

  /// État d'un paiement automatique : en_attente, paye, refuse ou a_verifier.
  Future<String> etatPaiementAuto(String ref) async {
    final r = Map<String, dynamic>.from(await _appel('GET', '/moi/paiements-en-ligne/$ref'));
    final st = '${r['statut']}';
    if (st == 'paye') await rafraichirPaiements();
    return st;
  }

  Future<void> rafraichirPaiements() async {
    if (session == null) return;
    final r = Map<String, dynamic>.from(await _appel('GET', '/moi/paiements'));
    commandes = [for (final c in r['commandes'] as List) Commande.fromJson(Map<String, dynamic>.from(c))];
    if (r['acces'] != session!.utilisateur['acces']) {
      session = Session(session!.jeton, {...session!.utilisateur, 'acces': r['acces'] == true});
      await storage.ecrire(_cleSession, session!.toJson());
    }
    notifyListeners();
  }

  void _appliquerImages(Map<String, dynamic>? m) {
    if (m == null) return;
    images = {for (final e in m.entries) if (e.value is String) e.key: backend!.absolu(e.value as String)};
  }

  AutoEcole? ecole(String? id) => autoEcoles.where((a) => a.id == id).firstOrNull;

  void _sauver() => storage.ecrire(_cle, {'progress': progress.toJson(), 'profil': profil?.toJson(), 'conduite': conduite.toJson(), 'majLe': majLe});

  /// Toute modification de la progression passe par ici : sauvegarde locale et envoi au serveur.
  void _changer(void Function() f) {
    f();
    majLe = DateTime.now().millisecondsSinceEpoch;
    _sauver();
    _planifierSynchro();
    notifyListeners();
  }

  Future<dynamic> _appel(String method, String path, [Object? body]) async {
    try {
      return await backend!.call(method, path, body: body, jeton: session?.jeton);
    } on ApiError catch (e) {
      if (e.status == 401 && session != null) _fermerSession();
      rethrow;
    }
  }

  /// Progression envoyée au serveur 3 s après chaque changement, avec un résumé pour l'auto-école.
  void _planifierSynchro() {
    if (session == null || session!.role != 'eleve') return;
    _synchro?.cancel();
    _synchro = Timer(const Duration(seconds: 3), () {
      final dernier = progress.exams.lastOrNull;
      final resume = {
        'preparation': readiness(questions, progress),
        'vues': progress.answers.length,
        'reussies': progress.mastered.length,
        'examens': progress.exams.length,
        if (dernier != null) 'dernierExamen': dernier.score,
        'lecons': progress.lessonsDone.length,
        'heuresConduite': (conduite.heures * 10).round() / 10,
        ...releve(),
      };
      final etat = {'progress': progress.toJson(), 'conduite': conduite.toJson(avecDemandes: false), 'majLe': majLe};
      _appel('PUT', '/moi/progression', {'etat': etat, 'resume': resume}).catchError((_) => null);
    });
  }

  /// Détail pour le relevé de l'élève et le tableau de bord de l'auto-école.
  Map<String, dynamic> releve() {
    _rangerChrono();
    final noms = {for (final c in content.signCategories) for (final s in c.signs) s.id: s.nom};
    final titres = {for (final l in content.lessons) l.id: l.titre};
    final vus = progress.signsSeen.entries.toList()..sort((a, b) => a.value.compareTo(b.value));
    final lus = progress.lessonsSeen.entries.toList()..sort((a, b) => a.value.compareTo(b.value));
    return {
      'tempsMinutes': (progress.secondes / 60).round(),
      'panneauxVus': [for (final e in vus.take(300)) noms[e.key] ?? e.key],
      'leconsVues': [for (final e in lus.take(300)) titres[e.key] ?? e.key],
      'examensListe': [
        for (final e in progress.exams.reversed.take(200))
          {'le': DateTime.fromMillisecondsSinceEpoch(e.at).toUtc().toIso8601String(), 'score': e.score, 'total': e.total, 'secondes': e.secondes},
      ],
      'seriesListe': [
        for (final e in progress.series.reversed.take(200))
          {'le': DateTime.fromMillisecondsSinceEpoch(e.at).toUtc().toIso8601String(), 'nom': e.nom.length > 80 ? e.nom.substring(0, 80) : e.nom, 'type': e.type, 'score': e.score, 'total': e.total, 'secondes': e.secondes},
      ],
      'themes': [
        for (final t in content.themes.take(60))
          if (themeStats(questions, progress, t.id) case final st)
            {'nom': t.titre, 'vues': st.done, 'reussite': st.done == 0 ? 0 : (100 * st.mastered / st.done).round()},
      ],
    };
  }

  /// Alertes de nouveaux messages : immédiates avec Firebase quand il est réglé, sinon vérification
  /// du téléphone toutes les 15 minutes environ (Android).
  Future<void> _demarrerAlertes() async {
    if (Push.configure) {
      await Push.demarrer((jeton, plateforme) async => _appel('POST', '/moi/appareils', {'jeton': jeton, 'plateforme': plateforme}));
    } else {
      await VeilleMessages.demarrer();
    }
  }

  void _fermerSession() {
    final ancien = session?.jeton;
    if (ancien != null && backend != null) {
      unawaited(Push.arreter((j) async => backend!.call('DELETE', '/moi/appareils', body: {'jeton': j}, jeton: ancien)));
    }
    session = null;
    promoInscrite = false;
    promoStatut = '';
    commandes = [];
    notifications = [];
    messages = [];
    attestations = [];
    notes = [];
    storage.ecrire(_cleSession, null);
    // Plus de vérification des messages en arrière-plan ; au prochain compte, on repart de zéro.
    storage.ecrire('code.veille', null);
    unawaited(VeilleMessages.arreter());
    profil = null;
    conduite = conduite.copyWith(demandes: []);
    _sauver();
    notifyListeners();
  }

  static Profil _profilDe(Map<String, dynamic> u) => Profil(
      prenom: u['prenom'] ?? '', nom: u['nom'] ?? '', telephone: u['telephone'] ?? '', categorie: u['categorie'] ?? 'B',
      autoEcoleId: u['autoEcoleId'], dateExamen: u['dateExamen']);

  /// Après connexion : on garde la progression la plus récente (téléphone ou serveur).
  /// Vrai quand un moniteur est connecté : l'appli ouvre l'espace moniteur.
  /// Dans Mondial Moniteur, un compte de l'équipe ou d'élève relié à une fiche de moniteur ouvre aussi l'espace moniteur.
  bool get estMoniteur => session?.role == 'moniteur' || (kAppliMoniteur && session?.utilisateur['moniteurId'] != null);

  /// Adresse complète d'une image du serveur (photo d'un moniteur, par exemple).
  String urlServeur(String chemin) => backend!.absolu(chemin);

  /// Appel au serveur avec la session ouverte (espace moniteur).
  Future<dynamic> appel(String method, String path, [Object? body]) => _appel(method, path, body);

  /// Nouveau mot de passe choisi : le serveur renvoie un nouveau jeton, gardé dans la session.
  Future<void> changerMotDePasse(String actuel, String nouveau) async {
    final r = Map<String, dynamic>.from(await _appel('POST', '/moi/mot-de-passe', {'actuel': actuel, 'nouveau': nouveau}) as Map);
    final u = {...session!.utilisateur, 'aChanger': false};
    session = Session('${r['jeton']}', u);
    await storage.ecrire(_cleSession, session!.toJson());
    notifyListeners();
  }

  Future<void> _ouvrirSession(Session s) async {
    session = s;
    await storage.ecrire(_cleSession, s.toJson());
    if (s.role == 'moniteur') {
      notifyListeners();
      return;
    }
    if (s.role == 'eleve') {
      unawaited(Rappels.demanderAutorisation());
      unawaited(_demarrerAlertes());
      unawaited(verifierPromo());
    }
    Map? distant;
    List demandes = const [];
    try {
      distant = await backend!.call('GET', '/moi/progression', jeton: s.jeton) as Map?;
    } catch (_) {}
    try {
      demandes = await backend!.call('GET', '/moi/demandes', jeton: s.jeton) as List;
    } catch (_) {}
    final e = distant?['etat'] as Map?;
    final majDistant = (e?['majLe'] as num?)?.round() ?? 0;
    final prendre = e?['progress'] != null && majDistant > majLe;
    profil = _profilDe(s.utilisateur);
    if (prendre) {
      progress = Progress.fromJson(Map<String, dynamic>.from(e!['progress']));
      final c = Conduite.fromJson(Map<String, dynamic>.from(e['conduite'] ?? {}));
      conduite = c;
      majLe = majDistant;
    } else if (majLe == 0) {
      majLe = DateTime.now().millisecondsSinceEpoch;
    }
    conduite = conduite.copyWith(demandes: [for (final d in demandes) Demande.fromJson(Map<String, dynamic>.from(d))]);
    _sauver();
    notifyListeners();
    unawaited(rafraichirPaiements().catchError((_) {}));
    unawaited(rafraichirEchanges());
  }

  // ——— Entraînement ———

  bool answer(Question q, List<int> picked) {
    _changer(() => progress = recordAnswer(progress, q, picked));
    return isCorrect(q, picked);
  }

  void saveExam(ExamResult r) => _changer(() => progress = recordExam(progress, r));

  /// Série terminée (hors examen blanc) : gardée pour le relevé et les tentatives vues par l'auto-école.
  void saveSerie(SerieResult r) => _changer(() {
        final l = [...progress.series, r];
        progress = progress.copyWith(series: l.length > 100 ? l.sublist(l.length - 100) : l);
      });
  void markLesson(String id) => _changer(() => progress = progress.copyWith(lessonsDone: {...progress.lessonsDone, id}));
  void resetProgress() => _changer(() => progress = const Progress());

  // ——— Compte ———

  Future<void> saveProfil(Profil? p) async {
    if (enLigne && session != null && p != null) {
      final u = Map<String, dynamic>.from(await _appel('PATCH', '/moi', {
        'prenom': p.prenom, 'nom': p.nom, 'categorie': p.categorie, 'autoEcoleId': p.autoEcoleId, 'dateExamen': p.dateExamen,
      }));
      session = Session(session!.jeton, u);
      await storage.ecrire(_cleSession, session!.toJson());
      profil = _profilDe(u);
    } else {
      profil = p;
    }
    _sauver();
    notifyListeners();
  }

  Future<void> inscription({required String prenom, required String nom, required String telephone, required String motDePasse, required String categorie}) async {
    final s = await backend!.call('POST', '/auth/inscription', body: {'prenom': prenom, 'nom': nom, 'telephone': telephone, 'motDePasse': motDePasse, 'categorie': categorie});
    await _ouvrirSession(Session.fromJson(Map<String, dynamic>.from(s)));
  }

  Future<void> connexion(String telephone, String motDePasse) async {
    final s = Session.fromJson(Map<String, dynamic>.from(await backend!.call('POST', '/auth/connexion', body: {'telephone': telephone, 'motDePasse': motDePasse})));
    final relie = kAppliMoniteur && s.utilisateur['moniteurId'] != null;
    if (s.role != 'eleve' && s.role != 'moniteur' && !relie) {
      throw ApiError(kAppliMoniteur ? "Ce compte n'est pas encore relié à une fiche de moniteur. Demandez à votre auto-école de vous donner l'accès (espace admin, Moniteurs, bouton Compte)." : "Ce compte est un compte de l'équipe. Utilisez l'espace admin sur ordinateur.", 403);
    }
    await _ouvrirSession(s);
  }

  void deconnexion() => _fermerSession();

  Future<void> supprimerCompte() async {
    await _appel('DELETE', '/moi');
    _fermerSession();
  }

  // ——— Conduite ———

  /// Position du véhicule partagée par le moniteur, pour une commande confirmée.
  Future<SuiviVehicule> suivreVehicule(String demandeId) async => SuiviVehicule.fromJson(Map<String, dynamic>.from(await _appel('GET', '/moi/demandes/$demandeId/suivi')));

  static String _uid() => '${Random().nextInt(1 << 31).toRadixString(36)}${DateTime.now().millisecondsSinceEpoch.toRadixString(36)}';

  Future<Demande> addDemande(Demande d) async {
    final dem = enLigne ? Demande.fromJson(Map<String, dynamic>.from(await _appel('POST', '/moi/demandes', d.versServeur()))) : d;
    conduite = conduite.copyWith(demandes: [dem, ...conduite.demandes]);
    _sauver();
    notifyListeners();
    return dem;
  }

  Future<void> removeDemande(String id) async {
    if (enLigne) {
      final dem = Demande.fromJson(Map<String, dynamic>.from(await _appel('POST', '/moi/demandes/$id/annuler')));
      conduite = conduite.copyWith(demandes: [for (final x in conduite.demandes) x.id == id ? dem : x]);
    } else {
      conduite = conduite.copyWith(demandes: conduite.demandes.where((x) => x.id != id).toList());
    }
    _sauver();
    notifyListeners();
  }

  Future<void> rafraichirDemandes() async {
    if (!enLigne || session == null) return;
    final l = await _appel('GET', '/moi/demandes') as List;
    conduite = conduite.copyWith(demandes: [for (final d in l) Demande.fromJson(Map<String, dynamic>.from(d))]);
    _sauver();
    notifyListeners();
  }

  String nouvelId() => _uid();

  void addSeance({required String date, required int minutes, required String moniteur, required String notes}) =>
      _changer(() => conduite = conduite.copyWith(seances: [Seance(_uid(), date, minutes, moniteur, notes), ...conduite.seances]));
  void removeSeance(String id) => _changer(() => conduite = conduite.copyWith(seances: conduite.seances.where((s) => s.id != id).toList()));
  void setCompetence(String id, int n) => _changer(() => conduite = conduite.copyWith(competences: {...conduite.competences, id: n}));
  void setObjectif(int h) => _changer(() => conduite = conduite.copyWith(objectifHeures: h));

  @override
  void dispose() {
    _synchro?.cancel();
    _ecouteAchats?.cancel();
    super.dispose();
  }
}
