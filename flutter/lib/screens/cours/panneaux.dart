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
              child: Column(children: [
                SignView(sign, size: size),
                const SizedBox(height: 6),
                Text(sign.nom, maxLines: 2, overflow: TextOverflow.ellipsis, textAlign: TextAlign.center, style: const TextStyle(color: K.text, fontSize: 12, fontWeight: FontWeight.w600)),
              ]),
            ),
          ),
        ),
      );
}

class Panneaux extends StatefulWidget {
  const Panneaux({super.key});
  @override
  State<Panneaux> createState() => _PanneauxState();
}

class _PanneauxState extends State<Panneaux> {
  late String cat = context.read<AppState>().content.signCategories.first.id;
  Sign? open;

  @override
  Widget build(BuildContext context) {
    final content = context.watch<AppState>().content;
    final c = content.signCategories.firstWhere((x) => x.id == cat);
    void quiz() => ouvrirPleinEcran(context, const QuizScreen(mode: QuizMode.panneaux));
    return CScreen(
      title: 'Panneaux de signalisation',
      back: true,
      right: TextButton(onPressed: quiz, child: const Text('Quiz', style: TextStyle(color: K.primary, fontWeight: FontWeight.w800))),
      children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(children: [
            for (final x in content.signCategories)
              Padding(
                padding: const EdgeInsets.only(right: S.sm),
                child: CChip(x.titre, active: x.id == cat, onTap: () => setState(() {
                  cat = x.id;
                  open = null;
                })),
              ),
          ]),
        ),
        const Gap(S.md),
        Text(c.aide, style: T.small),
        const Gap(S.md),
        if (open != null)
          CCard(
            margin: const EdgeInsets.only(bottom: S.lg),
            child: Column(children: [
              SignView(open!, size: 120),
              const Gap(S.md),
              Text(open!.nom, textAlign: TextAlign.center, style: T.h2),
              const Gap(S.sm),
              Text(open!.texte, textAlign: TextAlign.center, style: T.body.copyWith(color: K.muted)),
              const Gap(S.md),
              CButton('Fermer', variant: BtnVariant.ghost, onPressed: () => setState(() => open = null)),
            ]),
          ),
        Wrap(spacing: S.sm, runSpacing: S.sm, alignment: WrapAlignment.start, children: [
          for (final s in c.signs) SignTile(sign: s, onTap: () => setState(() => open = s)),
        ]),
        const Gap(S.xl),
        CButton('Tester mes connaissances', icon: 'flag', variant: BtnVariant.accent, onPressed: quiz),
      ],
    );
  }
}
