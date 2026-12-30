// Formulaire d'inscription à la promotion Code + conduite (35 000 F), sans compte.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';

class InscriptionPromo extends StatefulWidget {
  const InscriptionPromo({super.key});
  @override
  State<InscriptionPromo> createState() => _InscriptionPromoState();
}

class _InscriptionPromoState extends State<InscriptionPromo> {
  late final AppState s = context.read<AppState>();
  late final prenom = TextEditingController(text: s.profil?.prenom);
  late final nom = TextEditingController(text: s.profil?.nom);
  late final tel = TextEditingController(text: s.profil?.telephone);
  final commune = TextEditingController();
  final message = TextEditingController();
  String erreur = '';
  bool envoi = false;

  @override
  void dispose() {
    for (final c in [prenom, nom, tel, commune, message]) {
      c.dispose();
    }
    super.dispose();
  }

  void _effacerErreur(String _) {
    if (erreur.isNotEmpty) setState(() => erreur = '');
  }

  Future<void> _envoyer() async {
    final t = tel.text.replaceAll(RegExp(r'\D'), '');
    if (prenom.text.trim().isEmpty || nom.text.trim().isEmpty || commune.text.trim().isEmpty) {
      setState(() => erreur = 'Remplissez votre prénom, votre nom et votre commune.');
      return;
    }
    if (t.length != 10) {
      setState(() => erreur = 'Entrez votre numéro sur 10 chiffres, par exemple 07 00 00 00 00.');
      return;
    }
    setState(() { envoi = true; erreur = ''; });
    try {
      await s.inscrirePromo(prenom: prenom.text.trim(), nom: nom.text.trim(), telephone: t, commune: commune.text.trim(), message: message.text.trim());
    } catch (e) {
      if (mounted) setState(() => erreur = '$e');
    } finally {
      if (mounted) setState(() => envoi = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final fait = context.watch<AppState>().promoInscrite;
    if (fait) {
      return CCard(
        child: Row(children: [
          Container(
            width: 44, height: 44,
            decoration: const BoxDecoration(color: K.okSoft, shape: BoxShape.circle),
            alignment: Alignment.center,
            child: const AppIcon('check', size: 24, color: K.ok),
          ),
          const SizedBox(width: S.md),
          const Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Inscription envoyée', style: T.h3),
            Text("Merci ! L'équipe Mondial Code vous appelle pour confirmer votre place à 35 000 FCFA.", style: T.small),
          ])),
        ]),
      );
    }
    return CCard(
      child: AutofillGroup(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Laissez vos coordonnées : nous vous appelons pour confirmer votre place et vous expliquer le paiement.', style: T.small),
          const Gap(S.md),
          CField(label: 'Prénom', controller: prenom, onChanged: _effacerErreur, autofill: const [AutofillHints.givenName]),
          CField(label: 'Nom', controller: nom, onChanged: _effacerErreur, autofill: const [AutofillHints.familyName]),
          CField(label: 'Téléphone', controller: tel, onChanged: _effacerErreur, keyboard: TextInputType.phone, placeholder: '07 00 00 00 00', autofill: const [AutofillHints.telephoneNumber]),
          CField(label: 'Commune ou quartier', controller: commune, onChanged: _effacerErreur, placeholder: 'Ex. Yopougon, Cocody Angré'),
          CField(label: 'Message (facultatif)', controller: message, maxLines: 3, maxLength: 500, placeholder: 'Ex. je suis disponible le samedi'),
          if (erreur.isNotEmpty) ErrorLine(erreur),
          CButton(envoi ? 'Envoi…' : "M'inscrire à la promotion", variant: BtnVariant.accent, disabled: envoi, onPressed: _envoyer),
        ]),
      ),
    );
  }
}
