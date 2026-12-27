// Offres des auto-écoles partenaires.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../config.dart';
import '../../models.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';
import 'auto_ecole.dart';

class Offres extends StatefulWidget {
  const Offres({super.key});
  @override
  State<Offres> createState() => _OffresState();
}

class _OffresState extends State<Offres> {
  String? commune;
  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final communes = {for (final a in s.autoEcoles) a.commune}.toList();
    final list = s.autoEcoles.where((a) => commune == null || a.commune == commune).toList();
    return CScreen(title: 'Offres des auto-écoles', back: true, children: [
      SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(children: [
          Padding(padding: const EdgeInsets.only(right: S.sm), child: CChip('Toutes', active: commune == null, onTap: () => setState(() => commune = null))),
          for (final c in communes) Padding(padding: const EdgeInsets.only(right: S.sm), child: CChip(c, active: commune == c, onTap: () => setState(() => commune = c))),
        ]),
      ),
      const Gap(S.lg),
      if (list.isEmpty) const Empty(illus: 'ilCar', title: 'Aucune offre pour le moment', text: 'Les auto-écoles partenaires et leurs promotions apparaîtront ici.'),
      for (final a in list) _EcoleCard(a: a, onTap: () => ouvrir(context, AutoEcoleScreen(id: a.id))),
      if (!s.enLigne || kDemo) const Padding(padding: EdgeInsets.only(top: S.md), child: Text('Auto-écoles et prix donnés en exemple.', textAlign: TextAlign.center, style: T.small)),
    ]);
  }
}

class _EcoleCard extends StatelessWidget {
  const _EcoleCard({required this.a, required this.onTap});
  final AutoEcole a;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final permis = a.offres.where((o) => o.heures >= 8).toList();
    final base = permis.isNotEmpty ? permis : a.offres;
    final best = base.isEmpty ? null : (base.toList()..sort((x, y) => x.prix.compareTo(y.prix))).first;
    final promo = a.offres.any((o) => o.prixAvant != null);
    return CCard(
      onTap: onTap,
      label: a.nom,
      margin: const EdgeInsets.only(bottom: S.md),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Container(width: 48, height: 48, decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(14)), alignment: Alignment.center, child: const AppIcon('ilCar', size: 32)),
          const SizedBox(width: S.md),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(a.nom, style: T.h3),
              const SizedBox(height: 2),
              Wrap(crossAxisAlignment: WrapCrossAlignment.center, spacing: 4, children: [
                const AppIcon('pin', size: 14, color: K.muted),
                Text(a.commune, style: T.small),
                const Text(' · ', style: T.small),
                const AppIcon('star', size: 14, color: K.sun),
                Text('${a.note.toString().replaceAll('.', ',')} (${a.avis} avis)', style: T.small),
              ]),
            ]),
          ),
          if (promo) const CBadge('Promo'),
        ]),
        if (best != null) ...[
          const Gap(S.sm),
          Text.rich(TextSpan(text: permis.isNotEmpty ? 'Permis à partir de ' : 'À partir de ', style: T.body, children: [
            TextSpan(text: fcfa(best.prix), style: const TextStyle(color: K.primary, fontWeight: FontWeight.w900)),
          ])),
        ],
        const Gap(S.sm),
        Wrap(spacing: 6, children: [for (final c in a.categories) CBadge('Permis $c', tone: BadgeTone.muted)]),
      ]),
    );
  }
}
