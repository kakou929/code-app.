// Encart « Offre promotionnelle » : photo sur 95 % de la largeur, textes posés sur la photo.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../config.dart';
import '../../models.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/ui.dart';
import '../conduite/auto_ecole.dart';
import '../conduite/paiement.dart';

class _Slide {
  final String titre, accroche, texte;
  final int? remise;
  final VoidCallback go;

  /// Sticker jaune « Promotion exceptionnelle » (première diapositive).
  final bool sticker;
  const _Slide(this.titre, this.accroche, this.texte, this.go, [this.remise, this.sticker = true]);
}

class PromoCarousel extends StatefulWidget {
  const PromoCarousel({super.key, this.onVoirOffres});

  /// Bouton « Voir les offres » de la première diapositive (sinon : onglet Offres).
  final VoidCallback? onVoirOffres;
  @override
  State<PromoCarousel> createState() => _PromoCarouselState();
}

class _PromoCarouselState extends State<PromoCarousel> {
  final _ctrl = PageController();
  int _page = 0;

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final st = context.watch<AppState>();
    final ecoles = st.autoEcoles;
    final photo = st.image('promo');
    final slides = [
      _Slide('Passez à la vitesse supérieure !', 'Découvrez nos offres permis de conduire.',
          'Profitez des promotions proposées par nos auto-écoles partenaires près de chez vous.', widget.onVoirOffres ?? () => shell.allerA(Onglet.offres)),
      for (final a in ecoles)
        for (final o in a.offres.where((o) => o.prixAvant != null))
          _Slide(o.titre, '${fcfa(o.prix)} au lieu de ${fcfa(o.prixAvant!)}', '${a.nom}, ${a.commune}. ${o.heures} heures de conduite.',
              () => shell.allerA(Onglet.offres, AutoEcoleScreen(id: a.id)), o.remise, false),
    ];
    return LayoutBuilder(builder: (context, box) {
      final w = box.maxWidth;
      final largeur = w * 0.95;
      final h = largeur * 1.02;
      return Column(children: [
        Semantics(
          label: 'Offres promotionnelles',
          child: SizedBox(
            height: h + w * 0.05,
            child: PageView.builder(
              controller: _ctrl,
              itemCount: slides.length,
              onPageChanged: (p) => setState(() => _page = p),
              itemBuilder: (_, i) => Container(
                decoration: BoxDecoration(color: K.card2, borderRadius: BorderRadius.circular(R.lg), border: Border.all(color: K.line)),
                alignment: Alignment.center,
                child: _PromoImage(largeur: largeur, hauteur: h, s: slides[i], photo: photo),
              ),
            ),
          ),
        ),
        const SizedBox(height: S.md),
        Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          for (var i = 0; i < slides.length; i++)
            AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              margin: const EdgeInsets.symmetric(horizontal: 3),
              width: i == _page ? 20 : 8,
              height: 6,
              decoration: BoxDecoration(color: i == _page ? K.accent : K.line, borderRadius: BorderRadius.circular(3)),
            ),
        ]),
      ]);
    });
  }
}

const _ombre = [Shadow(color: Color(0x99000000), offset: Offset(0, 1), blurRadius: 4)];

class _PromoImage extends StatelessWidget {
  const _PromoImage({required this.largeur, required this.hauteur, required this.s, this.photo});
  final double largeur, hauteur;
  final _Slide s;

