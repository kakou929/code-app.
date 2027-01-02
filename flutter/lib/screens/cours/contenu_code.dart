// Tout le code de la route, gratuit : programme du jour, quiz, cours, panneaux, erreurs et statistiques.
// Affiché dans la carte « Code de la route » de l'onglet Offres.
import 'package:material_ui/material_ui.dart';
import '../../config.dart';
import '../../logic/quiz.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../widgets/ui.dart';
import '../programme/programme.dart';
import 'panneaux.dart';
import 'quiz.dart';
import 'series.dart';
import 'stats.dart';
import 'theorie.dart';

List<Widget> contenuCode(BuildContext context, AppState s) {
  final p = s.progress;
  final errs = mistakes(s.questions, p).length;
  final dernier = p.exams.lastOrNull;
  final vues = p.answers.length;
  return [
    if (s.connecte || !s.enLigne) const CarteProgramme(),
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
  ];
}
