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
import '../../widgets/dessin_permis.dart';
import '../../widgets/sign_view.dart';
import '../cours/panneaux.dart';
import '../cours/quiz.dart';
import '../cours/series.dart';
import '../cours/theorie.dart';
import '../offres/detail_formule.dart';
import '../offres/acces_store.dart';

/// Vrai si [lien] est une adresse https utilisable pour payer.
bool lienPaiementOk(String lien) => RegExp(r'^https://\S+$').hasMatch(lien);

/// Ce qui est ouvert dans les offres : la grande carte choisie (permis ou code) et une offre dépliée à la fois.
class OffreOuverte extends ChangeNotifier {
  String? _rubrique, _offre;
  String? get rubrique => _rubrique;
  String? get value => _offre;
  set value(String? id) { _offre = id; notifyListeners(); }
  void basculer(String id) => value = _offre == id ? null : id;
  void choisirRubrique(String r) { _rubrique = _rubrique == r ? null : r; _offre = null; notifyListeners(); }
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
    final moinsCher = [principale, ...autres].map((f) => f.prix).reduce((x, y) => x < y ? x : y);
    Widget formule(Formule f, String? id) => CarteRepliable(
          titre: f.nom,
          prix: fcfa(f.prix),
          sousTitre: f.id == principale.id ? 'Touchez pour voir ce que comprend la formule' : f.enPlusieursFois ? 'Possible en ${f.versements.length} fois' : null,
          ouvert: id == f.id,
          onTap: () => ouverte.basculer(f.id),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            if (f.id == principale.id) const DetailFormule(cadre: false) else for (final d in f.details) _Coche(d),
            const Gap(S.lg),
            const Text('Mode de paiement', style: T.h3),
            const Gap(S.sm),
            ModePaiement(f: f),
          ]),
        );
    return [
      const CarteAccesStore(),
      ListenableBuilder(
        listenable: ouverte,
        builder: (context, _) {
          final id = ouverte.value;
          final rubrique = ouverte.rubrique;
          return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            IntrinsicHeight(
              child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Expanded(
                  child: GrandeCarteOffre(
                    titre: 'Permis',
                    sousTitre: 'de conduire',
                    dessin: const DessinPermis(largeur: 124),
                    texte: 'Moins cher : formation code et conduite, toutes catégories',
                    bandeau: 'dès ${fcfa(moinsCher).replaceAll('FCFA', 'F')}',
                    petitBandeau: 'Moins cher · en 3 fois possible',
                    choisie: rubrique == 'permis',
                    onTap: () => ouverte.choisirRubrique('permis'),
                  ),
                ),
                const SizedBox(width: S.md),
                Expanded(
                  child: GrandeCarteOffre(
                    titre: 'Code',
                    sousTitre: 'de la route',
                    dessin: const _PanneauxCode(),
                    texte: 'Cours, panneaux, quiz et examens blancs de Côte d\'Ivoire',
                    bandeau: 'Gratuit',
                    choisie: rubrique == 'code',
                    onTap: () => ouverte.choisirRubrique('code'),
                  ),
                ),
              ]),
            ),
            AnimatedSize(
              duration: const Duration(milliseconds: 250),
              curve: Curves.easeOutCubic,
              alignment: Alignment.topCenter,
              child: switch (rubrique) {
                'permis' => Padding(
                    padding: const EdgeInsets.only(top: S.lg),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                      const Text('Formules permis par catégorie', style: T.h2),
                      const Gap(S.md),
                      formule(principale, id),
                      for (final f in autres) formule(f, id),
                    ]),
                  ),
                'code' => Padding(
                    padding: const EdgeInsets.only(top: S.lg),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                      const Text('Tout le code de la route, gratuit', style: T.h2),
                      const Gap(S.md),
                      RowTile(vignette: 'theorie', image: s.image('theorie'), title: 'Cours de théorie', subtitle: '${s.content.lessons.length} leçons courtes, avec exemples', onTap: () => ouvrir(context, const Theorie())),
                      RowTile(vignette: 'panneaux', image: s.image('panneaux'), title: 'Panneaux de signalisation', subtitle: 'Les panneaux par catégorie, et un quiz', onTap: () => ouvrir(context, const Panneaux())),
                      RowTile(vignette: 'series', image: s.image('series'), title: 'Séries de quiz', subtitle: 'Entraînez-vous par thème', onTap: () => ouvrir(context, const Series())),
                      RowTile(icon: 'timer', title: 'Examen blanc', subtitle: 'Comme le jour de l\'examen', onTap: () => ouvrirPleinEcran(context, const QuizScreen(mode: QuizMode.exam))),
                      RowTile(icon: 'refresh', title: 'Mes erreurs', subtitle: 'Revoir les questions ratées', onTap: () => ouvrir(context, const Erreurs())),
                    ]),
                  ),
                _ => const SizedBox(width: double.infinity),
              },
            ),
            const Gap(S.lg),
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
          ]);
        },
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

