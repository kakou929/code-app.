// Panneaux de signalisation par catégorie.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../models.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/sign_view.dart';
import '../../widgets/ui.dart';
import 'quiz.dart';
import '../conduite/nos_offres.dart';
import '../../config.dart';
import '../../widgets/icon.dart';

class SignTile extends StatelessWidget {
  const SignTile({super.key, required this.sign, this.onTap, this.size = 64});
  final Sign sign;
  final VoidCallback? onTap;
  final double size;
  @override
  Widget build(BuildContext context) => Semantics(
    button: onTap != null,
    label: sign.nom,
    excludeSemantics: true,
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(R.md),
      child: SizedBox(
        width: 96,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: S.sm),
          child: Column(
            children: [
              SignView(sign, size: size),
              const SizedBox(height: 6),
              Text(
                sign.nom,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  color: K.text,
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

/// Panneau qui sert d'icône à chaque groupe.
const _iconeGroupe = {
  'danger': 'autres-dangers',
  'priorite': 'cedez',
  'interdiction': 'sens-interdit',
  'obligation': 'obligation-droite',
  'fin': 'fin-tout',
  'indication': 'parking',
};

Sign? iconeDuGroupe(SignCategory c) =>
    c.signs.where((x) => x.id == _iconeGroupe[c.id]).firstOrNull ??
    c.signs.firstOrNull;

/// Bandeau de l'accès gratuit : panneaux ou leçons encore ouverts avant le paiement d'une formule.
class BandeauGratuit extends StatelessWidget {
  /// [restants] : nombre encore gratuit dans ce groupe ou ce chapitre ; absent sur une page qui en liste plusieurs.
  const BandeauGratuit({super.key, this.restants, required this.quoi, required this.rubrique});
  final int? restants;
  final String quoi, rubrique;
  @override
  Widget build(BuildContext context) {
    final r = restants;
    final texte = r == null
        ? 'Accès gratuit : ${App.gratuits} $quoi par $rubrique. Choisissez une formule pour un accès illimité.'
        : r > 0
            ? 'Accès gratuit : encore $r $quoi à découvrir sur ${App.gratuits} dans ce $rubrique.'
            : 'Vous avez vu vos ${App.gratuits} $quoi gratuits de ce $rubrique. Choisissez une formule pour un accès illimité.';
    return CCard(
      color: K.primarySoft,
      border: K.primarySoft,
      margin: const EdgeInsets.only(bottom: S.lg),
      child: Row(children: [
        const AppIcon('lock', size: 20, color: K.primary),
        const SizedBox(width: S.md),
        Expanded(child: Text(texte, style: T.small.copyWith(color: K.text))),
        const SizedBox(width: S.sm),
        CButton('Débloquer', expand: false, height: 38, onPressed: () => ouvrir(context, const NosOffres())),
      ]),
    );
  }
}

/// Contenu fermé : explique pourquoi et mène aux offres.
Future<void> montrerContenuFerme(
  BuildContext context,
  String quoi,
  String rubrique,
) => showModalBottomSheet<void>(
  context: context,
  useRootNavigator: true,
  backgroundColor: K.bg,
  showDragHandle: true,
  shape: const RoundedRectangleBorder(
    borderRadius: BorderRadius.vertical(top: Radius.circular(R.lg)),
  ),
  builder: (ctx) => SafeArea(
    child: Padding(
      padding: const EdgeInsets.fromLTRB(S.xl, 0, S.xl, S.xl),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const AppIcon('lock', size: 40, color: K.primary),
          const Gap(S.md),
          const Text(
            'Accès réservé aux élèves inscrits',
            textAlign: TextAlign.center,
            style: T.h2,
          ),
          const Gap(S.sm),
          Text(
            'Vous avez découvert vos ${App.gratuits} $quoi gratuits de ce $rubrique. Avec une formule, vous avez un accès illimité à tous les panneaux, cours et quiz.',
            textAlign: TextAlign.center,
            style: T.body.copyWith(color: K.muted),
          ),
          const Gap(S.lg),
          CButton(
            'Voir les offres',
            onPressed: () {
              Navigator.of(ctx).pop();
              ouvrir(context, const NosOffres());
            },
          ),
          const Gap(S.sm),
          CButton(
            'Plus tard',
            variant: BtnVariant.ghost,
            onPressed: () => Navigator.of(ctx).pop(),
          ),
        ],
      ),
    ),
  ),
);

/// Accueil des panneaux : un groupe par carte, avec son icône.
class Panneaux extends StatelessWidget {
  const Panneaux({super.key});

  @override
  Widget build(BuildContext context) {
    final st = context.watch<AppState>();
    final content = st.content;
    final total = content.signCategories.fold<int>(
      0,
      (n, c) => n + c.signs.length,
    );
    void quiz() =>
        ouvrirPleinEcran(context, const QuizScreen(mode: QuizMode.panneaux));
    return CScreen(
      title: 'Panneaux de signalisation',
      subtitle: '$total panneaux en ${content.signCategories.length} groupes',
      back: true,
      children: [
        if (!st.accesIllimite)
          const BandeauGratuit(quoi: 'panneaux', rubrique: 'groupe'),
        LayoutBuilder(
          builder: (context, box) {
            final largeur = (box.maxWidth - S.md) / 2;
            return Wrap(
              spacing: S.md,
              runSpacing: S.md,
              children: [
                for (final c in content.signCategories)
                  SizedBox(
                    width: largeur,
                    child: _CarteGroupe(
                      c: c,
                      onTap: () => ouvrir(context, GroupePanneaux(id: c.id)),
                    ),
                  ),
              ],
            );
          },
        ),
        const Gap(S.xl),
        CButton(
          'Tester mes connaissances',
          icon: 'flag',
          variant: BtnVariant.accent,
          onPressed: quiz,
        ),
      ],
    );
  }
}

class _CarteGroupe extends StatelessWidget {
  const _CarteGroupe({required this.c, required this.onTap});
  final SignCategory c;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final icone = iconeDuGroupe(c);
    return CCard(
      onTap: onTap,
      label: '${c.titre}, ${c.signs.length} panneaux',
      padding: const EdgeInsets.all(S.lg),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 64,
            height: 64,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(R.md),
            ),
            alignment: Alignment.center,
            child: icone == null
                ? const SizedBox.shrink()
                : SignView(icone, size: 46),
          ),
          const Gap(S.md),
          Text(
            c.titre,
            style: T.h3,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: 2),
          Text(
            '${c.signs.length} panneau${c.signs.length > 1 ? 'x' : ''}',
            style: T.small,
          ),
        ],
      ),
    );
  }
}

