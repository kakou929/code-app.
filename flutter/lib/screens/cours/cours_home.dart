// Onglet Code : encart promotionnel et accès à l'entraînement.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../config.dart';
import '../../logic/quiz.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';
import 'panneaux.dart';
import 'quiz.dart';
import 'series.dart';
import 'stats.dart';
import 'theorie.dart';
import '../programme/programme.dart';

class CoursHome extends StatelessWidget {
  const CoursHome({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final p = s.progress;
    final errs = mistakes(s.questions, p).length;
    final jours = streak(p.days);
    final dernier = p.exams.lastOrNull;
    final vues = p.answers.length;
    return CScreen(
      bulle: true,
      title: s.profil != null ? 'Bonjour ${s.profil!.prenom}' : 'Code',
      subtitle: App.slogan,
      right: jours > 0
          ? Container(
              height: 34,
              padding: const EdgeInsets.symmetric(horizontal: 10),
              decoration: BoxDecoration(color: K.card, borderRadius: BorderRadius.circular(17)),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                const AppIcon('ilFire', size: 18),
                const SizedBox(width: 4),
                Text('$jours', style: const TextStyle(color: K.text, fontWeight: FontWeight.w800)),
              ]),
            )
          : null,
      children: [
        if (s.connecte || !s.enLigne) const CarteProgramme(),
        const Section('Quiz et entraînement'),
        RowTile(
          vignette: 'examen', image: s.image('examen'),
          title: 'Examen blanc',
          subtitle: dernier != null ? 'Dernier résultat : ${dernier.score}/${dernier.total}' : '${Examen.questions} questions en ${Examen.dureeMinutes} minutes, comme le jour J',
          onTap: () => ouvrirPleinEcran(context, const QuizScreen(mode: QuizMode.exam)),
        ),
        RowTile(vignette: 'series', image: s.image('series'), title: 'Séries de quiz', subtitle: 'Entraînez-vous par thème ou sur ${Examen.questions} questions.', onTap: () => ouvrir(context, const Series())),
        RowTile(vignette: 'theorie', image: s.image('theorie'), title: 'Cours de théorie', subtitle: '${s.content.lessons.length} leçons courtes, avec exemples', onTap: () => ouvrir(context, const Theorie())),
        RowTile(vignette: 'panneaux', image: s.image('panneaux'), title: 'Panneaux de signalisation', subtitle: 'Les panneaux par catégorie, et un quiz pour les reconnaître', onTap: () => ouvrir(context, const Panneaux())),
        RowTile(
          vignette: 'erreurs', image: s.image('erreurs'),
          title: 'Mes erreurs',
          subtitle: errs > 0 ? '$errs question${errs > 1 ? 's' : ''} à revoir' : "Rien à revoir pour l'instant",
          right: errs > 0 ? CBadge('$errs', tone: BadgeTone.ko) : null,
          onTap: () => ouvrir(context, const Erreurs()),
        ),
        RowTile(vignette: 'stats', image: s.image('stats'), title: 'Mes statistiques', subtitle: '$vues question${vues > 1 ? 's' : ''} vue${vues > 1 ? 's' : ''} sur ${s.questions.length}', onTap: () => ouvrir(context, const Stats())),
      ],
    );
  }
}
