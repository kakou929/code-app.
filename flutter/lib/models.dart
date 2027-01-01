// Modèles de données de l'appli. Les contenus (questions, cours, panneaux) viennent de assets/data.

import 'logic/trajet.dart';
export 'logic/trajet.dart' show Point;

typedef Json = Map<String, dynamic>;

class Question {
  final String id, theme, q, why;
  final List<String> choices;
  final List<int> good;
  final String? sign;

  /// Image ajoutée dans l'espace admin (adresse complète), sinon rien.
  final String? image;
  const Question({required this.id, required this.theme, required this.q, required this.choices, required this.good, required this.why, this.sign, this.image});
  factory Question.fromJson(Json j) => Question(
        id: j['id'], theme: j['theme'], q: j['q'], why: j['why'], sign: j['sign'], image: j['image'],
        choices: List<String>.from(j['choices']), good: [for (final g in j['good'] as List) (g as num).round()]);
  Question avecImage(String Function(String) absolu) => image == null ? this : Question(id: id, theme: theme, q: q, choices: choices, good: good, why: why, sign: sign, image: absolu(image!));
  bool get multi => good.length > 1;
}

class ThemeQ {
  final String id, titre, icon;
  const ThemeQ(this.id, this.titre, this.icon);
  factory ThemeQ.fromJson(Json j) => ThemeQ(j['id'], j['titre'], j['icon']);
}

/// Bloc de leçon : p (paragraphe), tip, warn, list, signs.
class Block {
  final String t;
  final String? text;
  final List<String> items;
  const Block(this.t, {this.text, this.items = const []});
  factory Block.fromJson(Json j) => Block(j['t'], text: j['text'], items: List<String>.from(j['items'] ?? j['ids'] ?? const []));
}

class Lesson {
  final String id, titre;
  final int minutes;
  final List<Block> blocks;

  /// Image choisie dans l'espace admin (adresse relative au serveur), ou null.
  final String? image;
  const Lesson(this.id, this.titre, this.minutes, this.blocks, {this.image});
  factory Lesson.fromJson(Json j) => Lesson(j['id'], j['titre'], (j['minutes'] as num).round(), [for (final b in j['blocks']) Block.fromJson(b)], image: j['image']);
}

class Chapter {
  final String id, titre, icon;
  final List<Lesson> lessons;

  /// Couleur (#RRGGBB) et image choisies dans l'espace admin, ou null.
  final String? couleur, image;
  const Chapter(this.id, this.titre, this.icon, this.lessons, {this.couleur, this.image});
  factory Chapter.fromJson(Json j) => Chapter(j['id'], j['titre'], j['icon'], [for (final l in j['lessons']) Lesson.fromJson(l)], couleur: j['couleur'], image: j['image']);

  /// Rend absolues les adresses d'images servies par le serveur.
  Chapter avecImages(String Function(String) absolu) => Chapter(id, titre, icon,
      [for (final l in lessons) Lesson(l.id, l.titre, l.minutes, l.blocks, image: l.image == null ? null : absolu(l.image!))],
      couleur: couleur, image: image == null ? null : absolu(image!));
}

class Sign {
  /// [texte] : ce que le panneau veut dire. [faire] : ce que le conducteur fait (peut manquer).
  final String id, nom, texte;
  final String? faire;
  const Sign(this.id, this.nom, this.texte, [this.faire]);
  factory Sign.fromJson(Json j) => Sign(j['id'], j['nom'], j['texte'], j['faire']);
}

class SignCategory {
  final String id, titre, aide;
  final String? source;
  final List<Sign> signs;
  const SignCategory(this.id, this.titre, this.aide, this.signs, {this.source});
  factory SignCategory.fromJson(Json j) => SignCategory(j['id'], j['titre'], j['aide'], [for (final s in j['signs']) Sign.fromJson(s)], source: j['source']);
}

