// Contenus et logique de l'entraînement (même vérifications que l'appli Expo).
import 'dart:convert';
import 'dart:io';
import 'package:code_eleves/logic/quiz.dart';
import 'package:code_eleves/models.dart';
import 'package:code_eleves/services/api.dart';
import 'package:flutter_test/flutter_test.dart';
import 'helpers.dart';

void main() {
  final c = contenu();
  const themes = ['circulation', 'conducteur', 'route', 'usagers', 'divers', 'secours', 'vehicule', 'mecanique', 'securite', 'environnement'];

  test('banque de questions cohérente', () {
    final ids = <String>{};
    for (final q in c.questions) {
      expect(ids.add(q.id), isTrue, reason: 'id en double : ${q.id}');
      expect(themes, contains(q.theme));
      expect(q.choices.length, inInclusiveRange(2, 4), reason: q.id);
      expect(q.good, isNotEmpty, reason: q.id);
      for (final g in q.good) {
        expect(g, inInclusiveRange(0, q.choices.length - 1), reason: q.id);
      }
      expect(q.why.length, greaterThan(10), reason: q.id);
      if (q.sign != null) expect(c.sign(q.sign!), isNotNull, reason: '${q.id} → ${q.sign}');
    }
    expect(c.questions.length, greaterThanOrEqualTo(80));
    for (final t in themes) {
      expect(c.questions.where((q) => q.theme == t).length, greaterThanOrEqualTo(6), reason: t);
    }
  });

  test('pas de code français : ni euro ni €', () {
    for (final n in ['questions', 'lessons', 'auto_ecoles']) {
      expect(File('assets/data/$n.json').readAsStringSync(), isNot(matches(RegExp('€|euro', caseSensitive: false))));
    }
  });

  test('chaque panneau a son dessin, chaque leçon cite des panneaux existants', () {
    for (final s in c.signs) {
      expect(File('assets/signs/${s.id}.svg').existsSync(), isTrue, reason: s.id);
    }
    for (final l in c.lessons) {
      for (final b in l.blocks.where((b) => b.t == 'signs')) {
        for (final id in b.items) {
          expect(c.sign(id), isNotNull, reason: '${l.id} → $id');
        }
      }
    }
  });

  test('offres : prix en FCFA, aucun numéro de téléphone inventé', () {
    for (final a in c.autoEcolesExemple) {
      expect(a.telephone, '');
      for (final o in a.offres) {
        expect(o.prix, greaterThan(0));
        if (o.prixAvant != null) expect(o.prixAvant!, greaterThan(o.prix));
      }
    }
    expect(jsonEncode(c.icons), isNot(contains('0788005332')));
  });

  test('examen blanc : 40 questions uniques, tous les thèmes', () {
    final e = buildExam(c.questions, 40, 42);
    expect(e.length, 40);
    expect(e.map((q) => q.id).toSet().length, 40);
    for (final t in themes) {
      expect(e.any((q) => q.theme == t), isTrue, reason: t);
    }
    expect(buildExam(c.questions, 40, 7).map((q) => q.id), buildExam(c.questions, 40, 7).map((q) => q.id));
  });

  test('correction des réponses multiples', () {
    const q = Question(id: 'x', theme: 'route', q: '?', choices: ['a', 'b', 'c'], good: [0, 2], why: '..........');
    expect(isCorrect(q, [2, 0]), isTrue);
    expect(isCorrect(q, [0]), isFalse);
    expect(isCorrect(q, [0, 1, 2]), isFalse);
  });

  test('progression, erreurs et niveau de préparation', () {
    var p = const Progress();
    final q = c.questions.first;
    final faux = [for (var i = 0; i < q.choices.length; i++) i].firstWhere((i) => !q.good.contains(i));
    p = recordAnswer(p, q, [faux]);
    expect(mistakes(c.questions, p).length, 1);
    p = recordAnswer(p, q, q.good);
    expect(mistakes(c.questions, p), isEmpty);
    expect(readiness(c.questions, p), lessThanOrEqualTo(40));
    p = recordExam(p, const ExamResult(at: 1, score: 40, total: 40, secondes: 600, ids: [], wrong: []));
    expect(readiness(c.questions, p), greaterThanOrEqualTo(60));
    // La progression garde le même format que l'appli Expo (partagée par le serveur).
    final relu = Progress.fromJson(jsonDecode(jsonEncode(p.toJson())));
    expect(relu.mastered, p.mastered);
    expect(relu.exams.single.score, 40);
  });

  test('série de jours, compte à rebours et dates en français', () {
    final now = DateTime(2026, 12, 26, 12);
    String d(int n) => dayKey(now.subtract(Duration(days: n)));
    expect(streak([d(0), d(1), d(2)], now), 3);
    expect(streak([d(1), d(2)], now), 2);
    expect(streak([d(2)], now), 0);
    expect(daysUntil('2027-01-05', now), 10);
    expect(dateFr('2026-12-28'), 'lundi 28 décembre');
    expect(nombreFr(1.5), '1,5');
  });

  test('adresse complète des images servies par le serveur', () {
    final b = HttpBackend('https://api.exemple.ci/');
    expect(b.absolu('/api/images/promo?v=1'), 'https://api.exemple.ci/api/images/promo?v=1');
    expect(b.absolu('https://autre.ci/x.jpg'), 'https://autre.ci/x.jpg');
  });
}
