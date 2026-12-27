// Déroulé d'une série : entraînement avec correction immédiate, ou examen blanc chronométré.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { C, F, R, S } from '../theme';
import { useNav } from '../nav';
import { useApp } from '../state';
import { EXAMEN } from '../config';
import { QUESTIONS } from '../data/questions';
import { THEMES } from '../data/themes';
import { ALL_SIGNS, signById, SIGN_CATEGORIES } from '../data/signs';
import { buildExam, formatDuree, isCorrect, mistakes, shuffle } from '../logic/quiz.ts';
import type { Question } from '../logic/types.ts';
import { Badge, Button, Card, Dialog, Empty, ProgressBar, Screen } from '../components/ui';
import { Icon } from '../components/Icon';
import { SignView } from '../components/Sign';

type Mode = 'theme' | 'exam' | 'erreurs' | 'panneaux';
const LETTRES = ['A', 'B', 'C', 'D', 'E'];

/** Quiz « reconnaître le panneau » : 10 panneaux, 3 propositions chacun. */
function signQuestions(): Question[] {
  return shuffle(ALL_SIGNS).slice(0, 10).map((s) => {
    const cat = SIGN_CATEGORIES.find((c) => c.signs.includes(s))!;
    const pool = shuffle([...cat.signs.filter((x) => x.id !== s.id), ...shuffle(ALL_SIGNS.filter((x) => x.id !== s.id))]);
    const others = [...new Set(pool.map((x) => x.nom))].filter((n) => n !== s.nom).slice(0, 2);
    const choices = shuffle([s.nom, ...others]);
    return { id: `p-${s.id}`, theme: 'route', q: 'Que signifie ce panneau ?', choices, good: [choices.indexOf(s.nom)], why: s.texte, sign: s.id };
  });
}

