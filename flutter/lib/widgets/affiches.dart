// Affiches des offres lancées depuis l'espace admin : carrousel sur l'accueil, et fenêtre « Nouvelle offre »
// montrée une seule fois par affiche, à l'ouverture de l'appli.
import 'dart:async';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../models.dart';
import '../nav.dart';
import '../screens/conduite/nos_offres.dart';
import '../state/app_state.dart';
import '../theme.dart';
import 'anime.dart';
import 'icon.dart';

/// Ouvre ce que propose le bouton de l'affiche.
void actionAffiche(BuildContext context, AfficheOffre a) {
  switch (a.action) {
    case 'promo' || 'formules':
      ouvrirPleinEcran(context, const NosOffres());
    case 'conduite':
      shell.allerA(Onglet.conduite);
  }
}

String? libelleAction(String action) => switch (action) {
      'promo' => "Je m'inscris à la promo",
      'formules' => 'Voir les formules',
      'conduite' => 'Réserver une conduite',
      _ => null,
    };

/// Une affiche : l'image choisie dans l'espace admin, ou le titre sur un fond bleu.
class VisuelAffiche extends StatelessWidget {
  const VisuelAffiche(this.a, {super.key});
  final AfficheOffre a;

  Widget _repli() => Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [K.primary, Color(0xFF1B2F99)]),
        ),
        padding: const EdgeInsets.all(S.xl),
        alignment: Alignment.bottomLeft,
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(color: K.accent, borderRadius: BorderRadius.circular(R.pill)),
            child: const Text('NOUVELLE OFFRE', style: TextStyle(color: K.ink, fontSize: 12, fontWeight: FontWeight.w800, letterSpacing: 0.5)),
          ),
          const SizedBox(height: S.md),
          Text(a.titre, style: const TextStyle(fontFamily: 'Outfit', color: Colors.white, fontSize: 30, fontWeight: FontWeight.w800, height: 1.05, letterSpacing: -0.6)),
        ]),
      );

  @override
  Widget build(BuildContext context) => a.image == null
      ? _repli()
      : Image.network(a.image!, fit: BoxFit.cover, semanticLabel: 'Affiche : ${a.titre}', errorBuilder: (_, _, _) => _repli());
}

/// Carrousel des offres du moment (rien quand aucune offre n'est lancée).
class AffichesOffres extends StatefulWidget {
  const AffichesOffres({super.key});
  @override
  State<AffichesOffres> createState() => _AffichesOffresState();
}

class _AffichesOffresState extends State<AffichesOffres> {
  final _ctrl = PageController(viewportFraction: 0.86);
  Timer? _t;
  int _page = 0;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _t?.cancel();
    _t = null;
    if (animationsEnBoucle(context)) {
      _t = Timer.periodic(const Duration(seconds: 5), (_) {
        final n = context.read<AppState>().affiches.length;
        if (n > 1 && _ctrl.hasClients && mounted) {
          _ctrl.animateToPage((_page + 1) % n, duration: const Duration(milliseconds: 600), curve: Curves.easeInOutCubic);
        }
      });
    }
  }

  @override
  void dispose() {
    _t?.cancel();
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = context.watch<AppState>().affiches;
    if (l.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: S.xxl),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Semantics(header: true, child: Text('Offres du moment', style: T.h1)),
        const SizedBox(height: S.md),
        LayoutBuilder(builder: (context, box) {
          final largeur = box.maxWidth * 0.86;
          return SizedBox(
            height: largeur * 1.25 + 64,
            child: OverflowBox(
              maxWidth: box.maxWidth + S.lg * 2,
              child: PageView.builder(
                controller: _ctrl,
                itemCount: l.length,
                padEnds: l.length == 1,
                onPageChanged: (i) => setState(() => _page = i),
                itemBuilder: (context, i) {
                  final a = l[i];
                  final bouton = libelleAction(a.action);
                  return Padding(
                    padding: EdgeInsets.only(left: i == 0 && l.length > 1 ? S.lg : 6, right: 6),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                      Expanded(
                        child: Semantics(
                          button: bouton != null,
                          label: '${a.titre}${a.texte.isNotEmpty ? '. ${a.texte}' : ''}',
                          excludeSemantics: true,
                          child: GestureDetector(
                            onTap: bouton == null ? null : () => actionAffiche(context, a),
                            child: ClipRRect(borderRadius: BorderRadius.circular(R.lg), child: VisuelAffiche(a)),
                          ),
                        ),
                      ),
                      const SizedBox(height: S.sm),
                      SizedBox(
                        height: 48,
                        child: bouton == null
                            ? Align(alignment: Alignment.centerLeft, child: Text(a.texte.isEmpty ? a.titre : a.texte, maxLines: 2, overflow: TextOverflow.ellipsis, style: T.small))
                            : FilledButton(
                                style: FilledButton.styleFrom(backgroundColor: K.ink, shape: const StadiumBorder()),
                                onPressed: () => actionAffiche(context, a),
                                child: Text(bouton, style: const TextStyle(fontWeight: FontWeight.w800)),
                              ),
                      ),
                    ]),
                  );
                },
              ),
            ),
          );
        }),
        if (l.length > 1) ...[
          const SizedBox(height: S.sm),
          Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            for (var i = 0; i < l.length; i++)
              AnimatedContainer(
                duration: const Duration(milliseconds: 250),
                margin: const EdgeInsets.symmetric(horizontal: 3),
                width: i == _page ? 18 : 7,
                height: 7,
                decoration: BoxDecoration(color: i == _page ? K.primary : K.line, borderRadius: BorderRadius.circular(4)),
              ),
          ]),
        ],
      ]),
    );
  }
}

