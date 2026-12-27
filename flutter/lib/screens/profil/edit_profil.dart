// Création ou modification du profil élève.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../models.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/ui.dart';

class EditProfil extends StatefulWidget {
  const EditProfil({super.key});
  @override
  State<EditProfil> createState() => _EditProfilState();
}

class _EditProfilState extends State<EditProfil> {
  late final AppState s = context.read<AppState>();
  late final prenom = TextEditingController(text: s.profil?.prenom);
  late final nom = TextEditingController(text: s.profil?.nom);
  late final tel = TextEditingController(text: s.profil?.telephone);
  late final date = TextEditingController(text: s.profil?.dateExamen);
  late String categorie = s.profil?.categorie ?? 'B';
  late String? ecole = s.profil?.autoEcoleId;
  bool envoi = false;
  String erreur = '';

  @override
  void dispose() {
    for (final c in [prenom, nom, tel, date]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _enregistrer() async {
    final t = tel.text.replaceAll(RegExp(r'\D'), '');
    final d = date.text.trim();
    if (prenom.text.trim().isEmpty || nom.text.trim().isEmpty) return setState(() => erreur = 'Indiquez votre prénom et votre nom.');
    if (t.isNotEmpty && t.length != 10) return setState(() => erreur = 'Le numéro doit avoir 10 chiffres, par exemple 07 00 00 00 00.');
    if (d.isNotEmpty && (!RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(d) || DateTime.tryParse(d) == null)) {
      return setState(() => erreur = "Date d'examen au format AAAA-MM-JJ, par exemple 2027-03-15.");
    }
    setState(() {
      envoi = true;
      erreur = '';
    });
    try {
      await s.saveProfil(Profil(prenom: prenom.text.trim(), nom: nom.text.trim(), telephone: t, categorie: categorie, autoEcoleId: ecole, dateExamen: d.isEmpty ? null : d));
      if (mounted) Navigator.of(context).pop();
    } catch (e) {
      setState(() => erreur = '$e');
    } finally {
      if (mounted) setState(() => envoi = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final st = context.watch<AppState>();
    return CScreen(title: st.profil != null ? 'Modifier mon profil' : 'Créer mon profil', back: true, noTabBar: true, children: [
      CField(label: 'Prénom', controller: prenom, autofill: const [AutofillHints.givenName]),
      CField(label: 'Nom', controller: nom, autofill: const [AutofillHints.familyName]),
      st.connecte
          ? CField(label: 'Téléphone', controller: tel, enabled: false, hint: "Votre numéro sert d'identifiant de connexion.")
          : CField(label: 'Téléphone', controller: tel, keyboard: TextInputType.phone, placeholder: '07 00 00 00 00', hint: "Ajouté à vos demandes, pour que l'auto-école vous rappelle."),
      const Text('Permis préparé', style: TextStyle(color: K.muted, fontSize: 13, fontWeight: FontWeight.w700)),
      const Gap(6),
      Wrap(spacing: S.sm, children: [for (final c in ['B', 'A', 'C']) CChip('Permis $c', active: categorie == c, onTap: () => setState(() => categorie = c))]),
      const Gap(S.lg),
      const Text('Mon auto-école', style: TextStyle(color: K.muted, fontSize: 13, fontWeight: FontWeight.w700)),
      const Gap(6),
      Wrap(spacing: S.sm, runSpacing: S.sm, children: [
        CChip('Pas encore', active: ecole == null, onTap: () => setState(() => ecole = null)),
        for (final a in st.autoEcoles) CChip(a.nom, active: ecole == a.id, onTap: () => setState(() => ecole = a.id)),
      ]),
      const Gap(S.lg),
      CField(label: "Date de l'examen du code (facultatif)", controller: date, placeholder: 'AAAA-MM-JJ'),
      if (erreur.isNotEmpty) ErrorLine(erreur),
      CButton(envoi ? 'Enregistrement…' : 'Enregistrer', variant: BtnVariant.accent, disabled: envoi, onPressed: _enregistrer),
      Padding(
        padding: const EdgeInsets.only(top: S.md),
        child: Text(st.connecte ? 'Votre auto-école voit votre nom, votre numéro et votre progression.' : 'Ces informations restent sur votre téléphone.', textAlign: TextAlign.center, style: T.small),
      ),
    ]);
  }
}
