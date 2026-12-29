// Éléments partagés de l'onglet Conduite : contact, choix du jour, envoi d'une demande.
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../config.dart';
import '../../logic/quiz.dart';
import '../../nav.dart';
import '../../theme.dart';
import '../../widgets/ui.dart';
import '../profil/compte.dart';

/// Boutons Appeler et WhatsApp. Grisés tant que le numéro n'est pas renseigné.
class Contact extends StatelessWidget {
  const Contact({super.key, required this.tel, this.message});
  final String tel;
  final String? message;

  @override
  Widget build(BuildContext context) {
    final ok = RegExp(r'^\d{8,15}$').hasMatch(tel);
    void ouvrirLien(String u) => launchUrl(Uri.parse(u), mode: LaunchMode.externalApplication).catchError((_) => false);
    return Column(children: [
      CButton('Appeler', icon: 'phone', disabled: !ok, onPressed: () => ouvrirLien('tel:+$tel')),
      const SizedBox(height: S.sm),
      CButton('Écrire sur WhatsApp', icon: 'whatsapp', variant: BtnVariant.ghost, disabled: !ok,
          onPressed: () => ouvrirLien('https://wa.me/$tel${message == null ? '' : '?text=${Uri.encodeComponent(message!)}'}')),
      const Gap(S.sm),
      Text(ok ? numeroAffiche(tel) : 'Numéro à renseigner avant la publication', textAlign: TextAlign.center, style: T.small.copyWith(fontWeight: FontWeight.w700)),
    ]);
  }
}

/// « 2250788005332 » → « 07 88 00 53 32 ».
String numeroAffiche(String n) {
  final d = n.replaceAll(RegExp(r'\D'), '');
  final dix = d.length == 13 && d.startsWith('225') ? d.substring(3) : d;
  return dix.length == 10 ? [for (var i = 0; i < 10; i += 2) dix.substring(i, i + 2)].join(' ') : '+$d';
}

String isoJour(DateTime d) => dayKey(d);

/// Les 14 prochains jours, sans les dimanches.
List<DateTime> prochainsJours() {
  final n = DateTime.now();
  return [
    for (var i = 1; i <= 14; i++) DateTime(n.year, n.month, n.day + i),
  ].where((d) => d.weekday != DateTime.sunday).toList();
}

class JourPicker extends StatelessWidget {
  const JourPicker({super.key, required this.jours, required this.valeur, required this.onChanged});
  final List<DateTime> jours;
  final String valeur;
  final ValueChanged<String> onChanged;
  @override
  Widget build(BuildContext context) => SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(children: [
          for (final d in jours)
            Builder(builder: (_) {
              final k = isoJour(d);
              final on = k == valeur;
              return Padding(
                padding: const EdgeInsets.only(right: S.sm),
                child: Semantics(
                  button: true,
                  selected: on,
                  label: dateFr(k),
                  excludeSemantics: true,
                  child: Material(
                    color: on ? K.primary : K.card,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(R.md), side: BorderSide(color: on ? K.primary : K.line)),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(R.md),
                      onTap: () => onChanged(k),
                      child: SizedBox(
                        width: 62,
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: S.md),
                          child: Column(children: [
                            Text(joursCourts[d.weekday - 1], style: TextStyle(color: on ? K.primaryInk : K.muted, fontSize: 12, fontWeight: FontWeight.w700)),
                            Text('${d.day}', style: TextStyle(color: on ? K.primaryInk : K.text, fontSize: 20, fontWeight: FontWeight.w900)),
                          ]),
                        ),
                      ),
                    ),
                  ),
                ),
              );
            }),
        ]),
      );
}

/// Carte « créez votre compte » quand l'appli travaille avec un serveur et que l'élève n'est pas connecté.
/// Une fois le compte créé, l'élève revient sur sa demande pour l'envoyer.
class CompteRequis extends StatelessWidget {
  const CompteRequis({super.key, required this.texte});
  final String texte;
  @override
  Widget build(BuildContext context) => CCard(
        child: Column(children: [
          Text(texte, style: T.body),
          const Gap(S.md),
          CButton('Créer mon compte', variant: BtnVariant.accent, onPressed: () => ouvrirPleinEcran(context, const CompteScreen(inscription: true, retour: true))),
          const Gap(S.sm),
          CButton("J'ai déjà un compte", variant: BtnVariant.ghost, onPressed: () => ouvrirPleinEcran(context, const CompteScreen(inscription: false, retour: true))),
        ]),
      );
}

/// Écran affiché après l'envoi d'une demande.
class DemandeEnvoyee extends StatelessWidget {
  const DemandeEnvoyee({super.key, required this.titre, required this.texte, required this.illus, required this.tel, required this.message, required this.voirDemandes});
  final String titre, texte, illus, tel, message;
  final Widget voirDemandes;
  @override
  Widget build(BuildContext context) => CScreen(title: titre, back: true, noTabBar: true, children: [
        Empty(illus: illus, title: titre, text: texte, child: Padding(padding: const EdgeInsets.only(top: S.lg), child: Contact(tel: tel, message: message))),
        const Gap(S.xl),
        CButton('Voir mes demandes', onPressed: () => shell.allerA(Onglet.conduite, voirDemandes)),
        const Gap(S.sm),
        CButton('Retour', variant: BtnVariant.ghost, onPressed: () => Navigator.of(context).pop()),
      ]);
}

const kRienPaye = "L'auto-école confirme le rendez-vous et le paiement directement avec vous. Rien n'est payé dans l'appli.";
const kAppNom = App.nom;
