// Conditions d'utilisation et confidentialité.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../config.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/ui.dart';

class Conditions extends StatelessWidget {
  const Conditions({super.key});
  @override
  Widget build(BuildContext context) {
    final enLigne = context.watch<AppState>().enLigne;
    final parties = [
      enLigne
          ? ('Vos données', "Avec un compte, ${App.nom} enregistre sur son serveur votre nom, votre numéro, votre mot de passe (protégé, jamais lisible), vos demandes et votre progression. Ils servent à faire marcher l'appli et ne sont pas vendus.")
          : ('Vos données', "${App.nom} enregistre votre profil, vos réponses et vos heures de conduite uniquement sur votre téléphone. Rien n'est envoyé à un serveur."),
      enLigne
          ? ('Auto-écoles', "L'auto-école que vous choisissez, ou à qui vous envoyez une demande, voit votre nom, votre numéro, vos demandes et le résumé de votre préparation.")
          : ('Demandes aux auto-écoles', "Quand vous envoyez une demande par WhatsApp ou par téléphone, c'est vous qui la transmettez à l'auto-école, avec les informations que vous choisissez."),
      ('Contenu pédagogique', "Les questions et les cours aident à réviser. Ils ne remplacent pas la formation d'une auto-école agréée. Le format de l'examen (${Examen.questions} questions, ${Examen.reussite} bonnes réponses) est donné à titre indicatif."),
      ('Paiements', "Aucun paiement ne se fait dans l'appli. Les prix, inscriptions et véhicules se règlent directement avec l'auto-école."),
      ('Effacer vos données', enLigne
          ? 'Dans Profil, « Supprimer mon compte » efface définitivement votre compte, vos demandes et votre progression du serveur.'
          : 'Dans Profil, vous pouvez remettre votre progression à zéro ou supprimer votre profil à tout moment.'),
      ('Crédits', "Vidéos du Module de conduite : voix de synthèse Piper, voix « SIWIS » (Université d'Édimbourg, licence CC BY 4.0). Lecture de l'examen blanc : voix du téléphone."),
    ];
    return CScreen(title: 'Conditions et confidentialité', back: true, children: [
      for (final (t, x) in parties)
        Padding(
          padding: const EdgeInsets.only(bottom: S.xl),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(t, style: T.h3), const SizedBox(height: 6), Text(x, style: T.body.copyWith(color: K.muted))]),
        ),
    ]);
  }
}
