// Page « Nos offres » : la formule Code + conduite, son prix et le bouton de paiement,
// puis l'accès aux auto-écoles partenaires.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../config.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';
import 'commun.dart';
import 'offres.dart';

/// Vrai si [lien] est une adresse https utilisable pour payer.
bool lienPaiementOk(String lien) => RegExp(r'^https://\S+$').hasMatch(lien);

class NosOffres extends StatelessWidget {
  const NosOffres({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final lien = s.lienPaiement;
    final ok = lienPaiementOk(lien);
    final img = s.image('offres');
    return CScreen(title: 'Nos offres', back: true, children: [
      if (img != null) ...[
        ImageRubrique(img, height: 170, radius: R.lg),
        const Gap(S.lg),
      ],
      Container(
        padding: const EdgeInsets.all(S.xl),
        decoration: BoxDecoration(color: K.primary, borderRadius: BorderRadius.circular(R.lg)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const CBadge('FORMULE'),
          const Gap(S.md),
          const Text(App.formule, style: TextStyle(fontFamily: 'Outfit', color: Colors.white, fontSize: 28, fontWeight: FontWeight.w800, height: 1.1)),
          const Gap(S.sm),
          Text(fcfa(s.prixFormule), style: const TextStyle(fontFamily: 'Outfit', color: K.accent, fontSize: 40, fontWeight: FontWeight.w800, height: 1.05)),
          const Gap(S.lg),
          for (final l in const [
            'Préparation complète au code dans l\'appli : examen blanc, séries, cours et panneaux',
            'Leçons de conduite avec une auto-école partenaire',
            'Suivi de vos heures et de vos compétences',
          ])
            Padding(
              padding: const EdgeInsets.only(bottom: S.sm),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Container(
                  margin: const EdgeInsets.only(top: 1),
                  width: 22, height: 22,
                  decoration: const BoxDecoration(color: K.accent, shape: BoxShape.circle),
                  alignment: Alignment.center,
                  child: const AppIcon('check', size: 14, color: K.ink),
                ),
                const SizedBox(width: S.sm),
                Expanded(child: Text(l, style: const TextStyle(color: Colors.white, fontSize: 14, height: 1.4))),
              ]),
            ),
          const Gap(S.md),
          CButton(
            'Payer ${fcfa(s.prixFormule)}',
            icon: 'lock',
            variant: BtnVariant.accent,
            disabled: !ok,
            onPressed: () => launchUrl(Uri.parse(lien), mode: LaunchMode.externalApplication).catchError((_) => false),
          ),
          const Gap(S.sm),
          Text(
            ok ? 'Vous payez sur la page sécurisée de notre service de paiement.' : 'Le paiement en ligne sera bientôt disponible.',
            textAlign: TextAlign.center,
            style: const TextStyle(color: Color(0xFFDCE4FF), fontSize: 12.5),
          ),
        ]),
      ),
      if (!ok) ...[
        const Section('Pour vous inscrire dès maintenant'),
        Contact(tel: s.telephoneAide, message: "Bonjour, je souhaite la formule ${App.formule} à ${fcfa(s.prixFormule)}."),
      ],
      const Section('Auto-écoles partenaires'),
      RowTile(
        illus: 'ilCar',
        image: s.image('autoecoles'),
        title: 'Offres des auto-écoles',
        subtitle: 'Les promotions permis de conduire près de chez vous.',
        onTap: () => ouvrir(context, const Offres()),
      ),
    ]);
  }
}
