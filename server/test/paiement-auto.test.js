// Paiement automatique Wave (webhook signé) et Orange Money par CinetPay (jeton x-token + vérification).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createStore } from '../src/store.js';
import { jetonCinetPay } from '../src/paiement-auto.js';

const SECRET = 'y'.repeat(40);
const REG = { publicUrl: 'https://api.mondialcode.test', wave: { cle: 'cle-factice-de-test', secret: 'whsec-test' }, cinetpay: { apikey: 'cp-key', siteId: '123456', secret: 'cp-secret' } };

async function prep(fetchImpl) {
  const dir = await mkdtemp(path.join(tmpdir(), 'code-pay-'));
  const store = await createStore({ file: path.join(dir, 'db.json'), demo: true });
  const app = createApp({ store, jwtSecret: SECRET, paiement: REG, fetchImpl });
  const ins = await request(app).post('/api/auth/inscription').send({ prenom: 'Aya', nom: 'Koffi', telephone: '0708080801', motDePasse: 'Bonne-route-2027' });
  const auth = { Authorization: `Bearer ${ins.body.jeton}` };
  const cmd = await request(app).post('/api/moi/commandes').set(auth).send({ formuleId: 'abcde', mode: '3x' });
  return { app, store, auth, cmd: cmd.body };
}

