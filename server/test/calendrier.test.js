// Calendrier : visite médicale → code (+14 j) → conduite (+10 j), programme quotidien et alertes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createStore } from '../src/store.js';
import { tickCalendrier, etatCalendrier } from '../src/calendrier.js';
import { hashPassword } from '../src/auth.js';

const SECRET = 'z'.repeat(40);
async function prep(jourFixe) {
  const dir = await mkdtemp(path.join(tmpdir(), 'code-cal-'));
  const store = await createStore({ file: path.join(dir, 'db.json'), demo: true });
  let maintenant = `${jourFixe}T08:00:00.000Z`;
  const now = () => maintenant;
  await store.update((d) => d.utilisateurs.push({ id: 'adm', role: 'admin', prenom: 'A', nom: 'D', telephone: '0101010101', motDePasse: hashPassword('Admin-essai-2027'), actif: true, creeLe: now() }));
  const app = createApp({ store, jwtSecret: SECRET, now });
  const ins = await request(app).post('/api/auth/inscription').send({ prenom: 'Awa', nom: 'Koné', telephone: '0708080811', motDePasse: 'Bonne-route-2027' });
  const auth = { Authorization: `Bearer ${ins.body.jeton}` };
  const adm = await request(app).post('/api/auth/connexion').send({ telephone: '0101010101', motDePasse: 'Admin-essai-2027' });
  return { app, store, auth, admin: { Authorization: `Bearer ${adm.body.jeton}` }, avancer: (j) => { maintenant = `${j}T08:00:00.000Z`; }, now };
}

test('mot de bienvenue après inscription', async () => {
  const { app, auth } = await prep('2027-01-05');
  const n = await request(app).get('/api/moi/notifications').set(auth);
  assert.match(n.body[0].titre, /Bienvenue sur Mondial Code, Awa/);
});

test('date de visite : code 14 jours après, conduite 10 jours après, notification et alerte admin', async () => {
  const { app, auth, admin } = await prep('2027-01-05');
  const r = await request(app).put('/api/moi/calendrier').set(auth).send({ visite: '2027-01-05' });
  assert.equal(r.status, 200);
  assert.equal(r.body.code, '2027-01-19');
  assert.equal(r.body.conduite, '2027-01-29');
  assert.equal(r.body.phase, 'code');
  assert.equal(r.body.jour, 1);
  assert.equal(r.body.joursAvantCode, 14);
  const n = await request(app).get('/api/moi/notifications').set(auth);
  assert.ok(n.body.some((x) => x.titre === 'Tes dates sont à jour' && x.message.includes('code le 19/01/2027')));
  const al = await request(app).get('/api/gestion/alertes').set(admin);
  assert.match(al.body[0].message, /renseignées par l'élève/);
  assert.equal((await request(app).get('/api/gestion/resume').set(admin)).body.alertesNonLues, 1);
  // L'élève corrige la date du code : la conduite suit (+10 j).
  const r2 = await request(app).put('/api/moi/calendrier').set(auth).send({ code: '2027-01-21' });
  assert.equal(r2.body.conduite, '2027-01-31');
  // Données invalides refusées.
  assert.equal((await request(app).put('/api/moi/calendrier').set(auth).send({ visite: '05/01/2027' })).status, 400);
});

test('programme quotidien une fois par jour, jour du code et de la conduite signalés à l\'équipe', async () => {
  const { app, store, auth, admin, avancer, now } = await prep('2027-01-05');
  await request(app).put('/api/moi/calendrier').set(auth).send({ visite: '2027-01-05' });
  assert.equal(await tickCalendrier(store, now), 1);
  assert.equal(await tickCalendrier(store, now), 0, 'pas deux fois le même jour');
  let n = (await request(app).get('/api/moi/notifications').set(auth)).body;
  assert.ok(n.some((x) => x.titre === 'Jour 1 sur 14 avant le code' && x.message.includes('15 panneaux')));
  avancer('2027-01-19');
  await tickCalendrier(store, now);
  n = (await request(app).get('/api/moi/notifications').set(auth)).body;
  assert.ok(n.some((x) => x.titre === "C'est le jour du code"));
  avancer('2027-01-20');
  await tickCalendrier(store, now);
  n = (await request(app).get('/api/moi/notifications').set(auth)).body;
  assert.ok(n.some((x) => x.titre === 'Jour 2 sur 10 avant la conduite'));
  avancer('2027-01-29');
  await tickCalendrier(store, now);
  const al = (await request(app).get('/api/gestion/alertes').set(admin)).body;
  assert.ok(al.some((x) => x.type === 'jour-code'));
  assert.ok(al.some((x) => x.type === 'jour-conduite'));
  const cal = (await request(app).get('/api/gestion/calendrier').set(admin)).body;
  assert.equal(cal[0].phase, 'jour-conduite');
  // L'équipe peut corriger les dates.
  const m = await request(app).put(`/api/gestion/calendrier/${cal[0].eleveId}`).set(admin).send({ conduite: '2027-02-02' });
  assert.equal(m.body.conduite, '2027-02-02');
});

test('état du calendrier', () => {
  const c = { visite: '2027-01-05', code: '2027-01-19', conduite: '2027-01-29' };
  assert.equal(etatCalendrier(c, '2027-01-18').jour, 14);
  assert.equal(etatCalendrier(c, '2027-01-04').phase, null);
  assert.equal(etatCalendrier(c, '2027-01-28').jour, 10);
  assert.equal(etatCalendrier(c, '2027-02-10').phase, null);
});