class Offre {
  final String id, titre;
  final int prix, heures;
  final int? prixAvant;
  final List<String> details;
  final String? finLe;
  const Offre({required this.id, required this.titre, required this.prix, required this.heures, this.prixAvant, this.details = const [], this.finLe});
  factory Offre.fromJson(Json j) => Offre(
        id: j['id'], titre: j['titre'], prix: (j['prix'] as num).round(), heures: (j['heures'] as num).round(),
        prixAvant: (j['prixAvant'] as num?)?.round(), details: List<String>.from(j['details'] ?? const []), finLe: j['finLe']);
  int? get remise => prixAvant == null ? null : ((1 - prix / prixAvant!) * 100).round();
}

class AutoEcole {
  final String id, nom, commune, adresse, telephone;
  final double note;
  final int avis;
  final List<String> categories, creneaux;
  final List<Offre> offres;
  const AutoEcole({required this.id, required this.nom, required this.commune, required this.adresse, required this.telephone,
      required this.note, required this.avis, required this.categories, required this.creneaux, required this.offres});
  factory AutoEcole.fromJson(Json j) => AutoEcole(
        id: j['id'], nom: j['nom'], commune: j['commune'] ?? '', adresse: j['adresse'] ?? '', telephone: j['telephone'] ?? '',
        note: (j['note'] as num?)?.toDouble() ?? 0, avis: (j['avis'] as num?)?.round() ?? 0,
        categories: List<String>.from(j['categories'] ?? const []), creneaux: List<String>.from(j['creneaux'] ?? const []),
        offres: [for (final o in (j['offres'] ?? const [])) Offre.fromJson(o)]);
  Json toJson() => {
        'id': id, 'nom': nom, 'commune': commune, 'adresse': adresse, 'telephone': telephone, 'note': note, 'avis': avis,
        'categories': categories, 'creneaux': creneaux,
        'offres': [for (final o in offres) {'id': o.id, 'titre': o.titre, 'prix': o.prix, 'prixAvant': o.prixAvant, 'heures': o.heures, 'details': o.details, 'finLe': o.finLe}],
      };
}

class Competence {
  final String id, titre;
  const Competence(this.id, this.titre);
}

class Etape {
  final String id, titre;
  final List<Competence> items;
  const Etape(this.id, this.titre, this.items);
  factory Etape.fromJson(Json j) => Etape(j['id'], j['titre'], [for (final c in j['items']) Competence(c['id'], c['titre'])]);
}

// ——— Progression ———

class Answer {
  final String id;
  final List<int> picked;
  final bool ok;
  final int at;
  const Answer(this.id, this.picked, this.ok, this.at);
  factory Answer.fromJson(Json j) => Answer(j['id'], List<int>.from(j['picked']), j['ok'] == true, (j['at'] as num).round());
  Json toJson() => {'id': id, 'picked': picked, 'ok': ok, 'at': at};
}

class ExamResult {
  final int at, score, total, secondes;
  final List<String> ids, wrong;
  const ExamResult({required this.at, required this.score, required this.total, required this.secondes, required this.ids, required this.wrong});
  factory ExamResult.fromJson(Json j) => ExamResult(
        at: (j['at'] as num).round(), score: (j['score'] as num).round(), total: (j['total'] as num).round(), secondes: (j['secondes'] as num).round(),
        ids: List<String>.from(j['ids'] ?? const []), wrong: List<String>.from(j['wrong'] ?? const []));
  Json toJson() => {'at': at, 'score': score, 'total': total, 'secondes': secondes, 'ids': ids, 'wrong': wrong};
}

class SerieResult {
  final int at, score, total, secondes;
  final String nom, type;
  const SerieResult({required this.at, required this.nom, required this.type, required this.score, required this.total, required this.secondes});
  factory SerieResult.fromJson(Json j) => SerieResult(
      at: (j['at'] as num).round(), nom: j['nom'] ?? 'Série', type: j['type'] ?? 'serie', score: (j['score'] as num).round(), total: (j['total'] as num).round(), secondes: (j['secondes'] as num?)?.round() ?? 0);
  Json toJson() => {'at': at, 'nom': nom, 'type': type, 'score': score, 'total': total, 'secondes': secondes};
}