/// Un groupe : son explication, ses panneaux sur une grille de 3 colonnes, le détail au toucher.
class GroupePanneaux extends StatelessWidget {
  const GroupePanneaux({super.key, required this.id});
  final String id;

  void _detail(BuildContext context, Sign s) => showModalBottomSheet<void>(
    context: context,
    useRootNavigator: true,
    backgroundColor: K.bg,
    showDragHandle: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(R.lg)),
    ),
    builder: (ctx) => SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(S.xl, 0, S.xl, S.xl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SignView(s, size: 130),
            const Gap(S.md),
            Text(s.nom, textAlign: TextAlign.center, style: T.h2),
            const Gap(S.sm),
            Text(
              s.texte,
              textAlign: TextAlign.center,
              style: T.body.copyWith(color: K.muted),
            ),
            const Gap(S.lg),
            CButton(
              'Fermer',
              variant: BtnVariant.ghost,
              onPressed: () => Navigator.of(ctx).pop(),
            ),
          ],
        ),
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final st = context.watch<AppState>();
    final content = st.content;
    final c = content.signCategories.firstWhere((x) => x.id == id);
    final icone = iconeDuGroupe(c);
    return CScreen(
      title: c.titre,
      back: true,
      children: [
        if (!st.accesIllimite)
          BandeauGratuit(
            restants: st.panneauxGratuitsRestants(c.id),
            quoi: 'panneaux',
            rubrique: 'groupe',
          ),
        CCard(
          child: Row(
            children: [
              if (icone != null) ...[
                SignView(icone, size: 44),
                const SizedBox(width: S.md),
              ],
              Expanded(child: Text(c.aide, style: T.body)),
            ],
          ),
        ),
        const Gap(S.lg),
        LayoutBuilder(
          builder: (context, box) {
            final largeur = (box.maxWidth - 2 * S.sm) / 3;
            return Wrap(
              spacing: S.sm,
              runSpacing: S.sm,
              children: [
                for (final s in c.signs)
                  if (st.peutVoirPanneau(s.id) case final ouvert)
                    SizedBox(
                      width: largeur,
                      child: CCard(
                        onTap: () {
                          if (!ouvert) {
                            montrerContenuFerme(context, 'panneaux', 'groupe');
                            return;
                          }
                          st.voirPanneau(s.id);
                          _detail(context, s);
                        },
                        label: ouvert ? s.nom : '${s.nom}, fermé',
                        padding: const EdgeInsets.symmetric(
                          horizontal: S.sm,
                          vertical: S.md,
                        ),
                        child: Column(
                          children: [
                            if (ouvert)
                              SignView(s, size: 58)
                            else
                              SizedBox(
                                width: 58,
                                height: 58,
                                child: Stack(
                                  alignment: Alignment.center,
                                  children: [
                                    Opacity(
                                      opacity: 0.18,
                                      child: SignView(s, size: 58),
                                    ),
                                    const AppIcon(
                                      'lock',
                                      size: 26,
                                      color: K.muted,
                                    ),
                                  ],
                                ),
                              ),
                            const SizedBox(height: 8),
                            SizedBox(
                              height: 32,
                              child: Text(
                                s.nom,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                textAlign: TextAlign.center,
                                style: const TextStyle(
                                  color: K.text,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  height: 1.3,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
              ],
            );
          },
        ),
        if (c.source != null) ...[
          const Gap(S.lg),
          Text(c.source!, style: T.small),
        ],
      ],
    );
  }
}
