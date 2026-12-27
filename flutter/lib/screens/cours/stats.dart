// Statistiques : préparation, examens blancs, progression par thème.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../config.dart';
import '../../logic/quiz.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/ui.dart';

class Stats extends StatelessWidget {
  const Stats({super.key});
  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final p = s.progress;
    final exams = p.exams.length > 8 ? p.exams.sublist(p.exams.length - 8) : p.exams;
    final chiffres = [('${readiness(s.questions, p)}', 'Préparation'), ('${p.answers.length}', 'Vues'), ('${p.mastered.length}', 'Réussies')];
    return CScreen(title: 'Mes statistiques', back: true, children: [
      Row(children: [
        for (final (i, (v, l)) in chiffres.indexed) ...[
          if (i > 0) const SizedBox(width: S.sm),
          Expanded(
            child: CCard(
              padding: const EdgeInsets.symmetric(vertical: S.lg, horizontal: S.sm),
              child: Column(children: [
                Text(v, style: const TextStyle(color: K.primary, fontSize: 26, fontWeight: FontWeight.w900)),
                Text(l, style: T.small),
              ]),
            ),
          ),
        ],
      ]),
      const Section('Examens blancs'),
      if (exams.isEmpty)
        const Empty(illus: 'ilStopwatch', title: "Pas encore d'examen blanc", text: 'Les résultats de vos séries de ${Examen.questions} questions s\'afficheront ici.')
      else
        CCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            SizedBox(
              height: 120,
              child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                for (final e in exams)
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 3),
                      child: Column(mainAxisAlignment: MainAxisAlignment.end, children: [
                        Text('${e.score}', style: TextStyle(color: e.score >= Examen.reussite ? K.ok : K.muted, fontSize: 11, fontWeight: FontWeight.w800)),
                        const SizedBox(height: 4),
                        Container(
                          height: (e.score / e.total * 90).clamp(6, 90).toDouble(),
                          decoration: BoxDecoration(color: e.score >= Examen.reussite ? K.ok : K.primary, borderRadius: BorderRadius.circular(6)),
                        ),
                      ]),
                    ),
                  ),
              ]),
            ),
            const Gap(S.md),
            Text('Réussite à partir de ${Examen.reussite}/${Examen.questions}. Dernier temps : ${formatDuree(exams.last.secondes)}.', style: T.small),
          ]),
        ),
      const Section('Par thème'),
      for (final t in s.content.themes)
        Builder(builder: (_) {
          final st = themeStats(s.questions, p, t.id);
          final fini = st.total > 0 && st.mastered == st.total;
          return Padding(
            padding: const EdgeInsets.only(bottom: S.md),
            child: Column(children: [
              Row(children: [
                IconBox(t.icon, size: 28),
                const SizedBox(width: S.sm),
                Expanded(child: Text(t.titre, style: T.body, maxLines: 1, overflow: TextOverflow.ellipsis)),
                Text('${st.mastered}/${st.total}', style: T.small),
              ]),
              const SizedBox(height: 6),
              CProgress(st.total > 0 ? st.mastered / st.total : 0, color: fini ? K.ok : K.primary),
            ]),
          );
        }),
    ]);
  }
}
