// Inscription ou connexion à un compte en ligne (serveur Node.js).
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../config.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/ui.dart';

class CompteScreen extends StatefulWidget {
  const CompteScreen({super.key, required this.inscription, this.retour = false});
  final bool inscription;

  /// Vrai : après connexion, on revient à l'écran précédent (une demande en cours, par exemple).
  final bool retour;
  @override
  State<CompteScreen> createState() => _CompteScreenState();
}

class _CompteScreenState extends State<CompteScreen> {
  final prenom = TextEditingController(), nom = TextEditingController(), tel = TextEditingController(), mdp = TextEditingController();
  String categorie = 'B';
  String erreur = '';
  bool envoi = false;

  @override
  void dispose() {
    for (final c in [prenom, nom, tel, mdp]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _valider() async {
    final s = context.read<AppState>();
    final insc = widget.inscription;
    final t = tel.text.replaceAll(RegExp(r'\D'), '');
    setState(() => erreur = '');
    if (insc && (prenom.text.trim().isEmpty || nom.text.trim().isEmpty)) return setState(() => erreur = 'Indiquez votre prénom et votre nom.');
    if (t.length != 10) return setState(() => erreur = 'Le numéro doit avoir 10 chiffres, par exemple 07 00 00 00 00.');
    if (mdp.text.length < 8) return setState(() => erreur = 'Le mot de passe doit avoir 8 caractères au moins.');
    setState(() => envoi = true);
    try {
      if (insc) {
        await s.inscription(prenom: prenom.text.trim(), nom: nom.text.trim(), telephone: t, motDePasse: mdp.text, categorie: categorie);
      } else {
        await s.connexion(t, mdp.text);
      }
      if (!mounted) return;
      widget.retour ? Navigator.of(context).pop() : shell.accueil();
    } catch (e) {
      if (mounted) setState(() => erreur = '$e');
    } finally {
      if (mounted) setState(() => envoi = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final insc = widget.inscription;
    return CScreen(title: insc ? 'Créer mon compte' : 'Se connecter', back: true, noTabBar: true, children: [
      AutofillGroup(
        child: Column(children: [
          if (insc) ...[
            CField(label: 'Prénom', controller: prenom, autofill: const [AutofillHints.givenName]),
            CField(label: 'Nom', controller: nom, autofill: const [AutofillHints.familyName]),
          ],
          CField(label: 'Téléphone', controller: tel, keyboard: TextInputType.phone, placeholder: '07 00 00 00 00', autofill: const [AutofillHints.telephoneNumber]),
          CField(label: 'Mot de passe', controller: mdp, obscure: true, hint: insc ? '8 caractères au moins.' : null,
              autofill: [insc ? AutofillHints.newPassword : AutofillHints.password]),
        ]),
      ),
      if (insc) ...[
        const Align(alignment: Alignment.centerLeft, child: Text('Permis préparé', style: TextStyle(color: K.muted, fontSize: 13, fontWeight: FontWeight.w700))),
        const Gap(6),
        Align(alignment: Alignment.centerLeft, child: Wrap(spacing: S.sm, children: [for (final c in ['B', 'A', 'C']) CChip('Permis $c', active: categorie == c, onTap: () => setState(() => categorie = c))])),
        const Gap(S.lg),
      ],
      if (erreur.isNotEmpty) ErrorLine(erreur),
      CButton(envoi ? 'Patientez…' : insc ? 'Créer mon compte' : 'Se connecter', variant: BtnVariant.accent, disabled: envoi, onPressed: _valider),
      const Gap(S.sm),
      CButton(insc ? "J'ai déjà un compte" : 'Créer un compte', variant: BtnVariant.ghost, onPressed: () => remplacer(context, CompteScreen(inscription: !insc, retour: widget.retour))),
      if (insc)
        const Padding(padding: EdgeInsets.only(top: S.md), child: Text("En créant un compte, vous acceptez les conditions d'utilisation de ${App.nom}.", textAlign: TextAlign.center, style: T.small)),
    ]);
  }
}