  /// Photo choisie dans l'espace admin ; sinon la photo fournie avec l'appli.
  final String? photo;

  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(R.md),
        child: SizedBox(
          width: largeur,
          height: hauteur,
          child: Stack(fit: StackFit.expand, children: [
            if (photo != null)
              Image.network(photo!, fit: BoxFit.cover, errorBuilder: (_, _, _) => Image.asset('assets/images/promo.jpg', fit: BoxFit.cover))
            else
              Image.asset('assets/images/promo.jpg', fit: BoxFit.cover, semanticLabel: "Jeune homme souriant qui consulte l'appli Mondial Code sur son téléphone"),
            // Haut de l'image légèrement assombri pour que le nom « Mondial Code » reste lisible.
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: [0, 0.22],
                    colors: [Color(0x66070C24), Color(0x00070C24)]),
              ),
            ),
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: [0.35, 0.62, 1],
                    colors: [Color(0x00070C24), Color(0xB3070C24), Color(0xF5070C24)]),
              ),
            ),
            const Positioned(
              left: 14,
              top: 10,
              child: Text(App.nom, style: TextStyle(fontFamily: 'Outfit', color: Colors.white, fontSize: 28, fontWeight: FontWeight.w800, letterSpacing: -0.5, shadows: _ombre)),
            ),
            Positioned(
              right: 12,
              top: 14,
              child: Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                const CBadge('OFFRE PROMOTIONNELLE'),
                if (s.remise != null) ...[
                  const SizedBox(height: 6),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(color: K.ko, borderRadius: BorderRadius.circular(R.pill)),
                    child: Text('-${s.remise} %', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 15)),
                  ),
                ],
              ]),
            ),
            if (s.sticker)
              Positioned(
                right: 10,
                top: 42,
                child: StickerPromo(prix: context.watch<AppState>().prixFormule, onTap: () => ouvrirPleinEcran(context, const ChoixFormule(id: 'code-conduite'))),
              ),
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: Padding(
                padding: const EdgeInsets.all(S.lg),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(s.titre, style: T.h2.copyWith(fontSize: 22, height: 1.18, color: Colors.white, shadows: _ombre)),
                  const SizedBox(height: 4),
                  Text(s.accroche, style: const TextStyle(color: K.accent, fontWeight: FontWeight.w800, fontSize: 15, shadows: _ombre)),
                  const SizedBox(height: 4),
                  Text(s.texte, maxLines: 2, overflow: TextOverflow.ellipsis, style: T.small.copyWith(color: const Color(0xFFE4E8FA), shadows: _ombre)),
                  const SizedBox(height: S.md),
                  CButton('Voir les offres', variant: BtnVariant.light, icon: 'chevronRight', expand: false, height: 42, onPressed: s.go),
                ]),
              ),
            ),
          ]),
        ),
      );
}

/// Pour les tests : nombre de diapositives attendu.
int nombreDeDiapositives(List<AutoEcole> ecoles) => 1 + ecoles.fold<int>(0, (n, a) => n + a.offres.where((o) => o.prixAvant != null).length);

/// Sticker jaune posé sur la photo : promotion exceptionnelle, il mène au paiement en une fois.
class StickerPromo extends StatelessWidget {
  const StickerPromo({super.key, required this.prix, required this.onTap});
  final int prix;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        label: 'Promotion exceptionnelle : ${fcfa(prix)}, le code et la conduite. Payer en une fois',
        excludeSemantics: true,
        child: Transform.rotate(
          angle: -0.14,
          child: Material(
            color: K.sun,
            shape: const CircleBorder(side: BorderSide(color: Colors.white, width: 3)),
            elevation: 6,
            shadowColor: const Color(0x66000000),
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap: onTap,
              child: SizedBox(
                width: 104,
                height: 104,
                child: Padding(
                  padding: const EdgeInsets.all(9),
                  child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                    const Text('PROMOTION\nEXCEPTIONNELLE', textAlign: TextAlign.center, style: TextStyle(color: K.ink, fontSize: 8, fontWeight: FontWeight.w900, height: 1.1, letterSpacing: 0.3)),
                    const SizedBox(height: 2),
                    FittedBox(child: Text(fcfa(prix).replaceAll('FCFA', 'F'), style: const TextStyle(fontFamily: 'Outfit', color: K.ink, fontSize: 21, fontWeight: FontWeight.w800, height: 1.05))),
                    const Text('le code et la conduite', textAlign: TextAlign.center, style: TextStyle(color: K.ink, fontSize: 8.5, fontWeight: FontWeight.w700, height: 1.1)),
                    const SizedBox(height: 3),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 1),
                      decoration: BoxDecoration(color: K.ink, borderRadius: BorderRadius.circular(R.pill)),
                      child: const Text('Payer', style: TextStyle(color: Colors.white, fontSize: 10.5, fontWeight: FontWeight.w800)),
                    ),
                  ]),
                ),
              ),
            ),
          ),
        ),
      );
}
