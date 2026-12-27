import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS } from '../src/data/questions.ts';
import { ALL_SIGNS, signById } from '../src/data/signs.ts';
import { CHAPTERS } from '../src/data/lessons.ts';
import { AUTO_ECOLES } from '../src/data/partners.ts';
import { buildExam, daysUntil, emptyProgress, isCorrect, mistakes, readiness, recordAnswer, recordExam, streak, dayKey } from '../src/logic/quiz.ts';

const THEMES = ['circulation', 'conducteur', 'route', 'usagers', 'divers', 'secours', 'vehicule', 'mecanique', 'securite', 'environnement'];

test('banque de questions cohérente', () => {
  const ids = new Set<string>();
  for (const q of QUESTIONS) {
    assert.ok(!ids.has(q.id), `id en double : ${q.id}`);
    ids.add(q.id);
    assert.ok(THEMES.includes(q.theme), `thème inconnu : ${q.id}`);
    assert.ok(q.choices.length >= 2 && q.choices.length <= 4, `choix : ${q.id}`);
    assert.ok(q.good.length >= 1, `pas de bonne réponse : ${q.id}`);
    for (const g of q.good) assert.ok(g >= 0 && g < q.choices.length, `index hors limites : ${q.id}`);
    assert.ok(q.why.length > 10, `explication manquante : ${q.id}`);
    if (q.sign) assert.ok(signById(q.sign), `panneau inconnu : ${q.id} → ${q.sign}`);
    if (/ce panneau/i.test(q.q)) assert.ok(q.sign, `panneau attendu : ${q.id}`);
  }
  assert.ok(QUESTIONS.length >= 80);
  for (const t of THEMES) assert.ok(QUESTIONS.filter((q) => q.theme === t).length >= 6, `thème trop maigre : ${t}`);
});

test('pas de code français : ni euro ni €', () => {
  const all = JSON.stringify({ QUESTIONS, CHAPTERS, AUTO_ECOLES });
  assert.ok(!/€|euro/i.test(all));
});

test('les leçons citent des panneaux existants', () => {
  for (const c of CHAPTERS) for (const l of c.lessons) for (const b of l.blocks) if (b.t === 'signs') for (const id of b.ids) assert.ok(signById(id), `${l.id} → ${id}`);
  assert.equal(new Set(ALL_SIGNS.map((s) => s.id)).size, ALL_SIGNS.length);
});

test('offres : prix en FCFA entiers, aucun numéro de téléphone inventé', () => {
  for (const a of AUTO_ECOLES) {
    assert.equal(a.telephone, '');
    for (const o of a.offres) {
      assert.ok(Number.isInteger(o.prix) && o.prix > 0);
      if (o.prixAvant) assert.ok(o.prixAvant > o.prix);
    }
  }
});

test('examen blanc : 40 questions uniques, tous les thèmes', () => {
  const e = buildExam(QUESTIONS, 40, 42);
  assert.equal(e.length, 40);
  assert.equal(new Set(e.map((q) => q.id)).size, 40);
  for (const t of THEMES) assert.ok(e.some((q) => q.theme === t), `thème absent : ${t}`);
  assert.deepEqual(buildExam(QUESTIONS, 40, 7).map((q) => q.id), buildExam(QUESTIONS, 40, 7).map((q) => q.id));
});

test('correction des réponses multiples', () => {
  const q = { id: 'x', theme: 'route' as const, q: '?', choices: ['a', 'b', 'c'], good: [0, 2], why: '..........' };
  assert.equal(isCorrect(q, [2, 0]), true);
  assert.equal(isCorrect(q, [0]), false);
  assert.equal(isCorrect(q, [0, 1, 2]), false);
});

test('progression, erreurs et niveau de préparation', () => {
  let p = emptyProgress();
  const q = QUESTIONS[0];
  const wrongPick = [q.choices.findIndex((_, i) => !q.good.includes(i))];
  p = recordAnswer(p, q, wrongPick);
  assert.equal(mistakes(QUESTIONS, p).length, 1);
  p = recordAnswer(p, q, q.good);
  assert.equal(mistakes(QUESTIONS, p).length, 0);
  assert.ok(readiness(QUESTIONS, p) <= 40);
  p = recordExam(p, { at: 1, score: 40, total: 40, secondes: 600, ids: [], wrong: [] });
  assert.ok(readiness(QUESTIONS, p) >= 60);
});

test('série de jours et compte à rebours', () => {
  const now = new Date(2026, 11, 26, 12).getTime();
  const d = (n: number) => dayKey(now - n * 86400000);
  assert.equal(streak([d(0), d(1), d(2)], now), 3);
  assert.equal(streak([d(1), d(2)], now), 2);
  assert.equal(streak([d(3)], now), 0);
  assert.equal(daysUntil('2027-01-05', now), 10);
  assert.equal(daysUntil(undefined, now), null);
});
