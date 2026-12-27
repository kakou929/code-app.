// Heures de conduite : total, objectif, historique des leçons.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../logic/quiz.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';
import 'commun.dart';

class Heures extends StatefulWidget {
  const Heures({super.key});
  @override
  State<Heures> createState() => _HeuresState();
}

class _HeuresState extends State<Heures> {
  bool ajout = false;
  final date = TextEditingController(text: isoJour(DateTime.now()));
  final minutes = TextEditingController(text: '60');
  final moniteur = TextEditingController(), notes = TextEditingController();

  @override
  void dispose() {
    for (final c in [date, minutes, moniteur, notes]) {
      c.dispose();
    }
    super.dispose();
  }

  bool get _valide => RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(date.text) && DateTime.tryParse(date.text) != null && (int.tryParse(minutes.text) ?? 0) > 0;

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final c = s.conduite;
    return CScreen(title: 'Mes heures de conduite', back: true, children: [
      CCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Total', style: T.small),
          const SizedBox(height: 4),
          Text.rich(TextSpan(text: '${nombreFr(c.heures)} h ', style: T.h1.copyWith(fontSize: 34), children: [TextSpan(text: 'sur un objectif de ${c.objectifHeures} h', style: T.small)])),
          const Gap(S.sm),
          CProgress(c.heures / c.objectifHeures),
          const Gap(S.md),
          Wrap(spacing: S.sm, runSpacing: S.sm, children: [for (final h in [15, 20, 25, 30]) CChip('$h h', active: c.objectifHeures == h, onTap: () => s.setObjectif(h))]),
        ]),
      ),
      const Gap(S.lg),
      if (ajout)
        CCard(
          child: Column(children: [
            CField(label: 'Date (AAAA-MM-JJ)', controller: date, onChanged: (_) => setState(() {})),
            CField(label: 'Durée en minutes', controller: minutes, keyboard: TextInputType.number, onChanged: (_) => setState(() {})),
            CField(label: 'Moniteur', controller: moniteur, placeholder: 'Nom du moniteur'),
            CField(label: "Ce que j'ai travaillé", controller: notes, placeholder: 'Ex. créneau, ronds-points', maxLines: 3),
            Row(children: [
              Expanded(child: CButton('Annuler', variant: BtnVariant.ghost, onPressed: () => setState(() => ajout = false))),
              const SizedBox(width: S.sm),
              Expanded(
                child: CButton('Ajouter', disabled: !_valide, onPressed: () {
                  s.addSeance(date: date.text, minutes: int.parse(minutes.text), moniteur: moniteur.text.trim(), notes: notes.text.trim());
                  notes.clear();
                  setState(() => ajout = false);
                }),
              ),
            ]),
          ]),
        )
      else
        CButton('Ajouter une leçon', icon: 'add', onPressed: () => setState(() => ajout = true)),
      const Section('Historique'),
      if (c.seances.isEmpty) const Empty(illus: 'ilCarFront', title: 'Aucune leçon notée', text: 'Ajoutez vos leçons pour suivre vos heures.'),
      for (final x in c.seances)
        CCard(
          margin: const EdgeInsets.only(bottom: S.sm),
          child: Row(children: [
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(dateFr(x.date), style: T.h3),
                Text('${x.minutes} min${x.moniteur.isNotEmpty ? ' avec ${x.moniteur}' : ''}', style: T.small),
                if (x.notes.isNotEmpty) Text(x.notes, style: T.small),
              ]),
            ),
            IconButton(onPressed: () => s.removeSeance(x.id), tooltip: 'Supprimer cette leçon', icon: const AppIcon('trash', size: 20, color: K.faint)),
          ]),
        ),
    ]);
  }
}
