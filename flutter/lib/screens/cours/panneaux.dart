// Panneaux de signalisation par catégorie.
import '../../services/lecture.dart';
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
            'Vous avez découvert vos ${App.gratuits} $quoi gratuits de ce $rubrique. Avec une formule${context.read<AppState>().storeOuvert ? " ou l'accès complet au code" : ""}, vous avez un accès illimité à tous les panneaux, cours et quiz.',
            textAlign: TextAlign.center,
            style: T.body.copyWith(color: K.muted),
          ),
          const Gap(S.lg),
          if (context.read<AppState>().storeOuvert && context.read<AppState>().connecte) ...[
            CButton(
              'Débloquer tout le code${context.read<AppState>().prixStore == null ? '' : ' · ${context.read<AppState>().prixStore}'}',
              onPressed: () {
                Navigator.of(ctx).pop();
                ouvrir(context, const NosOffres());
                context.read<AppState>().debloquerParStore();
              },
            ),
            const Gap(S.sm),
          ],
          CButton(
            'Voir les offres',
            variant: context.read<AppState>().storeOuvert && context.read<AppState>().connecte ? BtnVariant.light : BtnVariant.primary,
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
        if (!st.codeOuvert)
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

  @override
  Widget build(BuildContext context) {
    final st = context.watch<AppState>();
    final c = st.content.signCategories.firstWhere((x) => x.id == id);
    final icone = iconeDuGroupe(c);
    return CScreen(
      title: c.titre,
      subtitle: '${c.signs.length} panneaux',
      back: true,
      children: [
        if (!st.codeOuvert) BandeauGratuit(restants: st.panneauxGratuitsRestants(c.id), quoi: 'panneaux', rubrique: 'groupe'),
        CCard(
          color: K.primarySoft,
          border: K.primarySoft,
          child: Row(children: [
            if (icone != null) ...[SignView(icone, size: 52), const SizedBox(width: S.md)],
            Expanded(child: Text(c.aide, style: T.body.copyWith(color: K.text))),
          ]),
        ),
        const Gap(S.lg),
        for (final s in c.signs) CartePanneau(sign: s, ouvert: st.peutVoirPanneau(s.id), vu: st.progress.signsSeen.containsKey(s.id)),
        if (c.source != null) ...[const Gap(S.md), Text(c.source!, style: T.small)],
      ],
    );
  }
}

/// Un panneau en grand avec son explication en dessous du nom : ce qu'il veut dire, ce que je fais.
class CartePanneau extends StatelessWidget {
  const CartePanneau({super.key, required this.sign, required this.ouvert, required this.vu});
  final Sign sign;
  final bool ouvert, vu;

  void _agrandir(BuildContext context) => agrandir(context, sign);

  /// Le panneau en grand, avec son explication (aussi utilisé par le programme du jour).
  static Future<void> agrandir(BuildContext context, Sign sign) => showModalBottomSheet<void>(
        context: context,
        useRootNavigator: true,
        isScrollControlled: true,
        backgroundColor: K.bg,
        showDragHandle: true,
        shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(R.lg))),
        builder: (ctx) => _FichePanneau(sign: sign),
      ).whenComplete(Lecture.arreter);

  static void lire(Sign s) {
    if (Lecture.panneauxVoix) Lecture.lire(Lecture.panneau(s.nom, s.texte, s.faire));
  }

  @override
  Widget build(BuildContext context) {
    final st = context.read<AppState>();
    void toucher() {
      if (!ouvert) {
        montrerContenuFerme(context, 'panneaux', 'groupe');
        return;
      }
      st.voirPanneau(sign.id);
      if (vu) {
        _agrandir(context);
      } else {
        lire(sign);
      }
    }

    return CCard(
      onTap: toucher,
      label: ouvert ? sign.nom : '${sign.nom}, fermé',
      margin: const EdgeInsets.only(bottom: S.md),
      padding: const EdgeInsets.all(S.lg),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Container(
          width: 104,
          height: 104,
          padding: const EdgeInsets.all(6),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(R.md)),
          child: ouvert
              ? SignView(sign, size: 92)
              : Stack(alignment: Alignment.center, children: [
                  Opacity(opacity: 0.15, child: SignView(sign, size: 92)),
                  const AppIcon('lock', size: 30, color: K.muted),
                ]),
        ),
        const SizedBox(width: S.lg),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(child: Text(sign.nom, style: T.h3.copyWith(height: 1.25))),
              if (ouvert)
                SizedBox(
                  width: 36,
                  height: 36,
                  child: IconButton(
                    padding: EdgeInsets.zero,
                    tooltip: 'Écouter ${sign.nom}',
                    onPressed: () {
                      st.voirPanneau(sign.id);
                      Lecture.lire(Lecture.panneau(sign.nom, sign.texte, sign.faire));
                    },
                    icon: const Icon(Icons.volume_up_rounded, color: K.primary, size: 22),
                  ),
                ),
            ]),
            const SizedBox(height: 6),
            if (!ouvert)
              Text('Réservé aux élèves inscrits. Touchez pour voir les offres.', style: T.small)
            else if (!vu)
              Row(children: [
                const AppIcon('bulb', size: 16, color: K.primary),
                const SizedBox(width: 6),
                Expanded(child: Text('Touchez pour voir l’explication', style: T.small.copyWith(color: K.primary, fontWeight: FontWeight.w700))),
              ])
            else
              _Explication(sign: sign),
          ]),
        ),
      ]),
    );
  }
}