const signeWave = (corps, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${createHmac('sha256', REG.wave.secret).update(t + corps).digest('hex')}`;

test('Wave : session créée au bon montant, webhook signé enregistre le versement une seule fois', async () => {
  const appels = [];
  const fetchImpl = async (url, opts) => { appels.push({ url, opts }); return { ok: true, status: 200, json: async () => ({ id: 'cos-1', wave_launch_url: 'https://pay.wave.com/c/cos-1' }) }; };
  const { app, store, auth, cmd } = await prep(fetchImpl);
  assert.deepEqual((await request(app).get('/api/config')).body.paiementAuto, { wave: true, orange: true });
  const p = await request(app).post(`/api/moi/commandes/${cmd.id}/payer`).set(auth).send({ moyen: 'wave', montant: 1 });
  assert.equal(p.status, 201);
  assert.equal(p.body.url, 'https://pay.wave.com/c/cos-1');
  const envoye = JSON.parse(appels[0].opts.body);
  assert.equal(envoye.amount, '50000', 'le montant vient du serveur, pas de l\'appli');
  assert.equal(appels[0].opts.headers.Authorization, 'Bearer cle-factice-de-test');

  const ev = (montant) => JSON.stringify({ id: 'evt-' + montant, type: 'checkout.session.completed', data: { id: 'cos-1', amount: montant, currency: 'XOF', client_reference: p.body.ref, payment_status: 'succeeded', transaction_id: 'TCN123' } });
  // Sans signature, ou signée avec un autre secret : refusé.
  const bon = ev('50000');
  assert.equal((await request(app).post('/api/paiements/wave/webhook').set('Content-Type', 'application/json').send(bon)).status, 401);
  const t = Math.floor(Date.now() / 1000);
  const faux = `t=${t},v1=${createHmac('sha256', 'autre').update(t + bon).digest('hex')}`;
  assert.equal((await request(app).post('/api/paiements/wave/webhook').set('Content-Type', 'application/json').set('Wave-Signature', faux).send(bon)).status, 401);
  // Signature trop ancienne (rejeu) : refusée.
  assert.equal((await request(app).post('/api/paiements/wave/webhook').set('Content-Type', 'application/json').set('Wave-Signature', signeWave(bon, t - 900)).send(bon)).status, 401);
  // Bonne signature : versement, reçu, accès, notification et reste.
  assert.equal((await request(app).post('/api/paiements/wave/webhook').set('Content-Type', 'application/json').set('Wave-Signature', signeWave(bon)).send(bon)).status, 200);
  const etat = await request(app).get(`/api/moi/paiements-en-ligne/${p.body.ref}`).set(auth);
  assert.equal(etat.body.statut, 'paye');
  assert.match(etat.body.recu, /^MC-/);
  // Deuxième envoi du même avis : rien de plus.
  await request(app).post('/api/paiements/wave/webhook').set('Content-Type', 'application/json').set('Wave-Signature', signeWave(bon)).send(bon);
  const c = store.data.commandes.find((x) => x.id === cmd.id);
  assert.equal(c.versements.length, 1);
  assert.equal(c.versements[0].montant, 50000);
  const pay = await request(app).get('/api/moi/paiements').set(auth);
  assert.equal(pay.body.acces, true);
  const notifs = await request(app).get('/api/moi/notifications').set(auth);
  assert.ok(notifs.body.some((n) => n.titre === 'Paiement reçu' && n.message.includes('Reste à payer : 60 000 F')));
});

test('Wave : un montant différent n\'ouvre rien et passe « à vérifier »', async () => {
  const fetchImpl = async () => ({ ok: true, status: 200, json: async () => ({ id: 'cos-2', wave_launch_url: 'https://pay.wave.com/c/cos-2' }) });
  const { app, store, auth, cmd } = await prep(fetchImpl);
  const p = await request(app).post(`/api/moi/commandes/${cmd.id}/payer`).set(auth).send({ moyen: 'wave' });
  const corps = JSON.stringify({ id: 'evt-x', type: 'checkout.session.completed', data: { amount: '100', currency: 'XOF', client_reference: p.body.ref, payment_status: 'succeeded' } });
  await request(app).post('/api/paiements/wave/webhook').set('Content-Type', 'application/json').set('Wave-Signature', signeWave(corps)).send(corps);
  assert.equal(store.data.commandes.find((x) => x.id === cmd.id).versements.length, 0);
  assert.equal((await request(app).get(`/api/moi/paiements-en-ligne/${p.body.ref}`).set(auth)).body.statut, 'a_verifier');
});

test('Orange Money par CinetPay : jeton vérifié, état redemandé à CinetPay avant d\'enregistrer', async () => {
  let statut = 'WAITING_FOR_CUSTOMER';
  const appels = [];
  const fetchImpl = async (url, opts) => {
    appels.push(url);
    if (url.endsWith('/v2/payment')) return { ok: true, status: 200, json: async () => ({ code: '201', data: { payment_url: 'https://checkout.cinetpay.com/payment/abc', payment_token: 'abc' } }) };
    return { ok: true, status: 200, json: async () => ({ code: '00', data: { status: statut, amount: '50000', currency: 'XOF', operator_id: 'OM-778' } }) };
  };
  const { app, store, auth, cmd } = await prep(fetchImpl);
  const p = await request(app).post(`/api/moi/commandes/${cmd.id}/payer`).set(auth).send({ moyen: 'orange' });
  assert.equal(p.body.url, 'https://checkout.cinetpay.com/payment/abc');
  const corps = { cpm_site_id: '123456', cpm_trans_id: p.body.ref, cpm_amount: '50000', cpm_currency: 'XOF', payment_method: 'OM' };
  // Jeton faux : refusé.
  assert.equal((await request(app).post('/api/paiements/cinetpay/notification').type('form').set('x-token', 'faux').send(corps)).status, 401);
  // Bon jeton mais paiement encore en attente : rien d'enregistré.
  const jeton = jetonCinetPay(corps, REG.cinetpay.secret);
  assert.equal((await request(app).post('/api/paiements/cinetpay/notification').type('form').set('x-token', jeton).send(corps)).status, 200);
  assert.equal(store.data.commandes.find((x) => x.id === cmd.id).versements.length, 0);
  // Paiement accepté chez CinetPay : enregistré.
  statut = 'ACCEPTED';
  await request(app).post('/api/paiements/cinetpay/notification').type('form').set('x-token', jeton).send(corps);
  const c = store.data.commandes.find((x) => x.id === cmd.id);
  assert.equal(c.versements.length, 1);
  assert.equal(c.versements[0].moyen, 'Orange Money');
  assert.equal(c.versements[0].reference, 'OM-778');
  assert.ok(appels.some((u) => u.endsWith('/v2/payment/check')));
});

test('sans clés, le paiement automatique reste fermé et la validation manuelle marche toujours', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'code-pay0-'));
  const store = await createStore({ file: path.join(dir, 'db.json'), demo: true });
  const app = createApp({ store, jwtSecret: SECRET });
  assert.deepEqual((await request(app).get('/api/config')).body.paiementAuto, { wave: false, orange: false });
  const ins = await request(app).post('/api/auth/inscription').send({ prenom: 'A', nom: 'B', telephone: '0708080802', motDePasse: 'Bonne-route-2027' });
  const auth = { Authorization: `Bearer ${ins.body.jeton}` };
  const cmd = await request(app).post('/api/moi/commandes').set(auth).send({ formuleId: 'abcde', mode: '3x' });
  assert.equal((await request(app).post(`/api/moi/commandes/${cmd.body.id}/payer`).set(auth).send({ moyen: 'wave' })).status, 409);
  assert.equal((await request(app).post('/api/paiements/wave/webhook').send({})).status, 401);
  assert.equal((await request(app).post(`/api/moi/commandes/${cmd.body.id}/declarations`).set(auth).send({ moyen: 'wave', montant: 50000, reference: 'TX-MANUEL-1', telephone: '0708080802' })).status, 201);
});