/// Montre la fenêtre « Nouvelle offre » une fois par affiche lancée, dès qu'elle arrive dans l'appli.
class GuetteurNouvelleOffre extends StatefulWidget {
  const GuetteurNouvelleOffre({super.key, required this.child});
  final Widget child;

  /// Coupé dans la plupart des tests d'écran, pour que la fenêtre ne recouvre pas les captures.
  static bool actif = true;
  @override
  State<GuetteurNouvelleOffre> createState() => _GuetteurNouvelleOffreState();
}

class _GuetteurNouvelleOffreState extends State<GuetteurNouvelleOffre> {
  bool _ouverte = false;

  @override
  Widget build(BuildContext context) {
    final nouvelle = context.watch<AppState>().nouvelleAffiche;
    final a = GuetteurNouvelleOffre.actif ? nouvelle : null;
    if (a != null && !_ouverte) {
      _ouverte = true;
      WidgetsBinding.instance.addPostFrameCallback((_) => _montrer(a));
    }
    return widget.child;
  }

  Future<void> _montrer(AfficheOffre a) async {
    if (!mounted) return;
    final s = context.read<AppState>();
    final bouton = libelleAction(a.action);
    final agir = await showDialog<bool>(
      context: context,
      useRootNavigator: true,
      builder: (ctx) => Dialog(
        insetPadding: const EdgeInsets.symmetric(horizontal: S.xl, vertical: S.xxl),
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(R.lg)),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Stack(children: [
              AspectRatio(aspectRatio: 4 / 5, child: VisuelAffiche(a)),
              Positioned(
                right: 8,
                top: 8,
                child: Semantics(
                  button: true,
                  label: 'Fermer',
                  child: Material(
                    color: const Color(0x99000000),
                    shape: const CircleBorder(),
                    child: InkWell(customBorder: const CircleBorder(), onTap: () => Navigator.pop(ctx, false), child: const SizedBox(width: 40, height: 40, child: Center(child: AppIcon('close', size: 20, color: Colors.white)))),
                  ),
                ),
              ),
            ]),
            Padding(
              padding: const EdgeInsets.fromLTRB(S.lg, S.lg, S.lg, S.lg),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Text(a.titre, style: T.h2),
                if (a.texte.isNotEmpty) ...[const SizedBox(height: 4), Text(a.texte, style: T.body)],
                const SizedBox(height: S.lg),
                if (bouton != null)
                  SizedBox(
                    height: 50,
                    child: FilledButton(
                      style: FilledButton.styleFrom(backgroundColor: K.primary, shape: const StadiumBorder()),
                      onPressed: () => Navigator.pop(ctx, true),
                      child: Text(bouton, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                    ),
                  ),
                TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Plus tard')),
              ]),
            ),
          ]),
        ),
      ),
    );
    await s.marquerAfficheVue(a.id);
    _ouverte = false;
    if (agir == true && mounted) actionAffiche(context, a);
  }
}
