// Calendrier du candidat et programme pédagogique du jour.
// Visite médicale → examen du code 14 jours après → examen de conduite 10 jours après le code.
// Chaque jour du décompte : 15 panneaux à revoir et 3 cours toutes les 4 heures (8 h, 12 h, 16 h, 20 h).
// Mêmes règles que le serveur (server/src/calendrier.js).
import '../content.dart';
import '../models.dart';

const joursCode = 14, joursConduite = 10, panneauxParJour = 15, coursParCreneau = 3;
const creneaux = [8, 12, 16, 20];

String _iso(DateTime d) => '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
DateTime _jour(String iso) => DateTime.utc(int.parse(iso.substring(0, 4)), int.parse(iso.substring(5, 7)), int.parse(iso.substring(8, 10)));
String ajouterJours(String iso, int n) => _iso(_jour(iso).add(Duration(days: n)));
String aujourdhui([DateTime? maintenant]) => _iso((maintenant ?? DateTime.now()).toUtc());
int ecartJours(String de, String a) => _jour(a).difference(_jour(de)).inDays;

class CalEtat {
  final String? visite, code, conduite;
  /// code, jour-code, conduite, jour-conduite, ou null hors décompte.
  final String? phase;
  final int? jour, total, joursAvantCode, joursAvantConduite;
  const CalEtat({this.visite, this.code, this.conduite, this.phase, this.jour, this.total, this.joursAvantCode, this.joursAvantConduite});

  static const vide = CalEtat();
  bool get renseigne => visite != null || code != null;
  bool get programmeActif => phase == 'code' || phase == 'conduite' || phase == 'jour-code';

  factory CalEtat.calcule({String? visite, String? code, String? conduite, DateTime? maintenant}) {
    final a = aujourdhui(maintenant);
    final jc = code == null ? null : ecartJours(a, code);
    final jd = conduite == null ? null : ecartJours(a, conduite);
    String? phase;
    int? jour, total;
    if (jc != null && jc >= 1 && jc <= joursCode) {
      phase = 'code'; total = joursCode; jour = joursCode - jc + 1;
    } else if (jc == 0) {
      phase = 'jour-code'; total = joursConduite; jour = 1; // le jour du code ouvre les 10 jours avant la conduite
    } else if (jd != null && jd >= 1 && jd <= joursConduite) {
      phase = 'conduite'; total = joursConduite; jour = joursConduite - jd + 1;
    } else if (jd == 0) {
      phase = 'jour-conduite';
    }
    return CalEtat(visite: visite, code: code, conduite: conduite, phase: phase, jour: jour, total: total, joursAvantCode: jc, joursAvantConduite: jd);
  }

  factory CalEtat.fromJson(Map<String, dynamic> j) => CalEtat.calcule(visite: j['visite'], code: j['code'], conduite: j['conduite']);
  Map<String, dynamic> toJson() => {'visite': visite, 'code': code, 'conduite': conduite};
  Map<String, dynamic> toJsonComplet() => {...toJson(), 'phase': phase, 'jour': jour, 'total': total, 'joursAvantCode': joursAvantCode, 'joursAvantConduite': joursAvantConduite};

  /// Nouvelles dates : la visite fixe le code (+14 j), le code fixe la conduite (+10 j), sauf date donnée.
  CalEtat avec({String? visite, String? code, String? conduite}) {
    final v = visite ?? this.visite;
    final c = code ?? (visite != null ? ajouterJours(visite, joursCode) : this.code);
    var d = conduite ?? (c != null && c != this.code ? ajouterJours(c, joursConduite) : this.conduite);
    if (c != null && d != null && d.compareTo(c) <= 0) d = ajouterJours(c, joursConduite);
    return CalEtat.calcule(visite: v, code: c, conduite: d);
  }

  /// Numéro du jour dans tout le programme (0 à 23), pour varier les panneaux et les cours.
  int? get indexProgramme => switch (phase) {
        'code' => jour! - 1,
        'jour-code' => joursCode,
        'conduite' => joursCode + jour! - 1,
        _ => null,
      };

  String get titre => switch (phase) {
        'code' => 'Jour $jour sur $total avant le code',
        'jour-code' => "C'est le jour du code",
        'conduite' => 'Jour $jour sur $total avant la conduite',
        'jour-conduite' => "C'est le jour de la conduite",
        _ => 'Mon calendrier',
      };
}

/// Programme du jour : 15 panneaux et 4 créneaux de 3 cours.
class Programme {
  final List<Sign> panneaux;
  final List<List<Lesson>> cours; // un groupe de 3 par créneau
  const Programme(this.panneaux, this.cours);

  factory Programme.du(int index, Content c, {required bool conduite}) {
    final signs = c.signs;
    final p = signs.isEmpty ? <Sign>[] : [for (var i = 0; i < panneauxParJour; i++) signs[(index * panneauxParJour + i) % signs.length]];
    // Pendant la phase conduite, les cours pour la conduite passent en premier, puis la révision du code.
    final pratique = c.chapters.where((x) => x.id == 'pratique').expand((x) => x.lessons).toList();
    final theorie = c.chapters.where((x) => x.id != 'pratique').expand((x) => x.lessons).toList();
    final pool = conduite ? [...pratique, ...theorie] : theorie;
    final parJour = creneaux.length * coursParCreneau;
    final debut = conduite ? (index - joursCode) * parJour : index * parJour;
    final cours = pool.isEmpty
        ? <List<Lesson>>[]
        : [for (var s = 0; s < creneaux.length; s++) [for (var i = 0; i < coursParCreneau; i++) pool[(debut + s * coursParCreneau + i) % pool.length]]];
    return Programme(p, cours);
  }
}

/// Créneau en cours à l'heure donnée (0 à 3), ou -1 avant 8 h.
int creneauActuel([DateTime? maintenant]) {
  final h = (maintenant ?? DateTime.now()).toUtc().hour; // Abidjan = UTC
  var c = -1;
  for (var i = 0; i < creneaux.length; i++) {
    if (h >= creneaux[i]) c = i;
  }
  return c;
}