export function Quiz({ mode, theme }: { mode: Mode; theme?: string }) {
  const nav = useNav();
  const { answer, saveExam, progress } = useApp();
  const exam = mode === 'exam';

  const [list] = useState<Question[]>(() => {
    if (exam) return buildExam(QUESTIONS, EXAMEN.questions);
    if (mode === 'erreurs') return shuffle(mistakes(QUESTIONS, progress));
    if (mode === 'panneaux') return signQuestions();
    return shuffle(QUESTIONS.filter((q) => q.theme === theme));
  });
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [quit, setQuit] = useState(false);
  const [left, setLeft] = useState(EXAMEN.dureeMinutes * 60);
  const start = useRef(Date.now());
  const rightIds = useRef<string[]>([]);
  const finished = useRef(false);

  const titre = exam ? 'Examen blanc' : mode === 'erreurs' ? 'Mes erreurs' : mode === 'panneaux' ? 'Quiz panneaux' : THEMES.find((t) => t.id === theme)?.titre ?? 'Série';
  const q = list[i];

  const finishExam = (finalScore: number) => {
    if (finished.current) return;
    finished.current = true;
    const at = Date.now();
    saveExam({ at, score: finalScore, total: list.length, secondes: Math.round((at - start.current) / 1000), ids: list.map((x) => x.id), wrong: list.map((x) => x.id).filter((id) => !rightIds.current.includes(id)) });
    nav.replace({ name: 'Resultat', examAt: at });
  };
  const finishRef = useRef(finishExam);
  finishRef.current = finishExam;
  const scoreRef = useRef(score);
  scoreRef.current = score;

  useEffect(() => {
    if (!exam) return;
    const t = setInterval(() => setLeft((s) => {
      if (s <= 1) { clearInterval(t); setTimeout(() => finishRef.current(scoreRef.current), 0); return 0; }
      return s - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [exam]);

  const multi = useMemo(() => (q ? q.good.length > 1 : false), [q]);

  if (!list.length) {
    return (
      <Screen title={titre} back noTabBar>
        <Empty illus="ilParty" title="Rien à revoir" text="Vous n'avez pas d'erreur en attente." />
      </Screen>
    );
  }

  if (done) {
    const pct = score / list.length;
    return (
      <Screen title={titre} back noTabBar>
        <Card style={{ alignItems: 'center', gap: S.md, paddingVertical: S.xxl }}>
          <Icon name={pct >= 0.8 ? 'ilTrophy' : 'ilTarget'} size={64} />
          <Text style={[F.h1, { fontSize: 40 }]}>{score}/{list.length}</Text>
          <Text style={[F.body, { color: C.muted, textAlign: 'center' }]}>{pct >= 0.8 ? 'Très bien, ce thème est presque maîtrisé.' : 'Revoyez vos erreurs puis recommencez.'}</Text>
        </Card>
        <View style={{ gap: S.sm, marginTop: S.xl }}>
          <Button label="Recommencer" icon="refresh" onPress={() => nav.replace({ name: 'Quiz', mode, theme })} />
          <Button label="Retour" variant="ghost" onPress={nav.back} />
        </View>
      </Screen>
    );
  }

  const toggle = (k: number) => {
    if (checked) return;
    if (multi) setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
    else setPicked([k]);
  };

  const validate = () => {
    const ok = q.id.startsWith('p-') ? isCorrect(q, picked) : answer(q, picked);
    if (ok) rightIds.current.push(q.id);
    const s = score + (ok ? 1 : 0);
    setScore(s);
    if (exam) {
      if (i + 1 >= list.length) finishExam(s);
      else { setI(i + 1); setPicked([]); }
    } else setChecked(true);
  };

  const next = () => {
    if (i + 1 >= list.length) setDone(true);
    else { setI(i + 1); setPicked([]); setChecked(false); }
  };

  const sign = q.sign ? signById(q.sign) : undefined;
  const okNow = checked && isCorrect(q, picked);

  return (
    <Screen
      title={titre}
      back
      noTabBar
      right={exam ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name="clock" size={16} color={left < 300 ? C.ko : C.accent} /><Text style={{ color: left < 300 ? C.ko : C.accent, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</Text></View> : undefined}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: S.sm }}>
        <Text style={F.small}>Question {i + 1} sur {list.length}</Text>
        {multi ? <Badge label="Plusieurs réponses" tone="muted" /> : null}
      </View>
      <ProgressBar value={(i + (checked ? 1 : 0)) / list.length} />

      <Card style={{ marginTop: S.lg, gap: S.lg }}>
        {sign ? <View style={{ alignItems: 'center', paddingVertical: S.sm, backgroundColor: '#EEF1FF', borderRadius: R.md }}><SignView sign={sign} size={130} /></View> : null}
        <Text style={[F.h2, { fontSize: 19, lineHeight: 26 }]}>{q.q}</Text>
      </Card>

      <View style={{ gap: S.sm, marginTop: S.lg }}>
        {q.choices.map((c, k) => {
          const sel = picked.includes(k);
          const good = q.good.includes(k);
          let bg: string = C.card, border: string = C.line, fg: string = C.text;
          if (!checked && sel) { bg = C.primarySoft; border = C.primary; }
          if (checked && good) { bg = C.okSoft; border = C.ok; }
          if (checked && sel && !good) { bg = C.koSoft; border = C.ko; }
          if (checked && !sel && !good) fg = C.muted;
          return (
            <Pressable key={k} onPress={() => toggle(k)} accessibilityRole={multi ? 'checkbox' : 'radio'} accessibilityState={{ checked: sel }}
              style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.lg, borderRadius: R.md, borderWidth: 1.5, backgroundColor: bg, borderColor: border }, pressed && !checked && { opacity: 0.8 }]}>
              <View style={{ width: 30, height: 30, borderRadius: multi ? 8 : 15, alignItems: 'center', justifyContent: 'center', backgroundColor: sel ? (checked ? (good ? C.ok : C.ko) : C.primary) : C.card2 }}>
                <Text style={{ color: sel ? C.primaryInk : C.text, fontWeight: '900' }}>{LETTRES[k]}</Text>
              </View>
              <Text style={[F.body, { flex: 1, color: fg }]}>{c}</Text>
              {checked && good ? <Icon name="check" size={20} color={C.ok} /> : null}
              {checked && sel && !good ? <Icon name="close" size={20} color={C.ko} /> : null}
            </Pressable>
          );
        })}
      </View>

      {checked ? (
        <View style={{ marginTop: S.lg, padding: S.lg, borderRadius: R.md, backgroundColor: okNow ? C.okSoft : C.koSoft, gap: 6 }}>
          <Text style={[F.h3, { color: okNow ? C.ok : C.ko }]}>{okNow ? 'Bonne réponse' : 'Mauvaise réponse'}</Text>
          <Text style={F.body}>{q.why}</Text>
        </View>
      ) : null}

      <View style={{ marginTop: S.xl, gap: S.sm }}>
        {checked
          ? <Button label={i + 1 >= list.length ? 'Voir mon score' : 'Question suivante'} onPress={next} />
          : <Button label="Valider" variant="accent" disabled={!picked.length} onPress={validate} />}
        {exam ? <Button label="Arrêter l'examen" variant="ghost" onPress={() => setQuit(true)} /> : null}
      </View>

      <Dialog visible={quit} title="Arrêter l'examen ?" text="Votre examen blanc ne sera pas enregistré." confirm="Arrêter" danger
        onClose={() => setQuit(false)} onConfirm={() => { setQuit(false); finished.current = true; nav.back(); }} />
    </Screen>
  );
}

export function Resultat({ examAt }: { examAt: number }) {
  const nav = useNav();
  const { progress } = useApp();
  const r = progress.exams.find((e) => e.at === examAt);
  const [voir, setVoir] = useState<'erreurs' | 'tout'>('erreurs');
  if (!r) return <Screen title="Résultat" back noTabBar><Text style={F.body}>Résultat introuvable.</Text></Screen>;
  const ok = r.score >= EXAMEN.reussite;
  const qs = r.ids.map((id) => QUESTIONS.find((q) => q.id === id)).filter((q): q is Question => !!q);
  const shown = voir === 'erreurs' ? qs.filter((q) => r.wrong.includes(q.id)) : qs;
  return (
    <Screen title="Résultat de l'examen blanc" back noTabBar>
      <Card style={{ alignItems: 'center', gap: S.sm, paddingVertical: S.xxl, backgroundColor: ok ? C.okSoft : C.card }}>
        <Icon name={ok ? 'ilTrophy' : 'ilTarget'} size={64} />
        <Text style={[F.h1, { fontSize: 44 }]}>{r.score}/{r.total}</Text>
        <Text style={[F.h3, { color: ok ? C.ok : C.warn }]}>{ok ? 'Examen réussi' : `Encore ${EXAMEN.reussite - r.score} bonne${EXAMEN.reussite - r.score > 1 ? 's' : ''} réponse${EXAMEN.reussite - r.score > 1 ? 's' : ''} pour réussir`}</Text>
        <Text style={F.small}>Temps : {formatDuree(r.secondes)}</Text>
      </Card>
      <View style={{ flexDirection: 'row', gap: S.sm, marginTop: S.xl }}>
        <Button label="Refaire" icon="refresh" onPress={() => nav.replace({ name: 'Quiz', mode: 'exam' })} style={{ flex: 1 }} />
        <Button label="Accueil" variant="ghost" onPress={nav.popToRoot} style={{ flex: 1 }} />
      </View>
      <View style={{ flexDirection: 'row', gap: S.sm, marginTop: S.xl, marginBottom: S.md }}>
        <Pressable onPress={() => setVoir('erreurs')}><Badge label={`Erreurs (${r.wrong.length})`} tone={voir === 'erreurs' ? 'accent' : 'muted'} /></Pressable>
        <Pressable onPress={() => setVoir('tout')}><Badge label={`Toutes (${qs.length})`} tone={voir === 'tout' ? 'accent' : 'muted'} /></Pressable>
      </View>
      {shown.map((q) => {
        const a = progress.answers[q.id];
        const bad = r.wrong.includes(q.id);
        return (
          <Card key={q.id} style={{ marginBottom: S.sm, gap: 6 }}>
            <View style={{ flexDirection: 'row', gap: S.sm }}>
              <Icon name={bad ? 'close' : 'check'} size={20} color={bad ? C.ko : C.ok} />
              <Text style={[F.h3, { flex: 1 }]}>{q.q}</Text>
            </View>
            {bad && a ? <Text style={[F.small, { color: C.ko }]}>Votre réponse : {a.picked.map((k) => q.choices[k]).join(' ; ') || 'aucune'}</Text> : null}
            <Text style={[F.small, { color: C.ok }]}>Bonne réponse : {q.good.map((k) => q.choices[k]).join(' ; ')}</Text>
            <Text style={F.small}>{q.why}</Text>
          </Card>
        );
      })}
    </Screen>
  );
}