/// Notification envoyée par l'équipe depuis l'espace admin.
class NotifEleve {
  final String id, titre, message, type, creeLe;
  final bool lu;
  const NotifEleve({required this.id, required this.titre, required this.message, required this.type, required this.creeLe, required this.lu});
  factory NotifEleve.fromJson(Json j) => NotifEleve(id: j['id'], titre: j['titre'] ?? '', message: j['message'] ?? '', type: j['type'] ?? 'general', creeLe: j['creeLe'] ?? '', lu: j['lu'] == true);
}

/// Message entre l'élève et l'équipe.
class MessageEleve {
  final String id, de, texte, creeLe;
  final String? parNom;
  final bool lu;
  const MessageEleve({required this.id, required this.de, required this.texte, required this.creeLe, this.parNom, this.lu = false});
  factory MessageEleve.fromJson(Json j) => MessageEleve(id: j['id'], de: j['de'] ?? 'eleve', texte: j['texte'] ?? '', creeLe: j['creeLe'] ?? '', parNom: j['parNom'], lu: j['lu'] == true);
  bool get deLEquipe => de == 'equipe';
}

/// Attestation de formation délivrée par l'auto-école.
class AttestationEleve {
  final String numero, categorie, delivreLe;
  final int heures, lecons;
  const AttestationEleve({required this.numero, required this.categorie, required this.delivreLe, required this.heures, required this.lecons});
  factory AttestationEleve.fromJson(Json j) => AttestationEleve(numero: j['numero'] ?? '', categorie: j['categorie'] ?? 'B', delivreLe: j['delivreLe'] ?? '', heures: (j['heures'] as num?)?.round() ?? 0, lecons: (j['lecons'] as num?)?.round() ?? 0);
}

/// Même format que l'appli Expo, pour que la progression enregistrée sur le serveur soit partagée.
class Progress {
  final Map<String, Answer> answers;
  final Set<String> mastered;
  final List<ExamResult> exams;
  final Set<String> lessonsDone;
  final List<String> days;

  /// Panneaux et leçons ouverts par l'élève (identifiant → date de la première ouverture, en ms).
  final Map<String, int> signsSeen, lessonsSeen;

  /// Temps passé dans l'appli, en secondes.
  final int secondes;

  /// Séries terminées (hors examen blanc), pour les tentatives de quiz vues par l'auto-école.
  final List<SerieResult> series;
  const Progress({this.answers = const {}, this.mastered = const {}, this.exams = const [], this.lessonsDone = const {}, this.days = const [],
      this.signsSeen = const {}, this.lessonsSeen = const {}, this.secondes = 0, this.series = const []});

  factory Progress.fromJson(Json? j) {
    if (j == null) return const Progress();
    return Progress(
      answers: {for (final e in ((j['answers'] as Map?) ?? {}).entries) e.key as String: Answer.fromJson(Map<String, dynamic>.from(e.value))},
      mastered: {...((j['mastered'] as Map?) ?? {}).keys.cast<String>()},
      exams: [for (final e in (j['exams'] as List? ?? const [])) ExamResult.fromJson(Map<String, dynamic>.from(e))],
      lessonsDone: {...((j['lessonsDone'] as Map?) ?? {}).keys.cast<String>()},
      days: List<String>.from(j['days'] ?? const []),
      signsSeen: {for (final e in ((j['signsSeen'] as Map?) ?? {}).entries) e.key as String: (e.value as num).round()},
      lessonsSeen: {for (final e in ((j['lessonsSeen'] as Map?) ?? {}).entries) e.key as String: (e.value as num).round()},
      secondes: (j['secondes'] as num?)?.round() ?? 0,
      series: [for (final e in (j['series'] as List? ?? const [])) SerieResult.fromJson(Map<String, dynamic>.from(e))],
    );
  }
  Json toJson() => {
        'answers': {for (final e in answers.entries) e.key: e.value.toJson()},
        'mastered': {for (final id in mastered) id: true},
        'exams': [for (final e in exams) e.toJson()],
        'lessonsDone': {for (final id in lessonsDone) id: true},
        'days': days,
        'signsSeen': signsSeen,
        'lessonsSeen': lessonsSeen,
        'secondes': secondes,
        'series': [for (final s in series) s.toJson()],
      };
  Progress copyWith({Map<String, Answer>? answers, Set<String>? mastered, List<ExamResult>? exams, Set<String>? lessonsDone, List<String>? days,
          Map<String, int>? signsSeen, Map<String, int>? lessonsSeen, int? secondes, List<SerieResult>? series}) =>
      Progress(
        answers: answers ?? this.answers, mastered: mastered ?? this.mastered, exams: exams ?? this.exams,
        lessonsDone: lessonsDone ?? this.lessonsDone, days: days ?? this.days,
        signsSeen: signsSeen ?? this.signsSeen, lessonsSeen: lessonsSeen ?? this.lessonsSeen, secondes: secondes ?? this.secondes, series: series ?? this.series);
}

