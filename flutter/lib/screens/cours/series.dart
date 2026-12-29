// Séries par thème et liste des erreurs.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../config.dart';
import '../../logic/quiz.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/ui.dart';
import 'quiz.dart';

class Series extends StatelessWidget {
  const Series({super.key});
  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    return CScreen(title: 'Séries de quiz', back: true, children: [
      RowTile(
        vignette: 'examen',
        image: s.image('examen'),
        title: 'Examen blanc',
        subtitle: '${Examen.questions} questions, ${Examen.reussite} bonnes réponses pour réussir, ${Examen.dureeMinutes} minutes',
        onTap: () => ouvrirPleinEcran(context, const QuizScreen(mode: QuizMode.exam)),
      ),
      const Section('Par thème'),
      for (final t in s.content.themes)
        Builder(builder: (context) {
          final st = themeStats(s.questions, s.progress, t.id);
          final fini = st.total > 0 && st.mastered == st.total;
          return RowTile(
            vignette: illustrationDe(t.id),
            image: s.image('theme-${t.id}'),
            title: t.titre,
            right: Text('${st.mastered}/${st.total}', style: TextStyle(color: fini ? K.ok : K.muted, fontWeight: FontWeight.w700)),
            onTap: () => ouvrirPleinEcran(context, QuizScreen(mode: QuizMode.theme, theme: t.id)),
          );
        }),
    ]);
  }
}

class Erreurs extends StatelessWidget {
  const Erreurs({super.key});
  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final list = mistakes(s.questions, s.progress);
    return CScreen(title: 'Mes erreurs', back: true, children: [
      if (list.isEmpty)
        const Empty(illus: 'ilParty', title: 'Aucune erreur à revoir', text: 'Les questions ratées apparaîtront ici. Réussissez-les pour les retirer de la liste.')
      else ...[
        CButton('Revoir les ${list.length} questions', icon: 'refresh', onPressed: () => ouvrirPleinEcran(context, const QuizScreen(mode: QuizMode.erreurs))),
        const Gap(S.lg),
        for (final q in list)
          CCard(
            margin: const EdgeInsets.only(bottom: S.sm),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(q.q, style: T.h3),
              const SizedBox(height: 6),
              Text('Bonne réponse : ${q.good.map((g) => q.choices[g]).join(' ; ')}', style: T.small.copyWith(color: K.ok)),
            ]),
          ),
      ],
    ]);
  }
}
