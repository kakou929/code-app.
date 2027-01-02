// Données de l'espace moniteur (et de la réservation par numéro côté élève), lues sur le serveur.
import 'dart:async';
import 'package:material_ui/material_ui.dart';
import '../state/app_state.dart';

typedef J = Map<String, dynamic>;
J _m(Object? x) => Map<String, dynamic>.from(x as Map);

const joursSemaine = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const moisCourts = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/// « 2027-01-05 » → « mardi 5 janv. ».
String jourLong(String d) {
  final t = DateTime.tryParse(d);
  if (t == null) return d;
  return '${joursSemaine[t.weekday - 1].toLowerCase()} ${t.day} ${moisCourts[t.month - 1]}';
}

String isoDuJour(DateTime d) => '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

class Plage {
  final int jour; // 1 = lundi … 7 = dimanche
  final String debut, fin;
  const Plage(this.jour, this.debut, this.fin);
  factory Plage.fromJson(J j) => Plage((j['jour'] as num).toInt(), '${j['debut']}', '${j['fin']}');
  J toJson() => {'jour': jour, 'debut': debut, 'fin': fin};
}

class Lecon {
  final String id, date, heure, statut, eleve, lieu, commentaire, par;
  final String? eleveId, eleveTelephone;
  final int duree, prix;
  const Lecon({required this.id, required this.date, required this.heure, required this.statut, this.eleve = '', this.lieu = '', this.commentaire = '', this.par = '', this.eleveId, this.eleveTelephone, this.duree = 60, this.prix = 0});
  factory Lecon.fromJson(J j) => Lecon(
        id: '${j['id']}', date: '${j['date']}', heure: '${j['heure']}', statut: '${j['statut']}', eleve: '${j['eleve'] ?? ''}', lieu: '${j['lieu'] ?? ''}',
        commentaire: '${j['commentaire'] ?? ''}', par: '${j['par'] ?? ''}', eleveId: j['eleveId'] as String?, eleveTelephone: j['eleveTelephone'] as String?,
        duree: (j['duree'] as num?)?.toInt() ?? 60, prix: (j['prix'] as num?)?.toInt() ?? 0);
  String get statutFr => switch (statut) { 'a_valider' => 'À valider par l\'auto-école', 'demandee' => 'À accepter', 'acceptee' => 'Prévue', 'faite' => 'Faite', 'annulee' => 'Annulée', 'refusee' => 'Refusée', _ => statut };
}

class EleveSuivi {
  final String id, prenom, nom, telephone, categorie;
  final int? preparation;
  final int examens, leconsFaites;
  final bool pret;
  final J? prochaine;
  final List<J> commentaires;
  const EleveSuivi({required this.id, required this.prenom, required this.nom, required this.telephone, this.categorie = 'B', this.preparation, this.examens = 0, this.leconsFaites = 0, this.pret = false, this.prochaine, this.commentaires = const []});
  factory EleveSuivi.fromJson(J j) => EleveSuivi(
        id: '${j['id']}', prenom: '${j['prenom']}', nom: '${j['nom']}', telephone: '${j['telephone'] ?? ''}', categorie: '${j['categorie'] ?? 'B'}',
        preparation: (j['preparation'] as num?)?.toInt(), examens: (j['examens'] as num?)?.toInt() ?? 0, leconsFaites: (j['leconsFaites'] as num?)?.toInt() ?? 0,
        pret: j['pret'] == true, prochaine: j['prochaine'] == null ? null : _m(j['prochaine']), commentaires: [for (final c in (j['commentaires'] as List? ?? const [])) _m(c)]);
  String get nomComplet => '$prenom $nom';
}

class Avis {
  final double? moyenne;
  final int nombre;
  final List<J> derniers;
  const Avis({this.moyenne, this.nombre = 0, this.derniers = const []});
  factory Avis.fromJson(J? j) => Avis(moyenne: (j?['moyenne'] as num?)?.toDouble(), nombre: (j?['nombre'] as num?)?.toInt() ?? 0, derniers: [for (final x in (j?['derniers'] as List? ?? const [])) _m(x)]);
}

