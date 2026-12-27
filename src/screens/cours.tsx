// Onglet Cours : accueil, séries par thème, cours de théorie, panneaux, erreurs, statistiques.
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { C, F, R, S } from '../theme';
import { useNav } from '../nav';
import { useApp } from '../state';
import { APP, EXAMEN } from '../config';
import { QUESTIONS } from '../data/questions';
import { THEMES } from '../data/themes';
import { CHAPTERS, ALL_LESSONS } from '../data/lessons';
import { SIGN_CATEGORIES, signById, type Sign } from '../data/signs';
import { formatDuree, mistakes, readiness, streak, themeStats } from '../logic/quiz.ts';
import { Badge, Button, Card, Chip, Empty, IconBox, ProgressBar, Row, Screen, Section } from '../components/ui';
import { Icon } from '../components/Icon';
import { SignView } from '../components/Sign';
import { PromoCarousel } from './promo';

export function CoursHome() {
  const nav = useNav();
  const { progress, profil } = useApp();
  const errs = mistakes(QUESTIONS, progress).length;
  const jours = streak(progress.days);
  const lastExam = progress.exams[progress.exams.length - 1];
  const vues = Object.keys(progress.answers).length;

  return (
    <Screen
      title={profil ? `Bonjour ${profil.prenom}` : 'Cours'}
      subtitle={APP.slogan}
      right={jours > 0 ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.card, paddingHorizontal: 10, height: 34, borderRadius: 17 }}><Icon name="ilFire" size={18} /><Text style={{ color: C.text, fontWeight: '800' }}>{jours}</Text></View> : null}>
      <View style={{ marginTop: -S.lg }}><PromoCarousel /></View>

      <Section title="Quiz et entraînement" />
      <Row illus="ilStopwatch" title="Examen blanc" subtitle={lastExam ? `Dernier résultat : ${lastExam.score}/${lastExam.total}` : `${EXAMEN.questions} questions en ${EXAMEN.dureeMinutes} minutes, comme le jour J`} onPress={() => nav.push({ name: 'Quiz', mode: 'exam' })} />
      <Row illus="ilClipboard" title="Séries de quiz" subtitle={`Entraînez-vous par thème ou sur ${EXAMEN.questions} questions.`} onPress={() => nav.push({ name: 'Series' })} />
      <Row illus="ilOpenBook" title="Cours de théorie" subtitle={`${ALL_LESSONS.length} leçons courtes, avec exemples`} onPress={() => nav.push({ name: 'Theorie' })} />
      <Row illus="ilWarning" title="Panneaux de signalisation" subtitle="Les panneaux par catégorie, et un quiz pour les reconnaître" onPress={() => nav.push({ name: 'Panneaux' })} />
      <Row illus="ilTarget" title="Mes erreurs" subtitle={errs ? `${errs} question${errs > 1 ? 's' : ''} à revoir` : 'Rien à revoir pour l\'instant'} onPress={() => nav.push({ name: 'Erreurs' })} right={errs ? <Badge label={String(errs)} tone="ko" /> : undefined} />
      <Row illus="ilChart" title="Mes statistiques" subtitle={`${vues} question${vues > 1 ? 's' : ''} vue${vues > 1 ? 's' : ''} sur ${QUESTIONS.length}`} onPress={() => nav.push({ name: 'Stats' })} />
    </Screen>
  );
}

export function Series() {
  const nav = useNav();
  const { progress } = useApp();
  return (
    <Screen title="Séries de quiz" back>
      <Row icon="timer" title="Examen blanc" subtitle={`${EXAMEN.questions} questions, ${EXAMEN.reussite} bonnes réponses pour réussir, ${EXAMEN.dureeMinutes} minutes`} onPress={() => nav.push({ name: 'Quiz', mode: 'exam' })} />
      <Section title="Par thème" />
      {THEMES.map((t) => {
        const s = themeStats(QUESTIONS, progress, t.id);
        return (
          <Row key={t.id} icon={t.icon} title={t.titre} onPress={() => nav.push({ name: 'Quiz', mode: 'theme', theme: t.id })}
            right={<Text style={{ color: s.mastered === s.total && s.total ? C.ok : C.muted, fontWeight: '700' }}>{s.mastered}/{s.total}</Text>} />
        );
      })}
    </Screen>
  );
}

