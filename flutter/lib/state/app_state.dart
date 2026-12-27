// État de l'appli : progression du code, compte élève, auto-écoles, conduite.
// Avec un serveur (API_URL) : compte en ligne, offres et demandes du serveur, progression synchronisée.
// Sans serveur : tout reste sur le téléphone (profil local, offres d'exemple).
import 'dart:async';
import 'dart:math';
import 'package:flutter/foundation.dart';
import '../config.dart';
import '../content.dart';
import '../logic/quiz.dart';
import '../models.dart';
import '../services/api.dart';
import '../services/storage.dart';

class Session {
  final String jeton;
  final Map<String, dynamic> utilisateur;
  const Session(this.jeton, this.utilisateur);
  factory Session.fromJson(Map<String, dynamic> j) => Session(j['jeton'], Map<String, dynamic>.from(j['utilisateur']));
  Map<String, dynamic> toJson() => {'jeton': jeton, 'utilisateur': utilisateur};
  String get role => utilisateur['role'] ?? '';
}

const _cle = 'code.v1', _cleSession = 'code.session', _cleEcoles = 'code.ecoles', _cleImages = 'code.images', _cleConfig = 'code.config';

class AppState extends ChangeNotifier {
  AppState({required this.content, required this.storage, Backend? backend}) : backend = backend ?? Backend.create();

  final Content content;
  final Storage storage;
  final Backend? backend;

  Progress progress = const Progress();
  Profil? profil;
  Conduite conduite = const Conduite();
  int majLe = 0;
  Session? session;
  late List<AutoEcole> autoEcoles = backend == null ? content.autoEcolesExemple : [];
  String telephoneAide = App.telephoneAide;
  String lienPaiement = App.lienPaiement;
  int prixFormule = App.prixFormule;

  /// Images des rubriques choisies dans l'espace admin (clé de rubrique → adresse complète).
  Map<String, String> images = {};
  String? image(String cle) => images[cle];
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
    if (enLigne) {
      final s = storage.lire<Map<String, dynamic>>(_cleSession);
      session = s == null ? null : Session.fromJson(s);
      final cache = storage.lire<List<dynamic>>(_cleEcoles) ?? [];
      autoEcoles = [for (final a in cache) AutoEcole.fromJson(Map<String, dynamic>.from(a))];
      _appliquerImages(storage.lire<Map<String, dynamic>>(_cleImages));
      _appliquerConfig(storage.lire<Map<String, dynamic>>(_cleConfig));
      unawaited(_rafraichirCatalogue());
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
      final im = Map<String, dynamic>.from(await backend!.call('GET', '/images') as Map);
      _appliquerImages(im);
      await storage.ecrire(_cleImages, im);
      notifyListeners();
    } catch (_) {
      // Hors connexion : on garde les auto-écoles en cache.
    }
  }

  void _appliquerConfig(Map<String, dynamic>? c) {
    if (c == null) return;
    telephoneAide = '${c['telephoneAide'] ?? ''}';
    final l = '${c['lienPaiement'] ?? ''}';
    lienPaiement = l.isNotEmpty ? l : App.lienPaiement;
    prixFormule = (c['prixFormule'] as num?)?.round() ?? App.prixFormule;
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
      };
      final etat = {'progress': progress.toJson(), 'conduite': conduite.toJson(avecDemandes: false), 'majLe': majLe};
      _appel('PUT', '/moi/progression', {'etat': etat, 'resume': resume}).catchError((_) => null);
    });
  }

  void _fermerSession() {
    session = null;
    storage.ecrire(_cleSession, null);
    profil = null;
    conduite = conduite.copyWith(demandes: []);
    _sauver();
    notifyListeners();
  }

  static Profil _profilDe(Map<String, dynamic> u) => Profil(
      prenom: u['prenom'] ?? '', nom: u['nom'] ?? '', telephone: u['telephone'] ?? '', categorie: u['categorie'] ?? 'B',
      autoEcoleId: u['autoEcoleId'], dateExamen: u['dateExamen']);

  /// Après connexion : on garde la progression la plus récente (téléphone ou serveur).
  Future<void> _ouvrirSession(Session s) async {
    session = s;
    await storage.ecrire(_cleSession, s.toJson());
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
  }

  // ——— Entraînement ———

  bool answer(Question q, List<int> picked) {
    _changer(() => progress = recordAnswer(progress, q, picked));
    return isCorrect(q, picked);
  }

  void saveExam(ExamResult r) => _changer(() => progress = recordExam(progress, r));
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
    if (s.role != 'eleve') throw const ApiError("Ce compte est un compte de l'équipe. Utilisez l'espace admin sur ordinateur.", 403);
    await _ouvrirSession(s);
  }

  void deconnexion() => _fermerSession();

  Future<void> supprimerCompte() async {
    await _appel('DELETE', '/moi');
    _fermerSession();
  }

  // ——— Conduite ———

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
    super.dispose();
  }
}