/// État de l'espace moniteur, relu toutes les 20 secondes tant qu'il est ouvert.
class EspaceMoniteur extends ChangeNotifier {
  EspaceMoniteur(this.app);
  final AppState app;
  J? fiche;
  List<Plage> disponibilites = [];
  Avis avis = const Avis();
  int prixLecon = 5000;
  List<Lecon> lecons = [];
  List<Lecon> aujourdHui = [], demandes = [];
  int revenusMois = 0, leconsMois = 0, aVenir = 0;
  List<EleveSuivi> eleves = [];
  String erreur = '';
  bool charge = false;
  Timer? _t;

  String get numero => '${fiche?['numero'] ?? ''}';
  String get nom => '${fiche?['prenom'] ?? ''} ${fiche?['nom'] ?? ''}'.trim();
  String get prenom => '${fiche?['prenom'] ?? ''}';
  Map<String, dynamic> get documents => Map<String, dynamic>.from(fiche?['documents'] as Map? ?? const {});
  String get autoEcole => (fiche?['autoEcole'] as Map?)?['nom']?.toString() ?? '';

  void demarrer() {
    unawaited(tout());
    _t ??= Timer.periodic(const Duration(seconds: 20), (_) => unawaited(rafraichir()));
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  Future<void> tout() async {
    try {
      final moi = _m(await app.appel('GET', '/moniteur/moi'));
      fiche = _m(moi['moniteur']);
      disponibilites = [for (final p in (moi['disponibilites'] as List? ?? const [])) Plage.fromJson(_m(p))];
      avis = Avis.fromJson(moi['avis'] == null ? null : _m(moi['avis']));
      prixLecon = (moi['prixLecon'] as num?)?.toInt() ?? 5000;
      erreur = '';
    } catch (e) {
      erreur = '$e';
    }
    await rafraichir();
    charge = true;
    notifyListeners();
  }

  Future<void> rafraichir() async {
    try {
      final r = _m(await app.appel('GET', '/moniteur/resume'));
      aujourdHui = [for (final x in r['aujourdHui'] as List) Lecon.fromJson(_m(x))];
      demandes = [for (final x in r['demandes'] as List) Lecon.fromJson(_m(x))];
      revenusMois = (r['revenusMois'] as num?)?.toInt() ?? 0;
      leconsMois = (r['leconsMois'] as num?)?.toInt() ?? 0;
      aVenir = (r['aVenir'] as num?)?.toInt() ?? 0;
      lecons = [for (final x in await app.appel('GET', '/moniteur/lecons') as List) Lecon.fromJson(_m(x))];
      eleves = [for (final x in await app.appel('GET', '/moniteur/eleves') as List) EleveSuivi.fromJson(_m(x))];
      erreur = '';
    } catch (e) {
      erreur = '$e';
    }
    notifyListeners();
  }

  Future<void> agir(String leconId, String action, {String? date, String? heure, String? commentaire}) async {
    await app.appel('PATCH', '/moniteur/lecons/$leconId', {'action': action, 'date': ?date, 'heure': ?heure, 'commentaire': ?commentaire});
    await rafraichir();
  }

  Future<void> ajouterLecon({required String eleveId, required String date, required String heure, String? lieu}) async {
    await app.appel('POST', '/moniteur/lecons', {'eleveId': eleveId, 'date': date, 'heure': heure, 'lieu': ?lieu});
    await rafraichir();
  }

  Future<void> enregistrerDisponibilites(List<Plage> l) async {
    final r = _m(await app.appel('PUT', '/moniteur/disponibilites', {'disponibilites': [for (final p in l) p.toJson()]}));
    disponibilites = [for (final p in r['disponibilites'] as List) Plage.fromJson(_m(p))];
    notifyListeners();
  }

  Future<void> commenter(String eleveId, String texte) async {
    await app.appel('POST', '/moniteur/eleves/$eleveId/commentaire', {'commentaire': texte});
    await rafraichir();
  }

  Future<void> pret(String eleveId, bool pret) async {
    await app.appel('POST', '/moniteur/eleves/$eleveId/pret', {'pret': pret});
    await rafraichir();
  }
}
