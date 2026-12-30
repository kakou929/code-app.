// Accès complet au code (cours, panneaux, quiz) acheté dans Google Play ou l'App Store.
// Visible seulement dans l'appli installée depuis un store, quand le serveur a ses clés.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';

class CarteAccesStore extends StatelessWidget {
  const CarteAccesStore({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    if (!s.storeOuvert) return const SizedBox.shrink();
    final debloque = s.accesIllimite;
    return Padding(
      padding: const EdgeInsets.only(bottom: S.lg),
      child: CCard(
        color: debloque ? K.card : K.primarySoft,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            AppIcon(debloque ? 'check' : 'lock', size: 26, color: K.primary),
            const Gap(S.sm),
            Expanded(child: Text(debloque ? 'Accès complet au code débloqué' : 'Accès complet au code', style: T.h3)),
            if (!debloque && s.prixStore != null) Text(s.prixStore!, style: T.h3.copyWith(color: K.primary)),
          ]),
          const Gap(S.sm),
          Text(
            debloque
                ? 'Tous les cours, panneaux et quiz sont ouverts sur votre compte.'
                : "Tous les cours, panneaux et quiz, sans limite. Paiement unique dans ${s.nomStore}, valable sur votre compte Mondial Code. La conduite se paie à part, avec votre formule.",
            style: T.small.copyWith(color: K.muted),
          ),
          if (s.achatMessage.isNotEmpty) ...[
            const Gap(S.sm),
            Text(s.achatMessage, style: T.small.copyWith(color: K.text, fontWeight: FontWeight.w600)),
          ],
          if (!debloque) ...[
            const Gap(S.md),
            if (!s.connecte)
              Text('Créez votre compte Mondial Code (onglet Profil) pour débloquer tout le code.', style: T.small.copyWith(color: K.text))
            else ...[
              CButton(
                s.achatEnCours ? 'Achat en cours…' : 'Débloquer tout le code',
                disabled: s.achatEnCours,
                onPressed: s.achatEnCours ? null : () => s.debloquerParStore(),
              ),
              const Gap(S.xs),
              CButton('Restaurer mes achats', variant: BtnVariant.ghost, onPressed: s.achatEnCours ? null : () => s.restaurerAchats()),
            ],
          ],
        ]),
      ),
    );
  }
}