/// Le panneau en grand, lu à voix haute à l'ouverture, avec Réécouter et Couper la voix.
class _FichePanneau extends StatefulWidget {
  const _FichePanneau({required this.sign});
  final Sign sign;
  @override
  State<_FichePanneau> createState() => _FichePanneauState();
}

class _FichePanneauState extends State<_FichePanneau> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => CartePanneau.lire(widget.sign));
  }

  @override
  Widget build(BuildContext context) {
    final sign = widget.sign;
    final voix = Lecture.panneauxVoix;
    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(S.xl, 0, S.xl, S.xl),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Center(child: SignView(sign, size: 210)),
          const Gap(S.lg),
          Text(sign.nom, textAlign: TextAlign.center, style: T.h2),
          Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            TextButton.icon(
              onPressed: () => Lecture.lire(Lecture.panneau(sign.nom, sign.texte, sign.faire)),
              icon: const Icon(Icons.replay_rounded, size: 18),
              label: const Text('Réécouter', style: TextStyle(fontWeight: FontWeight.w800)),
            ),
            TextButton.icon(
              onPressed: () {
                setState(() => Lecture.panneauxVoix = !voix);
                if (voix) {
                  Lecture.arreter();
                } else {
                  CartePanneau.lire(sign);
                }
              },
              icon: Icon(voix ? Icons.volume_off_rounded : Icons.volume_up_rounded, size: 18),
              label: Text(voix ? 'Couper la voix' : 'Remettre la voix', style: const TextStyle(fontWeight: FontWeight.w800)),
            ),
          ]),
          const Gap(S.sm),
          _Explication(sign: sign, grand: true),
          const Gap(S.lg),
          CButton('Fermer', variant: BtnVariant.ghost, onPressed: () => Navigator.of(context).pop()),
        ]),
      ),
    );
  }
}

class _Explication extends StatelessWidget {
  const _Explication({required this.sign, this.grand = false});
  final Sign sign;
  final bool grand;
  @override
  Widget build(BuildContext context) {
    final corps = (grand ? T.body : T.body.copyWith(fontSize: 14)).copyWith(color: K.text, height: 1.4);
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text('Ce que ça veut dire', style: T.small.copyWith(color: K.muted, fontWeight: FontWeight.w700)),
      const SizedBox(height: 2),
      Text(sign.texte, style: corps),
      if (sign.faire != null) ...[
        const SizedBox(height: 10),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          decoration: BoxDecoration(color: K.okSoft, borderRadius: BorderRadius.circular(R.sm)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Ce que je fais', style: T.small.copyWith(color: K.ok, fontWeight: FontWeight.w800)),
            const SizedBox(height: 2),
            Text(sign.faire!, style: corps),
          ]),
        ),
      ],
    ]);
  }
}
