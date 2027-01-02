// Page « Nos offres » : la formule Code + conduite, son prix et le bouton de paiement,
// puis l'accès aux auto-écoles partenaires.
import '../offres/inscription_promo.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../config.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';
import 'offres.dart';
import 'paiement.dart';
import '../../models.dart';
import '../offres/detail_formule.dart';
import '../offres/acces_store.dart';

/// Vrai si [lien] est une adresse https utilisable pour payer.
bool lienPaiementOk(String lien) => RegExp(r'^https://\S+$').hasMatch(lien);

/// Carte ouverte dans les offres : une seule à la fois ; null quand tout est replié.
class OffreOuverte extends ValueNotifier<String?> {
  OffreOuverte() : super(null);
  void basculer(String id) => value = value == id ? null : id;
}

class NosOffres extends StatefulWidget {
  const NosOffres({super.key});
  @override
  State<NosOffres> createState() => _NosOffresState();
}

class _NosOffresState extends State<NosOffres> {
  final _ouverte = OffreOuverte();
  @override
  void dispose() {
    _ouverte.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => CScreen(title: 'Nos offres', back: true, children: contenuOffres(context, ouverte: _ouverte));
}

/// Repère de la carte d'inscription à la promotion : le bouton de la grande photo y fait défiler.
const idInscription = 'inscription';
const idFormule35000 = 'code-conduite';

/// Contenu des offres, partagé par l'onglet Offres et la page « Nos offres ».
/// Chaque offre est repliée (nom et prix) ; un toucher montre les détails puis le mode de paiement.
List<Widget> contenuOffres(BuildContext context, {required OffreOuverte ouverte, Key? cleInscription}) {
    final s = context.watch<AppState>();
    final principale = s.formules.where((f) => f.id == idFormule35000).firstOrNull ?? Formule(idFormule35000, App.formule, s.prixFormule);
    final autres = s.formules.where((f) => f.id != principale.id).toList();
    return [
      const CarteAccesStore(),
      ValueListenableBuilder<String?>(
        valueListenable: ouverte,
        builder: (context, id, _) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          CarteRepliable(
            titre: principale.nom,
            prix: fcfa(principale.prix),
            sousTitre: 'Touchez pour voir ce que comprend la formule',
            ouvert: id == principale.id,
            onTap: () => ouverte.basculer(principale.id),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              const DetailFormule(cadre: false),
              const Gap(S.lg),
              const Text('Mode de paiement', style: T.h3),
              const Gap(S.sm),
              ModePaiement(f: principale),
            ]),
          ),
          KeyedSubtree(
            key: cleInscription,
            child: CarteRepliable(
              titre: s.promoInscrite ? 'Inscrit à la promotion ✓' : "Je m'inscris à la promotion",
              prix: '',
              sousTitre: s.promoInscrite ? "L'équipe vous rappelle pour confirmer votre place" : "Laissez vos coordonnées, l'équipe vous rappelle",
              ouvert: id == idInscription,
              onTap: () => ouverte.basculer(idInscription),
              child: const InscriptionPromo(cadre: false),
            ),
          ),
          if (autres.isNotEmpty) ...[
            const Section('Formule permis par catégorie'),
            for (final f in autres)
              CarteRepliable(
                titre: f.nom,
                prix: fcfa(f.prix),
                sousTitre: f.enPlusieursFois ? 'Possible en ${f.versements.length} fois' : null,
                ouvert: id == f.id,
                onTap: () => ouverte.basculer(f.id),
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  for (final d in f.details) _Coche(d),
                  const Gap(S.md),
                  const Text('Mode de paiement', style: T.h3),
                  const Gap(S.sm),
                  ModePaiement(f: f),
                ]),
              ),
          ],
        ]),
      ),
      const Section('Auto-écoles partenaires'),
      RowTile(
        vignette: 'autoecoles',
        image: s.image('autoecoles'),
        title: 'Offres des auto-écoles',
        subtitle: 'Les promotions permis de conduire près de chez vous.',
        onTap: () => ouvrir(context, const Offres()),
      ),
    ];
}

/// Offre repliée : nom et prix seulement ; dépliée : le contenu en dessous.
class CarteRepliable extends StatelessWidget {
  const CarteRepliable({super.key, required this.titre, required this.prix, required this.ouvert, required this.onTap, required this.child, this.sousTitre});
  final String titre, prix;
  final String? sousTitre;
  final bool ouvert;
  final VoidCallback onTap;
  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.only(bottom: S.md),
        decoration: BoxDecoration(color: ouvert ? K.bg : K.card, borderRadius: BorderRadius.circular(R.md), border: Border.all(color: ouvert ? K.primary : K.line, width: ouvert ? 1.5 : 1)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Semantics(
            button: true,
            expanded: ouvert,
            label: '$titre${prix.isEmpty ? '' : ', $prix'}',
            excludeSemantics: true,
            child: InkWell(
              borderRadius: BorderRadius.circular(R.md),
              onTap: onTap,
              child: Padding(
                padding: const EdgeInsets.all(S.lg),
                child: Row(children: [
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(titre, style: T.h3.copyWith(fontSize: 17)),
                    if (sousTitre != null && !ouvert) Padding(padding: const EdgeInsets.only(top: 2), child: Text(sousTitre!, style: T.small)),
                  ])),
                  if (prix.isNotEmpty) Padding(padding: const EdgeInsets.only(left: S.sm), child: Text(prix, style: const TextStyle(fontFamily: 'Outfit', color: K.primary, fontSize: 20, fontWeight: FontWeight.w800))),
                  const SizedBox(width: S.sm),
                  AnimatedRotation(turns: ouvert ? -0.25 : 0.25, duration: const Duration(milliseconds: 200), child: const AppIcon('chevronRight', size: 20, color: K.primary)),
                ]),
              ),
            ),
          ),
          AnimatedSize(
            duration: const Duration(milliseconds: 250),
            curve: Curves.easeOutCubic,
            alignment: Alignment.topCenter,
            child: ouvert ? Padding(padding: const EdgeInsets.fromLTRB(S.lg, 0, S.lg, S.lg), child: child) : const SizedBox(width: double.infinity),
          ),
        ]),
      );
}

class _Coche extends StatelessWidget {
  const _Coche(this.texte);
  final String texte;
  static const clair = false;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: S.sm),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Container(
            margin: const EdgeInsets.only(top: 1),
            width: 22, height: 22,
            decoration: BoxDecoration(color: clair ? K.accent : K.okSoft, shape: BoxShape.circle),
            alignment: Alignment.center,
            child: AppIcon('check', size: 14, color: clair ? K.ink : K.ok),
          ),
          const SizedBox(width: S.sm),
          Expanded(child: Text(texte, style: TextStyle(color: clair ? Colors.white : K.text, fontSize: 14, height: 1.4))),
        ]),
      );
}

/// Les formules permis par catégorie (A à E, A et B, A), sur une page à part : même présentation repliée.
class FormulesCategories extends StatelessWidget {
  const FormulesCategories({super.key});
  @override
  Widget build(BuildContext context) => const NosOffres();
}
