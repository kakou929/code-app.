// Cours de théorie : chapitres, leçons.
import '../../data/photos.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../models.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';
import 'panneaux.dart';

class Theorie extends StatelessWidget {
  const Theorie({super.key});
  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    return CScreen(
      title: 'Cours de théorie',
      back: true,
      children: [
        if (!s.codeOuvert)
          const BandeauGratuit(quoi: 'leçons', rubrique: 'chapitre'),
        for (final c in s.content.chapters)
          Builder(
            builder: (context) {
              final done = c.lessons
                  .where((l) => s.progress.lessonsDone.contains(l.id))
                  .length;
              return RowTile(
                vignette: illustrationDe(c.id),
                image: c.image,
                couleur: c.couleur,
                title: c.titre,
                subtitle:
                    '${c.lessons.length} leçons${done > 0 ? ' · $done terminée${done > 1 ? 's' : ''}' : ''}',
                tone: done == c.lessons.length ? Tone.ok : null,
                onTap: () => ouvrir(context, ChapitreScreen(id: c.id)),
              );
            },
          ),
      ],
    );
  }
}

class ChapitreScreen extends StatelessWidget {
  const ChapitreScreen({super.key, required this.id});
  final String id;
  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final c = s.content.chapters.where((x) => x.id == id).firstOrNull;
    if (c == null) {
      return const CScreen(
        title: 'Chapitre',
        back: true,
        children: [Text('Chapitre introuvable.', style: T.body)],
      );
    }
    return CScreen(
      title: c.titre,
      back: true,
      children: [
        if (!s.codeOuvert)
          BandeauGratuit(restants: s.leconsGratuitesRestantes(c.id), quoi: 'leçons', rubrique: 'chapitre'),
        for (final (i, l) in c.lessons.indexed)
          if (s.peutVoirLecon(l.id) case final ouvert)
            RowTile(
              icon: !ouvert
                  ? 'lock'
                  : s.progress.lessonsDone.contains(l.id)
                  ? 'check'
                  : c.icon,
              tone: s.progress.lessonsDone.contains(l.id) ? Tone.ok : null,
              title: '${i + 1}. ${l.titre}',
              subtitle: ouvert
                  ? '${l.minutes} min de lecture'
                  : 'Réservé aux élèves inscrits',
              onTap: () {
                if (!ouvert) {
                  montrerContenuFerme(context, 'leçons', 'chapitre');
                  return;
                }
                s.voirLecon(l.id);
                ouvrirPleinEcran(context, LeconScreen(id: l.id));
              },
            ),
      ],
    );
  }
}

class LeconScreen extends StatelessWidget {
  const LeconScreen({super.key, required this.id});
  final String id;

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final l = s.content.lessons.where((x) => x.id == id).firstOrNull;
    if (l == null) {
      return const CScreen(
        title: 'Leçon',
        back: true,
        noTabBar: true,
        children: [Text('Leçon introuvable.', style: T.body)],
      );
    }
    final chap = s.content.chapterOf(id);
    final idx = chap?.lessons.indexWhere((x) => x.id == id) ?? -1;
    final next = chap != null && idx + 1 < chap.lessons.length
        ? chap.lessons[idx + 1]
        : null;
    return CScreen(
      title: chap?.titre ?? 'Leçon',
      back: true,
      noTabBar: true,
      children: [
        BandeauIllustration(illustrationDe(chap?.id ?? ''), image: l.image ?? photosLecons[l.id] ?? chap?.image, height: 170),
        const Gap(S.lg),
        Text(l.titre, style: T.h1.copyWith(fontSize: 24)),
        const Gap(S.lg),
        for (final b in l.blocks) _bloc(s, b),
        CButton(
          next != null ? 'Terminer et passer à la suite' : 'Terminer la leçon',
          icon: 'check',
          onPressed: () {
            s.markLesson(l.id);
            if (next != null && !s.peutVoirLecon(next.id)) {
              Navigator.of(context).pop();
              montrerContenuFerme(context, 'leçons', 'chapitre');
            } else if (next != null) {
              s.voirLecon(next.id);
              remplacer(context, LeconScreen(id: next.id));
            } else {
              Navigator.of(context).pop();
            }
          },
        ),
        if (s.progress.lessonsDone.contains(l.id))
          Padding(
            padding: const EdgeInsets.only(top: S.md),
            child: Text(
              'Leçon déjà terminée',
              textAlign: TextAlign.center,
              style: T.small.copyWith(color: K.ok),
            ),
          ),
      ],
    );
  }

  Widget _bloc(AppState s, Block b) {
    switch (b.t) {
      case 'list':
        return CCard(
          margin: const EdgeInsets.only(bottom: S.lg),
          child: Column(
            children: [
              for (final it in b.items)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        '•',
                        style: TextStyle(
                          color: K.primary,
                          fontWeight: FontWeight.w900,
                          fontSize: 15,
                          height: 1.45,
                        ),
                      ),
                      const SizedBox(width: S.sm),
                      Expanded(child: Text(it, style: T.body)),
                    ],
                  ),
                ),
            ],
          ),
        );
      case 'tip':
      case 'warn':
        return Container(
          margin: const EdgeInsets.only(bottom: S.lg),
          padding: const EdgeInsets.all(S.lg),
          decoration: BoxDecoration(
            color: b.t == 'tip' ? K.primarySoft : const Color(0x2EFFC83D),
            borderRadius: BorderRadius.circular(R.md),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              AppIcon(b.t == 'tip' ? 'ilBulb' : 'ilWarning', size: 24),
              const SizedBox(width: S.md),
              Expanded(child: Text(b.text ?? '', style: T.body)),
            ],
          ),
        );
      case 'loi':
        return Container(
          margin: const EdgeInsets.only(bottom: S.lg),
          padding: const EdgeInsets.symmetric(horizontal: S.lg, vertical: S.md),
          decoration: BoxDecoration(border: Border.all(color: K.line), borderRadius: BorderRadius.circular(R.md)),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const AppIcon('doc', size: 18, color: K.muted),
            const SizedBox(width: S.md),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Texte officiel', style: T.small.copyWith(color: K.muted, fontWeight: FontWeight.w800)),
                const SizedBox(height: 2),
                Text(b.text ?? '', style: T.small.copyWith(color: K.text)),
              ]),
            ),
          ]),
        );
      case 'signs':
        return Padding(
          padding: const EdgeInsets.only(bottom: S.lg),
          child: Wrap(
            spacing: S.md,
            runSpacing: S.md,
            children: [
              for (final id in b.items)
                if (s.content.sign(id) case final sg?) SignTile(sign: sg),
            ],
          ),
        );
      default:
        return Padding(
          padding: const EdgeInsets.only(bottom: S.lg),
          child: Text(b.text ?? '', style: T.body),
        );
    }
  }
}
