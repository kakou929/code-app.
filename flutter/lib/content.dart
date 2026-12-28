// Contenus pédagogiques chargés depuis assets/data (exportés de la même source que l'appli Expo).
import 'dart:convert';
import 'package:flutter/services.dart' show rootBundle;
import 'models.dart';

class Content {
  /// Questions et séries : celles livrées avec l'appli, remplacées par celles de l'espace admin quand le serveur répond.
  List<Question> questions;
  List<ThemeQ> themes;
  /// Chapitres de cours : ceux livrés avec l'appli, remplacés par ceux de l'espace admin quand le serveur répond.
  List<Chapter> chapters;
  final List<SignCategory> signCategories;
  final List<AutoEcole> autoEcolesExemple;
  final List<Etape> etapes;
  final List<String> niveaux;
  final Map<String, String> icons;

  Content({required this.questions, required this.themes, required this.chapters, required this.signCategories,
      required this.autoEcolesExemple, required this.etapes, required this.niveaux, required this.icons});

  List<Lesson> get lessons => [for (final c in chapters) ...c.lessons];
  late final List<Sign> signs = [for (final c in signCategories) ...c.signs];
  late final List<Competence> competences = [for (final e in etapes) ...e.items];

  Sign? sign(String id) => signs.where((s) => s.id == id).firstOrNull;
  SignCategory categorieDe(Sign s) => signCategories.firstWhere((c) => c.signs.contains(s));
  Chapter? chapterOf(String lessonId) => chapters.where((c) => c.lessons.any((l) => l.id == lessonId)).firstOrNull;
  ThemeQ? theme(String id) => themes.where((t) => t.id == id).firstOrNull;
  Question? question(String id) => questions.where((q) => q.id == id).firstOrNull;

  static late Content i;

  static const fichiers = ['questions', 'themes', 'lessons', 'signs', 'auto_ecoles', 'competences', 'icons'];

  /// Charge les contenus depuis les assets de l'appli.
  static Future<Content> load() async => i = parse({for (final n in fichiers) n: await rootBundle.loadString('assets/data/$n.json')});

  /// Construit les contenus à partir des fichiers JSON (utilisé aussi par les tests).
  static Content parse(Map<String, String> brut) {
    dynamic j(String n) => jsonDecode(brut[n]!);
    final comp = j('competences') as Map<String, dynamic>;
    return Content(
      questions: [for (final q in j('questions')) Question.fromJson(q)],
      themes: [for (final t in j('themes')) ThemeQ.fromJson(t)],
      chapters: [for (final c in j('lessons')) Chapter.fromJson(c)],
      signCategories: [for (final c in j('signs')) SignCategory.fromJson(c)],
      autoEcolesExemple: [for (final a in j('auto_ecoles')) AutoEcole.fromJson(a)],
      etapes: [for (final e in comp['etapes']) Etape.fromJson(e)],
      niveaux: List<String>.from(comp['niveaux']),
      icons: Map<String, String>.from(j('icons')),
    );
  }
}