class Profil {
  final String prenom, nom, telephone, categorie;
  final String? autoEcoleId, dateExamen;
  const Profil({required this.prenom, required this.nom, this.telephone = '', this.categorie = 'B', this.autoEcoleId, this.dateExamen});
  factory Profil.fromJson(Json j) => Profil(
        prenom: j['prenom'] ?? '', nom: j['nom'] ?? '', telephone: j['telephone'] ?? '', categorie: j['categorie'] ?? 'B',
        autoEcoleId: j['autoEcoleId'], dateExamen: j['dateExamen']);
  Json toJson() => {'prenom': prenom, 'nom': nom, 'telephone': telephone, 'categorie': categorie, 'autoEcoleId': autoEcoleId, 'dateExamen': dateExamen};
  String get initiales => '${prenom.isEmpty ? '' : prenom[0]}${nom.isEmpty ? '' : nom[0]}'.toUpperCase();
  Profil copyWithExamen(String? d) => Profil(prenom: prenom, nom: nom, telephone: telephone, categorie: categorie, autoEcoleId: autoEcoleId, dateExamen: d);
}

enum TypeDemande { inscription, lecon, vehicule }

class Demande {
  final String id, autoEcoleId, date, creneau, message;
  final TypeDemande type;
  final String? offreId, boite, lieu, statut, reponse;
  final int? duree;

  /// Trajet du véhicule : départ (prise en charge), arrivée, distance et prix calculés par le serveur.
  final Point? depart, arrivee;
  final double? distanceKm;
  final int? prixTrajet;

  /// Moniteur et véhicule choisis par l'auto-école (texte prêt à afficher).
  final String? moniteur, vehicule;
  const Demande({required this.id, required this.type, required this.autoEcoleId, required this.date, required this.creneau,
      this.message = '', this.offreId, this.boite, this.duree, this.lieu, this.statut, this.reponse,
      this.depart, this.arrivee, this.distanceKm, this.prixTrajet, this.moniteur, this.vehicule});
  factory Demande.fromJson(Json j) => Demande(
        id: j['id'], type: TypeDemande.values.byName(j['type']), autoEcoleId: j['autoEcoleId'], date: j['date'], creneau: j['creneau'],
        message: j['message'] ?? '', offreId: j['offreId'], boite: j['boite'], duree: (j['duree'] as num?)?.round(), lieu: j['lieu'],
        statut: j['statut'], reponse: j['reponse'],
        depart: j['depart'] is Map ? Point.fromJson(Map<String, dynamic>.from(j['depart'])) : null,
        arrivee: j['arrivee'] is Map ? Point.fromJson(Map<String, dynamic>.from(j['arrivee'])) : null,
        distanceKm: (j['distanceKm'] as num?)?.toDouble(), prixTrajet: (j['prixTrajet'] as num?)?.round(),
        moniteur: j['moniteur'] is Map ? '${j['moniteur']['prenom']} ${j['moniteur']['nom']}' : j['moniteur'] is String ? j['moniteur'] : null,
        vehicule: j['vehicule'] is Map ? '${j['vehicule']['marque']} ${j['vehicule']['modele']} · ${j['vehicule']['immatriculation']}' : j['vehicule'] is String ? j['vehicule'] : null);
  Json toJson() => {
        'id': id, 'type': type.name, 'autoEcoleId': autoEcoleId, 'date': date, 'creneau': creneau, 'message': message,
        if (offreId != null) 'offreId': offreId, if (boite != null) 'boite': boite, if (duree != null) 'duree': duree,
        if (lieu != null) 'lieu': lieu, if (statut != null) 'statut': statut, if (reponse != null) 'reponse': reponse,
        if (depart != null) 'depart': depart!.toJson(), if (arrivee != null) 'arrivee': arrivee!.toJson(),
        if (distanceKm != null) 'distanceKm': distanceKm, if (prixTrajet != null) 'prixTrajet': prixTrajet,
        if (moniteur != null) 'moniteur': moniteur, if (vehicule != null) 'vehicule': vehicule,
      };
  /// Corps envoyé au serveur pour créer la demande.
  Json versServeur() => {
        'type': type.name, 'autoEcoleId': autoEcoleId, 'date': date, 'creneau': creneau,
        if (offreId != null) 'offreId': offreId, if (message.isNotEmpty) 'message': message,
        if (type == TypeDemande.vehicule) ...{
          'boite': boite, 'duree': duree, if ((lieu ?? '').isNotEmpty) 'lieu': lieu,
          if (depart != null) 'depart': depart!.toJson(), if (arrivee != null) 'arrivee': arrivee!.toJson(),
        },
      };
  bool get enCours => statut == null || statut == 'nouvelle' || statut == 'confirmee';
}

