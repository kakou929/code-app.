// Inscription à la promotion Code + conduite (35 000 F), réservée aux élèves qui ont un compte Mondial Code.
// Sans compte : un bouton pour le créer. Déjà inscrit : un message à la place du formulaire.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../profil/compte.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';

class InscriptionPromo extends StatefulWidget {
  const InscriptionPromo({super.key, this.cadre = true});
  /// Faux : sans carte autour, quand le formulaire se déroule dans une carte repliable.
  final bool cadre;
  @override
  State<InscriptionPromo> createState() => _InscriptionPromoState();
}

class _InscriptionPromoState extends State<InscriptionPromo> {
  late final AppState s = context.read<AppState>();
  final prenom = TextEditingController();
  final nom = TextEditingController();
  final tel = TextEditingController();
  bool _prerempli = false;

  /// Prénom, nom et numéro repris du compte, une fois l'élève connecté.
  void _preremplir() {
    if (_prerempli || !s.connecte) return;
    _prerempli = true;
    final u = s.session!.utilisateur;
    prenom.text = s.profil?.prenom ?? '${u['prenom'] ?? ''}';
    nom.text = s.profil?.nom ?? '${u['nom'] ?? ''}';
    tel.text = s.profil?.telephone ?? '${u['telephone'] ?? ''}'.replaceFirst(RegExp(r'^225'), '');
  }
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

  Widget _cadre(Widget child) => widget.cadre ? CCard(child: child) : child;

  @override
  Widget build(BuildContext context) {
    final st = context.watch<AppState>();
    if (st.connecte && st.promoInscrite) {
      final confirme = st.promoStatut == 'inscrit';
      return _cadre(
         Row(children: [
          Container(
            width: 44, height: 44,
            decoration: const BoxDecoration(color: K.okSoft, shape: BoxShape.circle),
            alignment: Alignment.center,
            child: const AppIcon('check', size: 24, color: K.ok),
          ),
          const SizedBox(width: S.md),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Vous êtes déjà inscrit à la promotion', style: T.h3),
            Text(confirme
                ? 'Votre place à ${fcfa(st.prixFormule)} est confirmée.'
                : "L'équipe Mondial Code vous appelle pour confirmer votre place à ${fcfa(st.prixFormule)}.", style: T.small),
          ])),
        ]),
      );
    }
    if (!st.connecte) {
      return _cadre(
         Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Inscription réservée aux élèves Mondial Code', style: T.h3),
          const Gap(S.xs),
          const Text("Créez votre compte en une minute, puis inscrivez-vous : l'équipe vous rappelle pour confirmer votre place.", style: T.small),
          const Gap(S.md),
          CButton('Créer mon compte', variant: BtnVariant.accent, onPressed: () => ouvrir(context, const CompteScreen(inscription: true, retour: true))),
          CButton("J'ai déjà un compte", variant: BtnVariant.ghost, onPressed: () => ouvrir(context, const CompteScreen(inscription: false, retour: true))),
        ]),
      );
    }
    _preremplir();
    return _cadre(
      AutofillGroup(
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
