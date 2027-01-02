// Ce que comprend la formule 35 000 F, et les seuls autres frais du permis (payés en dehors de l'auto-école).
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';

class DetailFormule extends StatelessWidget {
  const DetailFormule({super.key, this.cadre = true});
  /// Faux : sans carte autour, quand le détail s'ouvre dans une carte repliable.
  final bool cadre;

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final total = s.prixFormule + s.fraisVisite + s.fraisPermis;
    String f(int n) => fcfa(n).replaceAll('FCFA', 'F');
    Widget ligne(String montant, String quoi, String detail, {bool fort = false}) => Padding(
          padding: const EdgeInsets.only(bottom: S.md),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            SizedBox(
              width: 100,
              child: Text(montant, maxLines: 1, softWrap: false, style: TextStyle(fontFamily: 'Outfit', color: fort ? K.primary : K.text, fontSize: 18, fontWeight: FontWeight.w800)),
            ),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(quoi, style: T.body.copyWith(fontWeight: FontWeight.w700)),
              Text(detail, style: T.small),
            ])),
          ]),
        );
    final contenu = Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        if (cadre) ...[Text('Ce que comprend la formule ${f(s.prixFormule)}', style: T.h3), const Gap(S.md)],
        ligne(f(s.prixFormule), "À l'auto-école", 'Formation au code et à la conduite, ouverture et suivi de ton dossier.', fort: true),
        ligne(f(s.fraisVisite), 'Visite médicale', 'À régler au centre de la visite médicale.'),
        ligne(f(s.fraisPermis), 'Retrait du permis', 'Environ 1 mois après ta réussite à l’examen.'),
        const Divider(color: K.line, height: S.lg),
        Row(children: [
          const Expanded(child: Text('Budget total de ton permis', style: T.h3)),
          Text(f(total), style: const TextStyle(fontFamily: 'Outfit', color: K.primary, fontSize: 20, fontWeight: FontWeight.w800)),
        ]),
        const Gap(S.md),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: S.md, vertical: S.sm),
          decoration: BoxDecoration(color: K.accent, borderRadius: BorderRadius.circular(R.sm)),
          child: const Row(children: [
            AppIcon('check', size: 18, color: K.ink),
            SizedBox(width: S.sm),
            Expanded(child: Text("Tu ne paies plus un seul franc à l'auto-école.", style: TextStyle(color: K.ink, fontWeight: FontWeight.w800))),
          ]),
        ),
      ]);
    return cadre ? CCard(child: contenu) : contenu;
  }
}