class Seance {
  final String id, date, moniteur, notes;
  final int minutes;
  const Seance(this.id, this.date, this.minutes, this.moniteur, this.notes);
  factory Seance.fromJson(Json j) => Seance(j['id'], j['date'], (j['minutes'] as num).round(), j['moniteur'] ?? '', j['notes'] ?? '');
  Json toJson() => {'id': id, 'date': date, 'minutes': minutes, 'moniteur': moniteur, 'notes': notes};
}

class Conduite {
  final List<Demande> demandes;
  final List<Seance> seances;
  final Map<String, int> competences;
  final int objectifHeures;
  const Conduite({this.demandes = const [], this.seances = const [], this.competences = const {}, this.objectifHeures = 20});
  factory Conduite.fromJson(Json? j) => j == null
      ? const Conduite()
      : Conduite(
          demandes: [for (final d in (j['demandes'] as List? ?? const [])) Demande.fromJson(Map<String, dynamic>.from(d))],
          seances: [for (final s in (j['seances'] as List? ?? const [])) Seance.fromJson(Map<String, dynamic>.from(s))],
          competences: {for (final e in ((j['competences'] as Map?) ?? {}).entries) e.key as String: (e.value as num).round()},
          objectifHeures: (j['objectifHeures'] as num?)?.round() ?? 20);
  Json toJson({bool avecDemandes = true}) => {
        if (avecDemandes) 'demandes': [for (final d in demandes) d.toJson()],
        'seances': [for (final s in seances) s.toJson()],
        'competences': competences,
        'objectifHeures': objectifHeures,
      };
  Conduite copyWith({List<Demande>? demandes, List<Seance>? seances, Map<String, int>? competences, int? objectifHeures}) => Conduite(
      demandes: demandes ?? this.demandes, seances: seances ?? this.seances, competences: competences ?? this.competences,
      objectifHeures: objectifHeures ?? this.objectifHeures);
  double get heures => seances.fold<int>(0, (s, x) => s + x.minutes) / 60;
}

/// Formule proposée à l'élève (prix en FCFA). [versements] : paiement en plusieurs fois.
class Formule {
  final String id, nom;
  final int prix;
  final List<int> versements;
  final List<String> details;
  const Formule(this.id, this.nom, this.prix, {this.versements = const [], this.details = const []});
  bool get enPlusieursFois => versements.length > 1;
  factory Formule.fromJson(Json j) => Formule(j['id'], j['nom'], (j['prix'] as num).round(),
      versements: [for (final v in (j['versements'] as List? ?? const [])) (v as num).round()], details: List<String>.from(j['details'] ?? const []));
}

