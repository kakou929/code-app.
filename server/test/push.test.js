// Alertes immédiates Firebase : appareils de l'élève, envoi des nouveaux messages et notifications.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createStore } from '../src/store.js';
import { reglagesPush } from '../src/push.js';
import { hashPassword } from '../src/auth.js';

const SECRET = 'z'.repeat(40);
const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' });
const REG = reglagesPush({ FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({ project_id: 'mondial-code-test', client_email: 'fcm@mondial-code-test.iam.gserviceaccount.com', private_key: rsa, token_uri: 'https://jeton.test/token' }) });
const JETON_A = 'appareil-android-' + 'a'.repeat(40);
const JETON_B = 'appareil-perime-' + 'b'.repeat(40);

async function prep(fetchImpl, push = REG) {
  const dir = await mkdtemp(path.join(tmpdir(), 'code-push-'));
  const store = await createStore({ file: path.join(dir, 'db.json'), demo: true });
  await store.update((d) => { d.utilisateurs.push({ id: 'adm', role: 'admin', prenom: 'A', nom: 'D', telephone: '0101010101', motDePasse: hashPassword('admin-secret-1'), actif: true, creeLe: 'x' }); });
  const app = createApp({ store, jwtSecret: SECRET, push, pushOptions: { urlFcm: 'https://fcm.test/v1', intervalle: 0 }, fetchImpl });
  const adm = { Authorization: `Bearer ${(await request(app).post('/api/auth/connexion').send({ telephone: '0101010101', motDePasse: 'admin-secret-1' })).body.jeton}` };
  const r = await request(app).post('/api/auth/inscription').send({ prenom: 'Awa', nom: 'Koné', telephone: '0707070707', motDePasse: 'Bonne-route-2027' });
  return { app, store, adm, el: { Authorization: `Bearer ${r.body.jeton}` }, id: r.body.utilisateur.id };
}

test('alertes Firebase : message de l\'équipe et notification envoyés, programme du jour non, appareil périmé oublié', async () => {
  const envois = [];
  const fetchImpl = async (url, opts = {}) => {
    if (url === 'https://jeton.test/token') return { ok: true, status: 200, json: async () => ({ access_token: 'acces-fcm', expires_in: 3600 }) };
    const corps = JSON.parse(opts.body);
    envois.push({ url, auth: opts.headers.Authorization, message: corps.message });
    if (corps.message.token === JETON_B) return { ok: false, status: 404, json: async () => ({ error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } }) };
    return { ok: true, status: 200, json: async () => ({ name: 'projects/x/messages/1' }) };
  };
  const { app, store, adm, el, id } = await prep(fetchImpl);
  assert.deepEqual((await request(app).get('/api/push/config')).body, { actif: true });
  assert.equal((await request(app).get('/api/gestion/push').set(el)).status, 403);
  assert.equal((await request(app).post('/api/moi/appareils').send({ jeton: JETON_A, plateforme: 'android' })).status, 401);
  assert.equal((await request(app).post('/api/moi/appareils').set(el).send({ jeton: 'court', plateforme: 'android' })).status, 400);
  assert.equal((await request(app).post('/api/moi/appareils').set(el).send({ jeton: JETON_A, plateforme: 'android' })).status, 204);
  assert.equal((await request(app).post('/api/moi/appareils').set(el).send({ jeton: JETON_B, plateforme: 'ios' })).status, 204);
  assert.equal((await request(app).post('/api/moi/appareils').set(el).send({ jeton: JETON_A, plateforme: 'android' })).status, 204, 'pas de doublon');
  assert.equal(store.data.appareils.length, 2);
  assert.deepEqual((await request(app).get('/api/gestion/push').set(adm)).body, { actif: true, appareils: 2, eleves: 1 });

  assert.equal((await request(app).post(`/api/gestion/messages/${id}`).set(adm).send({ texte: 'Votre leçon de samedi est confirmée.' })).status, 201);
  await store.update((d) => { d.notifications.push({ id: 'prog', titre: 'Programme', message: '15 panneaux', type: 'programme', cible: 'eleve', eleveId: id, creeLe: 'x', lues: {} }); });
  const n = await app.locals.push.verifier();
  assert.equal(n, 2, 'un appareil valable : le mot de bienvenue et le message');
  const m = envois.find((e) => e.message.token === JETON_A && e.message.data.type === 'message').message;
  assert.equal(envois[0].url, 'https://fcm.test/v1/projects/mondial-code-test/messages:send');
  assert.equal(envois[0].auth, 'Bearer acces-fcm');
  assert.equal(m.notification.title, "Nouveau message de l'équipe Mondial Code");
  assert.equal(m.notification.body, 'Votre leçon de samedi est confirmée.');
  assert.equal(m.android.notification.channel_id, 'messages');
  assert.equal(m.android.notification.sound, 'default');
  assert.equal(m.apns.payload.aps.sound, 'default');
  assert.ok(!envois.some((e) => e.message.notification.title === 'Programme'), 'pas d\'alerte pour le programme du jour');
  assert.deepEqual(store.data.appareils.map((a) => a.jeton), [JETON_A], 'appareil périmé oublié');

  // Rien de nouveau : rien n'est renvoyé.
  envois.length = 0;
  assert.equal(await app.locals.push.verifier(), 0);
  assert.equal(envois.length, 0);

  // Notification à tous les élèves.
  assert.equal((await request(app).post('/api/gestion/notifications').set(adm).send({ titre: 'Nouvelle série', message: 'Une série de 40 questions est en ligne.', type: 'general', cible: 'tous' })).status, 201);
  assert.equal(await app.locals.push.verifier(), 1);
  assert.equal(envois[0].message.notification.title, 'Nouvelle série');

  // Déconnexion : l'appareil est retiré.
  assert.equal((await request(app).delete('/api/moi/appareils').set(el).send({ jeton: JETON_A })).status, 204);
  assert.equal(store.data.appareils.length, 0);
});

test('alertes Firebase : sans clé, rien n\'est envoyé mais l\'appareil est gardé', async () => {
  let appels = 0;
  const { app, store, adm, el, id } = await prep(async () => { appels++; return { ok: true, status: 200, json: async () => ({}) }; }, null);
  assert.deepEqual((await request(app).get('/api/push/config')).body, { actif: false });
  assert.equal((await request(app).post('/api/moi/appareils').set(el).send({ jeton: JETON_A, plateforme: 'android' })).status, 204);
  await request(app).post(`/api/gestion/messages/${id}`).set(adm).send({ texte: 'Bonjour' });
  assert.equal(await app.locals.push.verifier(), 0);
  assert.equal(appels, 0);
  assert.equal(store.data.appareils.length, 1);
});