/// Grande carte de choix (permis ou code) : titre en deux tons, dessin, phrase, et bandeau de prix en bas.
class GrandeCarteOffre extends StatelessWidget {
  const GrandeCarteOffre({super.key, required this.titre, required this.sousTitre, required this.dessin, required this.texte, required this.bandeau, required this.choisie, required this.onTap, this.petitBandeau});
  final String titre, sousTitre, texte, bandeau;
  final String? petitBandeau;
  final Widget dessin;
  final bool choisie;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        expanded: choisie,
        label: '$titre $sousTitre, $bandeau',
        excludeSemantics: true,
        child: Material(
          color: K.card,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(R.lg), side: BorderSide(color: choisie ? K.primary : K.line, width: choisie ? 2 : 1)),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(S.md, S.lg, S.md, S.md),
                child: Column(children: [
                  Text(titre, textAlign: TextAlign.center, style: const TextStyle(fontFamily: 'Outfit', fontSize: 24, fontWeight: FontWeight.w800, color: K.ink, height: 1)),
                  Text(sousTitre, textAlign: TextAlign.center, style: const TextStyle(fontFamily: 'Outfit', fontSize: 20, fontWeight: FontWeight.w800, color: K.primary, height: 1.1)),
                  const Gap(S.md),
                  SizedBox(height: 100, child: Center(child: dessin)),
                  const Gap(S.sm),
                  Text(texte, textAlign: TextAlign.center, style: T.small.copyWith(color: K.text)),
                ]),
              ),
              const Spacer(),
              Container(
                color: choisie ? K.primary : K.accent,
                padding: const EdgeInsets.symmetric(vertical: S.md, horizontal: S.sm),
                child: Column(children: [
                  FittedBox(child: Text(bandeau, style: TextStyle(fontFamily: 'Outfit', fontSize: 24, fontWeight: FontWeight.w900, color: choisie ? Colors.white : K.ink))),
                  if (petitBandeau != null) FittedBox(child: Text(petitBandeau!, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: choisie ? Colors.white : K.ink))),
                ]),
              ),
            ]),
          ),
        ),
      );
}

/// Trois panneaux ivoiriens en éventail, dessinés par l'appli : arrêt, danger, sens interdit.
class _PanneauxCode extends StatelessWidget {
  const _PanneauxCode();
  @override
  Widget build(BuildContext context) {
    final c = context.read<AppState>().content;
    final panneaux = [for (final id in const ['stop', 'virage-droite', 'sens-interdit']) c.sign(id)].whereType<Sign>().toList();
    if (panneaux.length < 3) return const AppIcon('traffic', size: 64, color: K.primary);
    return SizedBox(
      width: 130,
      height: 90,
      child: Stack(clipBehavior: Clip.none, children: [
        Positioned(left: 38, top: 0, child: SignView(panneaux[2], size: 54)),
        Positioned(left: 0, top: 30, child: Transform.rotate(angle: -0.2, child: SignView(panneaux[0], size: 52))),
        Positioned(right: 0, top: 28, child: Transform.rotate(angle: 0.18, child: SignView(panneaux[1], size: 54))),
      ]),
    );
  }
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
