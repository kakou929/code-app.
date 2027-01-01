// Notes données à l'élève par son moniteur ou l'équipe Mondial Code, pour suivre sa progression.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../models.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';
import '../profil/echanges.dart';

String noteFr(double n) => n == n.roundToDouble() ? n.round().toString() : n.toStringAsFixed(1).replaceAll('.', ',');
Color couleurNote(double n) => n >= 14 ? K.ok : n >= 10 ? const Color(0xFFB7791F) : K.ko;

/// Carte « Ma progression » : moyenne des notes, heures et compétences, en haut de l'onglet Conduite.
class CarteProgression extends StatelessWidget {
  const CarteProgression({super.key, required this.heures, required this.objectifHeures, required this.acquis, required this.total});
  final double heures;
  final int objectifHeures, acquis, total;

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final m = s.moyenneNotes;
    return CCard(
      onTap: () => ouvrir(context, const MesNotes()),
      label: 'Ma progression',
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          const Expanded(child: Text('Ma progression', style: T.h3)),
          Text('Mes notes', style: T.small.copyWith(color: K.primary, fontWeight: FontWeight.w800)),
          const AppIconRight(),
        ]),
        const Gap(S.md),
        Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Text(m == null ? '–' : noteFr(m), style: TextStyle(fontFamily: 'Outfit', fontSize: 44, height: 1, fontWeight: FontWeight.w800, color: m == null ? K.faint : couleurNote(m))),
          const SizedBox(width: 4),
          const Padding(padding: EdgeInsets.only(bottom: 6), child: Text('/20', style: TextStyle(fontFamily: 'Outfit', fontSize: 18, fontWeight: FontWeight.w800, color: K.muted))),
          const SizedBox(width: S.md),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Text(m == null ? 'Votre moniteur vous notera après vos leçons.' : 'Moyenne de ${s.notesChiffrees.length} note${s.notesChiffrees.length > 1 ? 's' : ''}', style: T.small),
            ),
          ),
        ]),
        const Gap(S.lg),
        _Barre(titre: 'Heures de conduite', valeur: '${noteFr(heures)} h / $objectifHeures h', part: objectifHeures == 0 ? 0 : heures / objectifHeures),
        const Gap(S.md),
        _Barre(titre: 'Compétences acquises', valeur: '$acquis / $total', part: total == 0 ? 0 : acquis / total, couleur: K.ok),
      ]),
    );
  }
}

class AppIconRight extends StatelessWidget {
  const AppIconRight({super.key});
  @override
  Widget build(BuildContext context) => const Padding(padding: EdgeInsets.only(left: 2), child: AppIcon('chevronRight', size: 16, color: K.primary));
}

class _Barre extends StatelessWidget {
  const _Barre({required this.titre, required this.valeur, required this.part, this.couleur = K.primary});
  final String titre, valeur;
  final double part;
  final Color couleur;
  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [Expanded(child: Text(titre, style: T.small)), Text(valeur, style: T.small.copyWith(color: K.text, fontWeight: FontWeight.w800))]),
        const SizedBox(height: 6),
        CProgress(part.clamp(0, 1), color: couleur),
      ]);
}

class MesNotes extends StatefulWidget {
  const MesNotes({super.key});
  @override
  State<MesNotes> createState() => _MesNotesState();
}

class _MesNotesState extends State<MesNotes> {
  @override
  void initState() {
    super.initState();
    context.read<AppState>().rafraichirEchanges();
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final m = s.moyenneNotes;
    final parDomaine = <String, List<NoteEleve>>{};
    for (final n in s.notesChiffrees) {
      parDomaine.putIfAbsent(n.domaine, () => []).add(n);
    }
    return CScreen(
      title: 'Mes notes',
      subtitle: 'Données par votre moniteur ou l’équipe après chaque leçon ou examen blanc.',
      back: true,
      children: [
        if (!s.connecte)
          const Empty(illus: 'ilStar', title: 'Créez votre compte', text: 'Avec un compte, votre moniteur peut vous noter et vous suivez vos notes ici.')
        else if (s.notes.isEmpty)
          const Empty(illus: 'ilStar', title: 'Pas encore de note', text: 'Après vos premières leçons, votre moniteur vous donnera une note sur 20 avec ses conseils.')
        else ...[
          CCard(
            child: Row(children: [
              Text(noteFr(m!), style: TextStyle(fontFamily: 'Outfit', fontSize: 52, height: 1, fontWeight: FontWeight.w800, color: couleurNote(m))),
              const Text('/20', style: TextStyle(fontFamily: 'Outfit', fontSize: 20, fontWeight: FontWeight.w800, color: K.muted)),
              const SizedBox(width: S.lg),
              Expanded(
                child: Text(m >= 14 ? 'Très bien, continuez comme ça.' : m >= 10 ? 'C’est en bonne voie. Travaillez les points notés par votre moniteur.' : 'Courage : relisez les conseils de votre moniteur et pratiquez encore.', style: T.body),
              ),
            ]),
          ),
          const Section('Par domaine'),
          CCard(
            child: Column(children: [
              for (final (i, e) in parDomaine.entries.indexed) ...[
                if (i > 0) const Gap(S.md),
                Builder(builder: (_) {
                  final moy = e.value.fold<double>(0, (a, n) => a + n.note!) / e.value.length;
                  return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                      Expanded(child: Text(e.value.first.libelle, style: T.body.copyWith(fontWeight: FontWeight.w700))),
                      Text('${noteFr((moy * 10).round() / 10)}/20', style: T.body.copyWith(color: couleurNote(moy), fontWeight: FontWeight.w800)),
                    ]),
                    const SizedBox(height: 6),
                    CProgress(moy / 20, color: couleurNote(moy)),
                  ]);
                }),
              ],
            ]),
          ),
          const Section('Toutes mes notes'),
          for (final n in s.notes)
            CCard(
              margin: const EdgeInsets.only(bottom: S.md),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Container(
                  width: 64,
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  decoration: BoxDecoration(color: (n.note == null ? K.primary : couleurNote(n.note!)).withValues(alpha: 0.12), borderRadius: BorderRadius.circular(R.sm)),
                  child: n.note == null
                      ? const Center(child: AppIcon('chat', size: 26, color: K.primary))
                      : Column(children: [
                          Text(noteFr(n.note!), style: TextStyle(fontFamily: 'Outfit', fontSize: 24, fontWeight: FontWeight.w800, color: couleurNote(n.note!), height: 1)),
                          const Text('/20', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: K.muted)),
                        ]),
                ),
                const SizedBox(width: S.md),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(n.libelle, style: T.h3),
                    Text('${n.parNom} · ${quandFr(n.le).split(' à ').first}', style: T.small),
                    if (n.commentaire.isNotEmpty) ...[const SizedBox(height: 6), Text('« ${n.commentaire} »', style: T.body.copyWith(fontStyle: FontStyle.italic))],
                  ]),
                ),
              ]),
            ),
        ],
      ],
    );
  }
}
