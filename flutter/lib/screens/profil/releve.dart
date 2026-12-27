// Relevé de l'élève : résultats des quiz et examens blancs, temps passé, panneaux et leçons vus.
// Les mêmes chiffres sont envoyés au serveur pour le tableau de bord de l'auto-école.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../config.dart';
import '../../logic/quiz.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';

String dureeLisible(int secondes) {
  final h = secondes ~/ 3600, m = (secondes % 3600) ~/ 60;
  return h > 0 ? '$h h ${m.toString().padLeft(2, '0')}' : '$m min';
}

class ReleveScreen extends StatelessWidget {
  const ReleveScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final p = s.progress;
    final r = s.releve();
    final exams = p.exams.reversed.toList();
    final moyenne = exams.isEmpty ? null : (exams.fold<int>(0, (n, e) => n + e.score) / exams.length);
    final reussite = p.answers.isEmpty ? 0 : (100 * p.answers.values.where((a) => a.ok).length / p.answers.length).round();
    final prep = readiness(s.questions, p);
    final pret = prep >= 85 && exams.isNotEmpty && exams.first.score >= Examen.reussite;
    final panneaux = (r['panneauxVus'] as List).cast<String>();
    final lecons = (r['leconsVues'] as List).cast<String>();
    final themes = (r['themes'] as List).cast<Map<String, dynamic>>().where((t) => (t['vues'] as int) > 0).toList();

    Widget chiffre(String icone, String valeur, String libelle) => Expanded(
          child: CCard(
            padding: const EdgeInsets.all(S.md),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              AppIcon(icone, size: 20, color: K.primary),
              const Gap(S.sm),
              Text(valeur, style: const TextStyle(fontFamily: 'Outfit', color: K.ink, fontSize: 22, fontWeight: FontWeight.w800)),
              Text(libelle, style: T.small),
            ]),
          ),
        );

    return CScreen(title: 'Mon relevé', subtitle: 'Vos résultats, mis à jour à chaque quiz', back: true, children: [
      CCard(
        color: pret ? K.okSoft : const Color(0xFFFFF4E0),
        border: pret ? K.okSoft : const Color(0xFFFFD58A),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          AppIcon(pret ? 'check' : 'flag', size: 20, color: pret ? K.ok : K.warn),
          const SizedBox(width: S.sm),
          Expanded(
            child: Text(
              pret
                  ? "Vous êtes prêt pour l'examen du code : continuez à vous entraîner jusqu'au jour J."
                  : "Poursuivez votre apprentissage avant de vous présenter à l'examen. Visez ${Examen.reussite}/${Examen.questions} à l'examen blanc.",
              style: T.body,
            ),
          ),
        ]),
      ),
      const Gap(S.md),
      Row(children: [
        chiffre('cours', '${p.answers.length}', 'Questions faites'),
        const SizedBox(width: S.sm),
        chiffre('flag', moyenne == null ? '—' : '${moyenne.toStringAsFixed(1).replaceAll('.', ',')}/${Examen.questions}', 'Note moyenne'),
      ]),
      const Gap(S.sm),
      Row(children: [
        chiffre('clock', dureeLisible(s.secondesDansAppli), 'Temps dans l\'appli'),
        const SizedBox(width: S.sm),
        chiffre('speed', '$reussite %', 'Bonnes réponses'),
      ]),
      const Section('Examens blancs'),
      if (exams.isEmpty)
        const Text('Aucun examen blanc pour le moment.', style: T.small)
      else
        CCard(
          padding: const EdgeInsets.symmetric(horizontal: S.lg, vertical: S.sm),
          child: Column(children: [
            for (final (i, e) in exams.take(20).indexed)
              Container(
                padding: const EdgeInsets.symmetric(vertical: S.md),
                decoration: BoxDecoration(border: i > 0 ? const Border(top: BorderSide(color: K.line)) : null),
                child: Row(children: [
                  Expanded(child: Text(dateFr(DateTime.fromMillisecondsSinceEpoch(e.at).toIso8601String()), style: T.body)),
                  Text(formatDuree(e.secondes), style: T.small),
                  const SizedBox(width: S.md),
                  Text('${e.score}/${e.total}', style: T.body.copyWith(fontWeight: FontWeight.w800, color: e.score >= Examen.reussite ? K.ok : K.ko)),
                ]),
              ),
          ]),
        ),
      if (themes.isNotEmpty) ...[
        const Section('Par thème'),
        CCard(
          padding: const EdgeInsets.symmetric(horizontal: S.lg, vertical: S.sm),
          child: Column(children: [
            for (final (i, t) in themes.indexed)
              Container(
                padding: const EdgeInsets.symmetric(vertical: S.md),
                decoration: BoxDecoration(border: i > 0 ? const Border(top: BorderSide(color: K.line)) : null),
                child: Row(children: [
                  Expanded(child: Text('${t['nom']}', style: T.body)),
                  Text('${t['vues']} vues · ${t['reussite']} %', style: T.small),
                ]),
              ),
          ]),
        ),
      ],
      Section('Panneaux vus (${panneaux.length})'),
      Text(panneaux.isEmpty ? 'Aucun panneau ouvert pour le moment.' : panneaux.join(' · '), style: T.small),
      Section('Leçons ouvertes (${lecons.length})'),
      Text(lecons.isEmpty ? 'Aucune leçon ouverte pour le moment.' : lecons.join(' · '), style: T.small),
      const Gap(S.lg),
      if (s.enLigne) const Text("Votre auto-école voit ce relevé dans son espace, pour suivre votre progression.", style: T.small),
    ]);
  }
}
