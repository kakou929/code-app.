// Déroulé d'une série : entraînement avec correction immédiate, ou examen blanc chronométré.
import '../../data/photos.dart';
import 'dart:async';
import 'package:material_ui/material_ui.dart';
import '../../services/lecture.dart';
import 'package:provider/provider.dart';
import '../../config.dart';
import '../../content.dart';
import '../../logic/quiz.dart';
import '../../models.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/sign_view.dart';
import '../../widgets/ui.dart';

enum QuizMode { theme, exam, erreurs, panneaux, niveau }

const _lettres = ['A', 'B', 'C', 'D', 'E'];

/// Quiz « reconnaître le panneau » : 10 panneaux, 3 propositions chacun.
List<Question> signQuestions(Content c, [int? seed]) {
  return [
    for (final s in shuffle(c.signs, seed).take(10))
      () {
        final cat = c.categorieDe(s);
        final pool = [...shuffle(cat.signs.where((x) => x.id != s.id).toList(), seed), ...shuffle(c.signs.where((x) => x.id != s.id).toList(), seed)];
        final autres = <String>[];
        for (final x in pool) {
          if (x.nom != s.nom && !autres.contains(x.nom)) autres.add(x.nom);
          if (autres.length == 2) break;
        }
        final choix = shuffle([s.nom, ...autres], seed);
        return Question(id: 'p-${s.id}', theme: 'route', q: 'Que signifie ce panneau ?', choices: choix, good: [choix.indexOf(s.nom)], why: s.texte, sign: s.id);
      }(),
  ];
}

class QuizScreen extends StatefulWidget {
  const QuizScreen({super.key, required this.mode, this.theme});
  final QuizMode mode;
  final String? theme;
  @override
  State<QuizScreen> createState() => _QuizScreenState();
}

class _QuizScreenState extends State<QuizScreen> {
  late final AppState app = context.read<AppState>();
  late final List<Question> list;
  int i = 0, score = 0, left = Examen.dureeMinutes * 60;
  List<int> picked = [];
  bool checked = false, done = false, finished = false;
  final rightIds = <String>[];
  final start = DateTime.now();
  final _scroll = ScrollController();
  Timer? _timer;

  bool get exam => widget.mode == QuizMode.exam;

  /// Examen blanc lu à voix haute, comme le jour de l'examen. L'élève peut couper le son.
  bool voix = true;

  void _lireQuestion() {
    if (!exam || !voix || finished || list.isEmpty) return;
    final q = list[i];
    Lecture.lire(Lecture.question(i + 1, q.q, q.choices));
  }

