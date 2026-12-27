// Livret d'apprentissage : compétences de conduite, étape par étape.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/ui.dart';

class Livret extends StatelessWidget {
  const Livret({super.key});
  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    const couleurs = [K.faint, K.warn, K.ok];
    final niveaux = s.content.niveaux;
    return CScreen(title: "Livret d'apprentissage", back: true, children: [
      const Text('Touchez une compétence pour changer son état après chaque leçon, avec votre moniteur.', style: T.small),
      const Gap(S.lg),
      for (final (ei, e) in s.content.etapes.indexed)
        Builder(builder: (_) {
          final acq = e.items.where((c) => s.conduite.competences[c.id] == 2).length;
          return CCard(
            margin: const EdgeInsets.only(bottom: S.md),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [Expanded(child: Text('Étape ${ei + 1} · ${e.titre}', style: T.h3)), Text('$acq/${e.items.length}', style: T.small)]),
              const Gap(S.md),
              CProgress(acq / e.items.length, color: K.ok),
              const Gap(S.sm),
              for (final c in e.items)
                Builder(builder: (_) {
                  final n = s.conduite.competences[c.id] ?? 0;
                  return Semantics(
                    button: true,
                    label: '${c.titre} : ${niveaux[n]}',
                    excludeSemantics: true,
                    child: InkWell(
                      onTap: () => s.setCompetence(c.id, (n + 1) % 3),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 8),
                        child: Row(children: [
                          Container(width: 12, height: 12, decoration: BoxDecoration(color: couleurs[n], shape: BoxShape.circle)),
                          const SizedBox(width: S.md),
                          Expanded(child: Text(c.titre, style: T.body)),
                          Text(niveaux[n], style: TextStyle(color: couleurs[n], fontWeight: FontWeight.w800, fontSize: 13)),
                        ]),
                      ),
                    ),
                  );
                }),
            ]),
          );
        }),
    ]);
  }
}
