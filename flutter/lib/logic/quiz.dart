// Logique pure de l'entraînement : sans Flutter, testée par test/quiz_test.dart.
import 'dart:math';
import '../models.dart';

bool isCorrect(Question q, List<int> picked) {
  if (picked.length != q.good.length) return false;
  final a = [...picked]..sort();
  final b = [...q.good]..sort();
  for (var i = 0; i < a.length; i++) {
    if (a[i] != b[i]) return false;
  }
  return true;
}

/// Mélange déterministe si une graine est donnée (utile aux tests), sinon aléatoire.
List<T> shuffle<T>(List<T> list, [int? seed]) => [...list]..shuffle(seed == null ? Random() : Random(seed));

/// Tire une série d'examen blanc : on répartit les questions entre les thèmes, puis on complète, sans doublon.
List<Question> buildExam(List<Question> bank, int count, [int? seed]) {
  final byTheme = <String, List<Question>>{};
  for (final q in shuffle(bank, seed)) {
    byTheme.putIfAbsent(q.theme, () => []).add(q);
  }
  final picked = <Question>[];
  final lists = byTheme.values.toList();
  final max = min(count, bank.length);
  for (var round = 0; picked.length < max; round++) {
    var added = false;
    for (final l in lists) {
      if (round < l.length && picked.length < max) {
        picked.add(l[round]);
        added = true;
      }
    }
    if (!added) break;
  }
  return shuffle(picked, seed == null ? null : seed + 1);
}

typedef ThemeStats = ({int total, int done, int mastered});

ThemeStats themeStats(List<Question> bank, Progress p, String theme) {
  final qs = bank.where((q) => q.theme == theme);
  return (
    total: qs.length,
    done: qs.where((q) => p.answers.containsKey(q.id)).length,
    mastered: qs.where((q) => p.mastered.contains(q.id)).length,
  );
}

/// Questions dont la dernière réponse était fausse.
List<Question> mistakes(List<Question> bank, Progress p) => bank.where((q) => p.answers[q.id] != null && !p.answers[q.id]!.ok).toList();

String dayKey(DateTime d) => '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

Progress recordAnswer(Progress p, Question q, List<int> picked, [DateTime? now]) {
  final t = now ?? DateTime.now();
  final ok = isCorrect(q, picked);
  final day = dayKey(t);
  final days = p.days.contains(day) ? p.days : [...p.days, day];
  return p.copyWith(
    answers: {...p.answers, q.id: Answer(q.id, picked, ok, t.millisecondsSinceEpoch)},
    mastered: ok ? {...p.mastered, q.id} : p.mastered,
    days: days.length > 120 ? days.sublist(days.length - 120) : days,
  );
}

Progress recordExam(Progress p, ExamResult r) {
  final exams = [...p.exams, r];
  return p.copyWith(exams: exams.length > 50 ? exams.sublist(exams.length - 50) : exams);
}

/// Niveau de préparation (0 à 100) : 40 % pour la part des questions réussies,
/// 60 % pour la moyenne des 3 derniers examens blancs. Sans examen blanc, plafond à 40.
int readiness(List<Question> bank, Progress p) {
  final ids = {for (final q in bank) q.id};
  final coverage = bank.isEmpty ? 0.0 : p.mastered.where(ids.contains).length / bank.length;
  final last = p.exams.length > 3 ? p.exams.sublist(p.exams.length - 3) : p.exams;
  if (last.isEmpty) return (coverage * 40).round();
  final avg = last.fold<double>(0, (s, e) => s + e.score / e.total) / last.length;
  return (100 * (0.4 * coverage + 0.6 * avg)).round();
}

String readinessLabel(int n) => n >= 85
    ? "Prêt pour l'examen"
    : n >= 65
        ? 'Presque prêt'
        : n >= 35
            ? 'En bonne voie'
            : 'On démarre';

/// Nombre de jours consécutifs d'entraînement jusqu'à aujourd'hui (ou hier).
int streak(List<String> days, [DateTime? now]) {
  final set = days.toSet();
  var t = now ?? DateTime.now();
  if (!set.contains(dayKey(t))) t = t.subtract(const Duration(days: 1));
  var n = 0;
  while (set.contains(dayKey(t))) {
    n++;
    t = t.subtract(const Duration(days: 1));
  }
  return n;
}

int? daysUntil(String? iso, [DateTime? now]) {
  final d = DateTime.tryParse(iso ?? '');
  if (d == null) return null;
  final n = now ?? DateTime.now();
  return DateTime(d.year, d.month, d.day).difference(DateTime(n.year, n.month, n.day)).inHours ~/ 24;
}

String formatDuree(int s) => '${s ~/ 60} min ${(s % 60).toString().padLeft(2, '0')} s';

const _jours = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const joursCourts = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];
const _mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/// « 2026-12-28 » → « lundi 28 décembre »
String dateFr(String iso) {
  final d = DateTime.tryParse(iso);
  if (d == null) return iso;
  return '${_jours[d.weekday - 1]} ${d.day} ${_mois[d.month - 1]}';
}

/// Nombre à virgule à la française : 1.5 → « 1,5 »
String nombreFr(double v) {
  final r = (v * 10).round() / 10;
  return r == r.roundToDouble() ? r.round().toString() : r.toString().replaceAll('.', ',');
}