/// Un versement enregistré par l'auto-école, avec son numéro de reçu.
class Versement {
  final String recu, moyen, reference, le;
  final int montant;
  const Versement({required this.recu, required this.montant, required this.moyen, this.reference = '', required this.le});
  factory Versement.fromJson(Json j) => Versement(recu: j['recu'], montant: (j['montant'] as num).round(), moyen: j['moyen'] ?? '', reference: j['reference'] ?? '', le: j['le']);
}

/// Paiement Wave ou Orange Money déclaré par l'élève, vérifié ensuite dans l'espace admin.
class Declaration {
  final String id, moyen, reference, le, statut;
  final int montant;
  final String? recu, motif;
  const Declaration({required this.id, required this.moyen, required this.montant, required this.reference, required this.le, required this.statut, this.recu, this.motif});
  factory Declaration.fromJson(Json j) => Declaration(id: j['id'], moyen: j['moyen'] ?? '', montant: (j['montant'] as num).round(), reference: j['reference'] ?? '', le: j['le'] ?? '', statut: j['statut'] ?? 'a_verifier', recu: j['recu'], motif: j['motif']);
}

/// Note donnée à l'élève par son moniteur ou l'équipe.
class NoteEleve {
  final String id, domaine, commentaire, le, parNom;
  /// Null pour un simple commentaire du moniteur, sans note.
  final double? note;
  const NoteEleve({required this.id, required this.note, required this.domaine, required this.commentaire, required this.le, required this.parNom});
  factory NoteEleve.fromJson(Json j) => NoteEleve(id: j['id'], note: (j['note'] as num?)?.toDouble(), domaine: j['domaine'] ?? 'conduite', commentaire: j['commentaire'] ?? '', le: j['le'] ?? '', parNom: j['parNom'] ?? '');
  static const libelles = {'code': 'Code', 'conduite': 'Conduite', 'manoeuvres': 'Manœuvres', 'circulation': 'Circulation', 'comportement': 'Comportement', 'examen-blanc': 'Examen blanc'};
  String get libelle => libelles[domaine] ?? domaine;
}

/// Formule choisie par l'élève et son échéancier.
class Commande {
  final String id, formuleId, formule, mode, statut, creeLe;
  final int total, paye, reste, prochain;
  final List<int> echeancier;
  final List<Versement> versements;
  final List<Declaration> declarations;
  const Commande({required this.id, required this.formuleId, required this.formule, required this.mode, required this.statut, required this.creeLe,
      required this.total, required this.paye, required this.reste, required this.prochain, required this.echeancier, required this.versements, this.declarations = const []});
  factory Commande.fromJson(Json j) => Commande(
        id: j['id'], formuleId: j['formuleId'], formule: j['formule'], mode: j['mode'], statut: j['statut'], creeLe: j['creeLe'],
        total: (j['total'] as num).round(), paye: (j['paye'] as num).round(), reste: (j['reste'] as num).round(), prochain: (j['prochain'] as num).round(),
        echeancier: [for (final v in j['echeancier'] as List) (v as num).round()],
        versements: [for (final v in (j['versements'] as List? ?? const [])) Versement.fromJson(Map<String, dynamic>.from(v))],
        declarations: [for (final v in (j['declarations'] as List? ?? const [])) Declaration.fromJson(Map<String, dynamic>.from(v))]);

  /// Paiements Wave ou Orange Money déclarés par l'élève et pas encore vérifiés.
  List<Declaration> get enVerification => declarations.where((d) => d.statut == 'a_verifier').toList();
}

/// Affiche d'une offre lancée depuis l'espace admin (accueil de l'appli).
class AfficheOffre {
  final String id, titre, texte, action;
  final String? image;
  const AfficheOffre({required this.id, required this.titre, this.texte = '', this.action = 'aucune', this.image});
  factory AfficheOffre.fromJson(Json j, String Function(String) absolu) => AfficheOffre(
        id: '${j['id']}',
        titre: '${j['titre'] ?? ''}',
        texte: '${j['texte'] ?? ''}',
        action: '${j['action'] ?? 'aucune'}',
        image: j['image'] is String && (j['image'] as String).isNotEmpty ? absolu(j['image'] as String) : null,
      );
}
