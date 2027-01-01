// Racine de l'appli séparée « Mondial Moniteur » : connexion réservée aux moniteurs, puis leurs 5 écrans.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/ui.dart';
import 'espace_moniteur.dart';

class MoniteurRacine extends StatelessWidget {
  const MoniteurRacine({super.key});
  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    if (s.estMoniteur) return const EspaceMoniteurApp();
    if (s.session != null) return const _CompteEleve();
    return const ConnexionMoniteur();
  }
}

class ConnexionMoniteur extends StatefulWidget {
  const ConnexionMoniteur({super.key});
  @override
  State<ConnexionMoniteur> createState() => _ConnexionMoniteurState();
}

class _ConnexionMoniteurState extends State<ConnexionMoniteur> {
  final _tel = TextEditingController(), _mdp = TextEditingController();
  String _erreur = '';
  bool _envoi = false;

  Future<void> _valider() async {
    setState(() { _envoi = true; _erreur = ''; });
    try {
      await context.read<AppState>().connexion(_tel.text.replaceAll(RegExp(r'\D'), ''), _mdp.text);
    } catch (e) {
      if (mounted) setState(() => _erreur = '$e');
    } finally {
      if (mounted) setState(() => _envoi = false);
    }
  }

  @override
  Widget build(BuildContext context) => CScreen(
        title: 'Mondial Moniteur',
        subtitle: 'Espace des moniteurs de conduite',
        noTabBar: true,
        pub: false,
        children: [
          ClipRRect(borderRadius: BorderRadius.circular(R.md), child: Image.asset('assets/images/logo-moniteur.png', height: 96, width: 96)),
          const Gap(S.lg),
          const Text("Connectez-vous avec le numéro et le mot de passe provisoire donnés par votre auto-école. Vous choisirez votre propre mot de passe ensuite.", style: T.body),
          const Gap(S.lg),
          AutofillGroup(
            child: Column(children: [
              CField(label: 'Téléphone', controller: _tel, keyboard: TextInputType.phone, placeholder: '07 00 00 00 00', autofill: const [AutofillHints.telephoneNumber]),
              CField(label: 'Mot de passe', controller: _mdp, obscure: true, autofill: const [AutofillHints.password]),
            ]),
          ),
          if (_erreur.isNotEmpty) ErrorLine(_erreur),
          const Gap(S.md),
          CButton(_envoi ? 'Patientez…' : 'Se connecter', disabled: _envoi, onPressed: _valider),
          const Gap(S.lg),
          const Text("Pas encore de compte ? Demandez à votre auto-école de le créer dans son espace admin, rubrique Moniteurs.", style: T.small),
        ],
      );
}

class _CompteEleve extends StatelessWidget {
  const _CompteEleve();
  @override
  Widget build(BuildContext context) => CScreen(
        title: 'Compte élève',
        noTabBar: true,
        pub: false,
        children: [
          const Text("Ce compte est un compte élève. Mondial Moniteur est réservé aux moniteurs : pour réviser le code ou réserver une leçon, utilisez l'appli Mondial Code.", style: T.body),
          const Gap(S.lg),
          CButton('Se déconnecter', onPressed: () => context.read<AppState>().deconnexion()),
        ],
      );
}
