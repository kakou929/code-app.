// Onglet Offres (premier onglet) : l'encart photo de la promotion, avec le sticker
// « Promotion exceptionnelle » qui mène au paiement, puis toutes les formules.
import 'package:material_ui/material_ui.dart';
import '../../theme.dart';
import '../../widgets/ui.dart';
import '../conduite/nos_offres.dart';
import '../cours/promo.dart';

class OffresHome extends StatefulWidget {
  const OffresHome({super.key});
  @override
  State<OffresHome> createState() => _OffresHomeState();
}

class _OffresHomeState extends State<OffresHome> {
  final _formules = GlobalKey();

  void _voirFormules() {
    final c = _formules.currentContext;
    if (c != null) Scrollable.ensureVisible(c, duration: const Duration(milliseconds: 400), alignment: 0.05);
  }

  @override
  Widget build(BuildContext context) => CScreen(
        title: 'Offres',
        subtitle: 'Promotions et formules pour votre permis',
        children: [
          PromoCarousel(onVoirOffres: _voirFormules),
          const Gap(S.lg),
          ...contenuOffres(context, cleFormules: _formules),
        ],
      );
}