export function Erreurs() {
  const nav = useNav();
  const { progress } = useApp();
  const list = mistakes(QUESTIONS, progress);
  return (
    <Screen title="Mes erreurs" back>
      {list.length === 0 ? (
        <Empty illus="ilParty" title="Aucune erreur à revoir" text="Les questions ratées apparaîtront ici. Réussissez-les pour les retirer de la liste." />
      ) : (
        <>
          <Button label={`Revoir les ${list.length} questions`} icon="refresh" onPress={() => nav.push({ name: 'Quiz', mode: 'erreurs' })} />
          <View style={{ height: S.lg }} />
          {list.map((q) => (
            <Card key={q.id} style={{ marginBottom: S.sm }}>
              <Text style={F.h3}>{q.q}</Text>
              <Text style={[F.small, { color: C.ok, marginTop: 6 }]}>Bonne réponse : {q.good.map((g) => q.choices[g]).join(' ; ')}</Text>
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}

export function Theorie() {
  const nav = useNav();
  const { progress } = useApp();
  return (
    <Screen title="Cours de théorie" back>
      {CHAPTERS.map((c) => {
        const done = c.lessons.filter((l) => progress.lessonsDone[l.id]).length;
        return (
          <Row key={c.id} icon={c.icon} title={c.titre} subtitle={`${c.lessons.length} leçons${done ? ` · ${done} terminée${done > 1 ? 's' : ''}` : ''}`}
            tone={done === c.lessons.length ? 'ok' : undefined} onPress={() => nav.push({ name: 'Chapitre', id: c.id })} />
        );
      })}
    </Screen>
  );
}

export function Chapitre({ id }: { id: string }) {
  const nav = useNav();
  const { progress } = useApp();
  const c = CHAPTERS.find((x) => x.id === id);
  if (!c) return <Screen title="Chapitre" back><Text style={F.body}>Chapitre introuvable.</Text></Screen>;
  return (
    <Screen title={c.titre} back>
      {c.lessons.map((l, i) => (
        <Row key={l.id} icon={progress.lessonsDone[l.id] ? 'check' : c.icon} tone={progress.lessonsDone[l.id] ? 'ok' : undefined}
          title={`${i + 1}. ${l.titre}`} subtitle={`${l.minutes} min de lecture`} onPress={() => nav.push({ name: 'Lecon', id: l.id })} />
      ))}
    </Screen>
  );
}

export function Lecon({ id }: { id: string }) {
  const nav = useNav();
  const { progress, markLesson } = useApp();
  const idx = ALL_LESSONS.findIndex((l) => l.id === id);
  const l = ALL_LESSONS[idx];
  if (!l) return <Screen title="Leçon" back><Text style={F.body}>Leçon introuvable.</Text></Screen>;
  const chap = CHAPTERS.find((c) => c.lessons.some((x) => x.id === id));
  const next = chap?.lessons[chap.lessons.findIndex((x) => x.id === id) + 1];
  return (
    <Screen title={chap?.titre ?? 'Leçon'} back noTabBar>
      <Text style={[F.h1, { fontSize: 24, marginBottom: S.lg }]}>{l.titre}</Text>
      {l.blocks.map((b, i) => {
        switch (b.t) {
          case 'p': return <Text key={i} style={[F.body, { marginBottom: S.lg }]}>{b.text}</Text>;
          case 'list': return (
            <Card key={i} style={{ marginBottom: S.lg, gap: S.sm }}>
              {b.items.map((it) => <View key={it} style={{ flexDirection: 'row', gap: S.sm }}><Text style={{ color: C.accent, fontWeight: '900' }}>•</Text><Text style={[F.body, { flex: 1 }]}>{it}</Text></View>)}
            </Card>
          );
          case 'tip':
          case 'warn': return (
            <View key={i} style={{ flexDirection: 'row', gap: S.md, padding: S.lg, borderRadius: R.md, marginBottom: S.lg, backgroundColor: b.t === 'tip' ? C.primarySoft : 'rgba(255,200,61,0.18)' }}>
              <Icon name={b.t === 'tip' ? 'ilBulb' : 'ilWarning'} size={24} />
              <Text style={[F.body, { flex: 1 }]}>{b.text}</Text>
            </View>
          );
          case 'signs': return (
            <View key={i} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.md, marginBottom: S.lg }}>
              {b.ids.map((sid) => { const sg = signById(sid); return sg ? <SignTile key={sid} sign={sg} /> : null; })}
            </View>
          );
        }
      })}
      <Button
        label={next ? 'Terminer et passer à la suite' : 'Terminer la leçon'}
        icon="check"
        onPress={() => { markLesson(l.id); if (next) nav.replace({ name: 'Lecon', id: next.id }); else nav.back(); }}
      />
      {progress.lessonsDone[l.id] ? <Text style={[F.small, { textAlign: 'center', marginTop: S.md, color: C.ok }]}>Leçon déjà terminée</Text> : null}
    </Screen>
  );
}

function SignTile({ sign, onPress, size = 64 }: { sign: Sign; onPress?: () => void; size?: number }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={sign.nom}
      style={({ pressed }) => [{ width: '30%', minWidth: 92, alignItems: 'center', gap: 6, paddingVertical: S.sm }, pressed && { opacity: 0.7 }]}>
      <SignView sign={sign} size={size} />
      <Text style={{ color: C.text, fontSize: 12, textAlign: 'center', fontWeight: '600' }} numberOfLines={2}>{sign.nom}</Text>
    </Pressable>
  );
}

export function Panneaux() {
  const nav = useNav();
  const [cat, setCat] = useState(SIGN_CATEGORIES[0].id);
  const [open, setOpen] = useState<Sign | null>(null);
  const c = SIGN_CATEGORIES.find((x) => x.id === cat)!;
  return (
    <Screen title="Panneaux de signalisation" back right={<Pressable onPress={() => nav.push({ name: 'Quiz', mode: 'panneaux' })} hitSlop={10}><Text style={{ color: C.accent, fontWeight: '800' }}>Quiz</Text></Pressable>}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm, paddingBottom: S.md }}>
        {SIGN_CATEGORIES.map((x) => <Chip key={x.id} label={x.titre} active={x.id === cat} onPress={() => { setCat(x.id); setOpen(null); }} />)}
      </ScrollView>
      <Text style={[F.small, { marginBottom: S.md }]}>{c.aide}</Text>
      {open ? (
        <Card style={{ alignItems: 'center', gap: S.md, marginBottom: S.lg }}>
          <SignView sign={open} size={120} />
          <Text style={[F.h2, { textAlign: 'center' }]}>{open.nom}</Text>
          <Text style={[F.body, { textAlign: 'center', color: C.muted }]}>{open.texte}</Text>
          <Button label="Fermer" variant="ghost" onPress={() => setOpen(null)} />
        </Card>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: '5%' }}>
        {c.signs.map((s) => <SignTile key={s.id} sign={s} onPress={() => setOpen(s)} />)}
      </View>
      <Button label="Tester mes connaissances" icon="flag" variant="accent" onPress={() => nav.push({ name: 'Quiz', mode: 'panneaux' })} style={{ marginTop: S.xl }} />
    </Screen>
  );
}

export function Stats() {
  const { progress } = useApp();
  const exams = progress.exams.slice(-8);
  const ready = readiness(QUESTIONS, progress);
  const vues = Object.keys(progress.answers).length;
  const reussies = Object.keys(progress.mastered).length;
  const bestTheme = useMemo(() => THEMES.map((t) => ({ t, s: themeStats(QUESTIONS, progress, t.id) })), [progress]);
  return (
    <Screen title="Mes statistiques" back>
      <View style={{ flexDirection: 'row', gap: S.sm }}>
        {[
          { v: `${ready}`, l: 'Préparation' },
          { v: `${vues}`, l: 'Vues' },
          { v: `${reussies}`, l: 'Réussies' },
        ].map((x) => (
          <Card key={x.l} style={{ flex: 1, alignItems: 'center', paddingHorizontal: S.sm }}>
            <Text style={{ color: C.accent, fontSize: 26, fontWeight: '900' }}>{x.v}</Text>
            <Text style={F.small}>{x.l}</Text>
          </Card>
        ))}
      </View>
      <Section title="Examens blancs" />
      {exams.length === 0 ? (
        <Empty illus="ilStopwatch" title="Pas encore d'examen blanc" text={`Les résultats de vos séries de ${EXAMEN.questions} questions s'afficheront ici.`} />
      ) : (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 6 }}>
            {exams.map((e, i) => {
              const ok = e.score >= EXAMEN.reussite;
              return (
                <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                  <Text style={{ color: ok ? C.ok : C.muted, fontSize: 11, fontWeight: '800' }}>{e.score}</Text>
                  <View style={{ width: '100%', height: Math.max(6, (e.score / e.total) * 90), borderRadius: 6, backgroundColor: ok ? C.ok : C.primary }} />
                </View>
              );
            })}
          </View>
          <Text style={[F.small, { marginTop: S.md }]}>Réussite à partir de {EXAMEN.reussite}/{EXAMEN.questions}. Dernier temps : {formatDuree(exams[exams.length - 1].secondes)}.</Text>
        </Card>
      )}
      <Section title="Par thème" />
      {bestTheme.map(({ t, s }) => (
        <View key={t.id} style={{ marginBottom: S.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <View style={{ flexDirection: 'row', gap: S.sm, alignItems: 'center', flex: 1 }}><IconBox name={t.icon} size={28} /><Text style={[F.body, { flex: 1 }]} numberOfLines={1}>{t.titre}</Text></View>
            <Text style={F.small}>{s.mastered}/{s.total}</Text>
          </View>
          <ProgressBar value={s.total ? s.mastered / s.total : 0} color={s.mastered === s.total && s.total ? C.ok : C.accent} />
        </View>
      ))}
    </Screen>
  );
}
