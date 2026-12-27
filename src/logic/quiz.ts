// Logique pure de l'entraînement : sans React, testée par tests/quiz.test.ts.
import type { Answer, ExamResult, Progress, Question, ThemeId } from './types.ts';

export const emptyProgress = (): Progress => ({ answers: {}, mastered: {}, exams: [], lessonsDone: {}, days: [] });

export function isCorrect(q: Question, picked: number[]): boolean {
  if (picked.length !== q.good.length) return false;
  const a = [...picked].sort();
  const b = [...q.good].sort();
  return a.every((v, i) => v === b[i]);
}

/** Mélange déterministe si une graine est donnée (utile aux tests), sinon aléatoire. */
export function shuffle<T>(list: T[], seed?: number): T[] {
  const a = [...list];
  let s = seed ?? Math.floor(Math.random() * 2 ** 31);
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Tire une série d'examen blanc : on répartit les questions entre les thèmes,
 * puis on complète au hasard, sans doublon.
 */
export function buildExam(bank: Question[], count: number, seed?: number): Question[] {
  const byTheme = new Map<ThemeId, Question[]>();
  for (const q of shuffle(bank, seed)) {
    const l = byTheme.get(q.theme) ?? [];
    l.push(q);
    byTheme.set(q.theme, l);
  }
  const picked: Question[] = [];
  const lists = [...byTheme.values()];
  let round = 0;
  while (picked.length < Math.min(count, bank.length)) {
    let added = false;
    for (const l of lists) {
      if (round < l.length && picked.length < count) {
        picked.push(l[round]);
        added = true;
      }
    }
    if (!added) break;
    round++;
  }
  return shuffle(picked, seed === undefined ? undefined : seed + 1);
}

export function themeStats(bank: Question[], p: Progress, theme: ThemeId) {
  const qs = bank.filter((q) => q.theme === theme);
  const done = qs.filter((q) => p.answers[q.id]).length;
  const mastered = qs.filter((q) => p.mastered[q.id]).length;
  return { total: qs.length, done, mastered };
}

/** Questions dont la dernière réponse était fausse. */
export function mistakes(bank: Question[], p: Progress): Question[] {
  return bank.filter((q) => p.answers[q.id] && !p.answers[q.id].ok);
}

export function recordAnswer(p: Progress, q: Question, picked: number[], now = Date.now()): Progress {
  const ok = isCorrect(q, picked);
  const a: Answer = { id: q.id, picked, ok, at: now };
  const day = dayKey(now);
  return {
    ...p,
    answers: { ...p.answers, [q.id]: a },
    mastered: ok ? { ...p.mastered, [q.id]: true } : p.mastered,
    days: p.days.includes(day) ? p.days : [...p.days, day].slice(-120),
  };
}

export function recordExam(p: Progress, r: ExamResult): Progress {
  return { ...p, exams: [...p.exams, r].slice(-50) };
}

/**
 * Niveau de préparation (0 à 100), à la manière d'Ornikar :
 * 40 % pour la part des questions réussies, 60 % pour la moyenne des 3 derniers examens blancs.
 * Sans examen blanc, on plafonne à 40.
 */
export function readiness(bank: Question[], p: Progress): number {
  const coverage = bank.length ? Object.keys(p.mastered).filter((id) => bank.some((q) => q.id === id)).length / bank.length : 0;
  const last = p.exams.slice(-3);
  if (!last.length) return Math.round(coverage * 40);
  const avg = last.reduce((s, e) => s + e.score / e.total, 0) / last.length;
  return Math.round(100 * (0.4 * coverage + 0.6 * avg));
}

export function readinessLabel(n: number): string {
  if (n >= 85) return 'Prêt pour l\'examen';
  if (n >= 65) return 'Presque prêt';
  if (n >= 35) return 'En bonne voie';
  return 'On démarre';
}

export function dayKey(t: number): string {
  const d = new Date(t);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const j = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${j}`;
}

/** Nombre de jours consécutifs d'entraînement jusqu'à aujourd'hui (ou hier). */
export function streak(days: string[], now = Date.now()): number {
  const set = new Set(days);
  let n = 0;
  let t = now;
  if (!set.has(dayKey(t))) t -= 86400000;
  while (set.has(dayKey(t))) {
    n++;
    t -= 86400000;
  }
  return n;
}

export function daysUntil(dateIso: string | undefined, now = Date.now()): number | null {
  if (!dateIso) return null;
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return null;
  const target = new Date(y, m - 1, d).getTime();
  const today = new Date(new Date(now).getFullYear(), new Date(now).getMonth(), new Date(now).getDate()).getTime();
  return Math.round((target - today) / 86400000);
}

export function formatDuree(s: number): string {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m} min ${String(r).padStart(2, '0')} s`;
}