  @override
  void initState() {
    super.initState();
    final qs = app.questions;
    list = switch (widget.mode) {
      QuizMode.exam => buildExam(qs, Examen.questions),
      QuizMode.erreurs => shuffle(mistakes(qs, app.progress)),
      QuizMode.panneaux => signQuestions(app.content),
      QuizMode.theme => shuffle(qs.where((q) => q.theme == widget.theme).toList()),
      QuizMode.niveau => shuffle(qs).take(10).toList(),
    };
    if (exam) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _lireQuestion());
      _timer = Timer.periodic(const Duration(seconds: 1), (t) {
        if (left <= 1) {
          t.cancel();
          _finishExam(score);
        } else {
          setState(() => left--);
        }
      });
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    if (exam) Lecture.arreter();
    _scroll.dispose();
    super.dispose();
  }

  String get titre => switch (widget.mode) {
        QuizMode.exam => 'Examen blanc',
        QuizMode.erreurs => 'Mes erreurs',
        QuizMode.panneaux => 'Quiz panneaux',
        QuizMode.niveau => 'Teste ton niveau',
        QuizMode.theme => app.content.theme(widget.theme ?? '')?.titre ?? 'Série',
      };

  void _finishExam(int finalScore) {
    if (finished) return;
    finished = true;
    _timer?.cancel();
    Lecture.arreter();
    final at = DateTime.now().millisecondsSinceEpoch;
    final ids = [for (final q in list) q.id];
    app.saveExam(ExamResult(at: at, score: finalScore, total: list.length, secondes: DateTime.now().difference(start).inSeconds, ids: ids, wrong: ids.where((id) => !rightIds.contains(id)).toList()));
    remplacer(context, Resultat(examAt: at));
  }

  void _toggle(int k, bool multi) {
    if (checked) return;
    setState(() {
      if (multi) {
        picked.contains(k) ? picked.remove(k) : picked.add(k);
      } else {
        picked = [k];
      }
    });
  }

  void _top() {
    if (_scroll.hasClients) _scroll.jumpTo(0);
  }

  void _validate() {
    final q = list[i];
    final ok = q.id.startsWith('p-') ? isCorrect(q, picked) : app.answer(q, picked);
    if (ok) rightIds.add(q.id);
    final s = score + (ok ? 1 : 0);
    setState(() => score = s);
    if (exam) {
      if (i + 1 >= list.length) {
        _finishExam(s);
      } else {
        setState(() {
          i++;
          picked = [];
        });
        _top();
        _lireQuestion();
      }
    } else {
      setState(() => checked = true);
    }
  }

  void _next() {
    if (i + 1 >= list.length && !done) {
      app.saveSerie(SerieResult(at: DateTime.now().millisecondsSinceEpoch, nom: titre, type: widget.mode == QuizMode.theme ? 'serie' : widget.mode.name,
          score: score, total: list.length, secondes: DateTime.now().difference(start).inSeconds));
    }
    setState(() {
      if (i + 1 >= list.length) {
        done = true;
      } else {
        i++;
        picked = [];
        checked = false;
      }
    });
    _top();
  }

  Future<void> _quitter() async {
    if (await confirmer(context, title: "Arrêter l'examen ?", text: 'Votre examen blanc ne sera pas enregistré.', confirm: 'Arrêter', danger: true)) {
      finished = true;
      _timer?.cancel();
      if (mounted) Navigator.of(context).pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    if (list.isEmpty) {
      return CScreen(title: titre, back: true, noTabBar: true, children: const [Empty(illus: 'ilParty', title: 'Rien à revoir', text: "Vous n'avez pas d'erreur en attente.")]);
    }
    if (done) {
      final pct = score / list.length;
      return CScreen(title: titre, back: true, noTabBar: true, children: [
        CCard(
          padding: const EdgeInsets.symmetric(vertical: S.xxl, horizontal: S.lg),
          child: Column(children: [
            AppIcon(pct >= 0.8 ? 'ilTrophy' : 'ilTarget', size: 64),
            const Gap(S.md),
            Text('$score/${list.length}', style: T.h1.copyWith(fontSize: 40)),
            const Gap(S.md),
            Text(pct >= 0.8 ? 'Très bien, ce thème est presque maîtrisé.' : 'Revoyez vos erreurs puis recommencez.', textAlign: TextAlign.center, style: T.body.copyWith(color: K.muted)),
          ]),
        ),
        const Gap(S.xl),
        CButton('Recommencer', icon: 'refresh', onPressed: () => remplacer(context, QuizScreen(mode: widget.mode, theme: widget.theme))),
        const Gap(S.sm),
        CButton('Retour', variant: BtnVariant.ghost, onPressed: () => Navigator.of(context).pop()),
      ]);
    }

    final q = list[i];
    final multi = q.multi;
    final sign = q.sign == null ? null : app.content.sign(q.sign!);
    // Photo : celle ajoutée dans l'espace admin, sinon celle livrée avec l'appli.
    final photo = q.image ?? photosQuestions[q.id];
    final okNow = checked && isCorrect(q, picked);
    final rouge = left < 300;

    return PopScope(
      canPop: !exam || finished,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _quitter();
      },
      child: CScreen(
        title: titre,
        back: true,
        noTabBar: true,
        controller: _scroll,
        right: exam
            ? Row(mainAxisSize: MainAxisSize.min, children: [
                IconButton(
                  tooltip: voix ? 'Couper la voix' : 'Lire les questions à voix haute',
                  onPressed: () {
                    setState(() => voix = !voix);
                    voix ? _lireQuestion() : Lecture.arreter();
                  },
                  icon: Icon(voix ? Icons.volume_up_rounded : Icons.volume_off_rounded, color: K.primary),
                ),
                AppIcon('clock', size: 16, color: rouge ? K.ko : K.warn),
                const SizedBox(width: 4),
                Text('${left ~/ 60}:${(left % 60).toString().padLeft(2, '0')}',
                    style: TextStyle(color: rouge ? K.ko : K.warn, fontWeight: FontWeight.w800, fontFeatures: const [FontFeature.tabularFigures()])),
              ])
            : null,
        children: [
          Row(children: [
            Expanded(child: Text('Question ${i + 1} sur ${list.length}', style: T.small)),
            if (multi) const CBadge('Plusieurs réponses', tone: BadgeTone.muted),
          ]),
          const Gap(S.sm),
          CProgress((i + (checked ? 1 : 0)) / list.length),
          const Gap(S.lg),
          CCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              if (photo != null) ...[
                AspectRatio(aspectRatio: 16 / 9, child: ImageRubrique(photo, width: double.infinity, radius: R.md)),
                const Gap(S.lg),
              ],
              if (photo == null && sign == null) ...[
                BandeauIllustration(illustrationDe(q.theme), image: app.image('theme-${q.theme}'), height: 150),
                const Gap(S.lg),
              ],
              if (sign != null) ...[
                Container(
                  padding: const EdgeInsets.symmetric(vertical: S.sm),
                  decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(R.md)),
                  child: Center(child: SignView(sign, size: 130)),
                ),
                const Gap(S.lg),
              ],
              Text(q.q, style: T.h2.copyWith(fontSize: 19, height: 1.35)),
              if (exam && voix)
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton.icon(
                    onPressed: _lireQuestion,
                    icon: const Icon(Icons.replay_rounded, size: 18),
                    label: const Text('Réécouter la question', style: TextStyle(fontWeight: FontWeight.w800)),
                  ),
                ),
            ]),
          ),
          const Gap(S.lg),
          for (var k = 0; k < q.choices.length; k++) _choix(q, k, multi),
          if (checked)
            Container(
              margin: const EdgeInsets.only(top: S.sm),
              padding: const EdgeInsets.all(S.lg),
              decoration: BoxDecoration(color: okNow ? K.okSoft : K.koSoft, borderRadius: BorderRadius.circular(R.md)),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(okNow ? 'Bonne réponse' : 'Mauvaise réponse', style: T.h3.copyWith(color: okNow ? K.ok : K.ko)),
                const SizedBox(height: 6),
                Text(q.why, style: T.body),
              ]),
            ),
          const Gap(S.xl),
          if (checked)
            CButton(i + 1 >= list.length ? 'Voir mon score' : 'Question suivante', onPressed: _next)
          else
            CButton('Valider', variant: BtnVariant.accent, disabled: picked.isEmpty, onPressed: _validate),
          if (exam) ...[const Gap(S.sm), CButton("Arrêter l'examen", variant: BtnVariant.ghost, onPressed: _quitter)],
        ],
      ),
    );
  }

  Widget _choix(Question q, int k, bool multi) {
    final sel = picked.contains(k);
    final good = q.good.contains(k);
    var (bg, border, fg) = (K.card, K.line, K.text);
    if (!checked && sel) (bg, border) = (K.primarySoft, K.primary);
    if (checked && good) (bg, border) = (K.okSoft, K.ok);
    if (checked && sel && !good) (bg, border) = (K.koSoft, K.ko);
    if (checked && !sel && !good) fg = K.muted;
    return Padding(
      padding: const EdgeInsets.only(bottom: S.sm),
      child: Semantics(
        checked: sel,
        inMutuallyExclusiveGroup: !multi,
        label: q.choices[k],
        excludeSemantics: true,
        child: Material(
          color: bg,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(R.md), side: BorderSide(color: border, width: 1.5)),
          child: InkWell(
            borderRadius: BorderRadius.circular(R.md),
            onTap: () => _toggle(k, multi),
            child: Padding(
              padding: const EdgeInsets.all(S.lg),
              child: Row(children: [
                Container(
                  width: 30, height: 30, alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: sel ? (checked ? (good ? K.ok : K.ko) : K.primary) : K.card2,
                    borderRadius: BorderRadius.circular(multi ? 8 : 15),
                  ),
                  child: Text(_lettres[k], style: TextStyle(color: sel ? K.primaryInk : K.text, fontWeight: FontWeight.w900)),
                ),
                const SizedBox(width: S.md),
                Expanded(child: Text(q.choices[k], style: T.body.copyWith(color: fg))),
                if (checked && good) const AppIcon('check', size: 20, color: K.ok),
                if (checked && sel && !good) const AppIcon('close', size: 20, color: K.ko),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}

class Resultat extends StatefulWidget {
  const Resultat({super.key, required this.examAt});
  final int examAt;
  @override
  State<Resultat> createState() => _ResultatState();
}

class _ResultatState extends State<Resultat> {
  bool erreursSeules = true;

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final r = app.progress.exams.where((e) => e.at == widget.examAt).firstOrNull;
    if (r == null) return const CScreen(title: 'Résultat', back: true, noTabBar: true, children: [Text('Résultat introuvable.', style: T.body)]);
    final ok = r.score >= Examen.reussite;
    final manque = Examen.reussite - r.score;
    final qs = [for (final id in r.ids) ?app.content.question(id)];
    final shown = erreursSeules ? qs.where((q) => r.wrong.contains(q.id)).toList() : qs;
    return CScreen(title: "Résultat de l'examen blanc", back: true, noTabBar: true, children: [
      CCard(
        color: ok ? K.okSoft : K.card,
        padding: const EdgeInsets.symmetric(vertical: S.xxl, horizontal: S.lg),
        child: Column(children: [
          AppIcon(ok ? 'ilTrophy' : 'ilTarget', size: 64),
          const Gap(S.sm),
          Text('${r.score}/${r.total}', style: T.h1.copyWith(fontSize: 44)),
          const Gap(S.sm),
          Text(ok ? 'Examen réussi' : 'Encore $manque bonne${manque > 1 ? 's' : ''} réponse${manque > 1 ? 's' : ''} pour réussir',
              textAlign: TextAlign.center, style: T.h3.copyWith(color: ok ? K.ok : K.warn)),
          const Gap(S.sm),
          Text('Temps : ${formatDuree(r.secondes)}', style: T.small),
        ]),
      ),
      const Gap(S.xl),
      Row(children: [
        Expanded(child: CButton('Refaire', icon: 'refresh', onPressed: () => remplacer(context, const QuizScreen(mode: QuizMode.exam)))),
        const SizedBox(width: S.sm),
        Expanded(child: CButton('Accueil', variant: BtnVariant.ghost, onPressed: shell.accueil)),
      ]),
      const Gap(S.xl),
      Wrap(spacing: S.sm, children: [
        CChip('Erreurs (${r.wrong.length})', active: erreursSeules, onTap: () => setState(() => erreursSeules = true)),
        CChip('Toutes (${qs.length})', active: !erreursSeules, onTap: () => setState(() => erreursSeules = false)),
      ]),
      const Gap(S.md),
      for (final q in shown)
        Builder(builder: (_) {
          final a = app.progress.answers[q.id];
          final bad = r.wrong.contains(q.id);
          return CCard(
            margin: const EdgeInsets.only(bottom: S.sm),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                AppIcon(bad ? 'close' : 'check', size: 20, color: bad ? K.ko : K.ok),
                const SizedBox(width: S.sm),
                Expanded(child: Text(q.q, style: T.h3)),
              ]),
              const SizedBox(height: 6),
              if (bad && a != null)
                Text('Votre réponse : ${a.picked.isEmpty ? 'aucune' : a.picked.map((k) => q.choices[k]).join(' ; ')}', style: T.small.copyWith(color: K.ko)),
              Text('Bonne réponse : ${q.good.map((k) => q.choices[k]).join(' ; ')}', style: T.small.copyWith(color: K.ok)),
              const SizedBox(height: 4),
              Text(q.why, style: T.small),
            ]),
          );
        }),
    ]);
  }
}
