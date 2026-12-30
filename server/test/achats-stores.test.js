// Achats intégrés Google Play et App Store : le serveur redemande chaque achat au store avant d'ouvrir l'accès.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createStore } from '../src/store.js';
import { reglagesAchats } from '../src/achats-stores.js';
import { hashPassword } from '../src/auth.js';

const SECRET = 'z'.repeat(40);
const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' });
const ec = generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey.export({ type: 'pkcs8', format: 'pem' });
const REG = reglagesAchats({
  GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: JSON.stringify({ client_email: 'serveur@exemple.iam.gserviceaccount.com', private_key: rsa, token_uri: 'https://jeton.test/token' }),
  APPLE_IAP_ISSUER_ID: 'emetteur-test', APPLE_IAP_KEY_ID: 'CLE123', APPLE_IAP_PRIVATE_KEY: ec,
});
const URLS = { google: 'https://google.test/v3', apple: 'https://apple.test', appleSandbox: 'https://apple-bac.test' };
const jws = (p) => `${Buffer.from('{"alg":"ES256"}').toString('base64url')}.${Buffer.from(JSON.stringify(p)).toString('base64url')}.signature`;

async function prep(fetchImpl, reglages = REG) {
  const dir = await mkdtemp(path.join(tmpdir(), 'code-iap-'));
  const store = await createStore({ file: path.join(dir, 'db.json'), demo: true });
  await store.update((d) => { d.utilisateurs.push({ id: 'adm', role: 'admin', prenom: 'A', nom: 'D', telephone: '0101010101', motDePasse: hashPassword('admin-secret-1'), actif: true, creeLe: 'x' }); });
  const app = createApp({ store, jwtSecret: SECRET, achats: reglages, achatsUrls: URLS, fetchImpl });
  const eleve = async (tel) => {
    const r = await request(app).post('/api/auth/inscription').send({ prenom: 'Awa', nom: 'Koné', telephone: tel, motDePasse: 'Bonne-route-2027' });
    return { auth: { Authorization: `Bearer ${r.body.jeton}` }, id: r.body.utilisateur.id };
  };
  return { app, store, eleve };
}

test('Google Play : achat vérifié et confirmé, accès ouvert une fois, jeton refusé pour un autre compte', async () => {
  const appels = [];
  let etat = { purchaseState: 0, acknowledgementState: 0, orderId: 'GPA.1234' };
  const fetchImpl = async (url, opts = {}) => {
    appels.push({ url, opts });
    if (url === 'https://jeton.test/token') return { ok: true, status: 200, json: async () => ({ access_token: 'acces-google', expires_in: 3600 }) };
    if (url.endsWith(':acknowledge')) { etat = { ...etat, acknowledgementState: 1 }; return { ok: true, status: 204, json: async () => ({}) }; }
    return { ok: true, status: 200, json: async () => etat };
  };
  const { app, store, eleve } = await prep(fetchImpl);
  assert.deepEqual((await request(app).get('/api/achats/config')).body, { produit: 'acces_code', google: true, apple: true });
  const a = await eleve('0708080811');
  const r = await request(app).post('/api/achats/google').set(a.auth).send({ produit: 'acces_code', jeton: 'jeton-google-0123456789' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { acces: true, nouveau: true });
  const lecture = appels.find((x) => x.url.startsWith('https://google.test/'));
  assert.equal(lecture.url, 'https://google.test/v3/applications/ci.mondialcode.app/purchases/products/acces_code/tokens/jeton-google-0123456789');
  assert.equal(lecture.opts.headers.Authorization, 'Bearer acces-google');
  const assertion = new URLSearchParams(appels[0].opts.body).get('assertion');
  assert.equal(JSON.parse(Buffer.from(assertion.split('.')[1], 'base64url')).scope, 'https://www.googleapis.com/auth/androidpublisher');
  assert.ok(appels.some((x) => x.url.endsWith(':acknowledge')), 'achat confirmé auprès de Google');
  assert.equal((await request(app).get('/api/moi').set(a.auth)).body.utilisateur?.acces ?? store.data.utilisateurs.find((u) => u.id === a.id).acces, true);

  const encore = await request(app).post('/api/achats/google').set(a.auth).send({ produit: 'acces_code', jeton: 'jeton-google-0123456789' });
  assert.deepEqual([encore.status, encore.body.nouveau], [200, false], 'restaurer ne crée pas un deuxième achat');
  assert.equal(store.data.achatsStores.length, 1);
  assert.equal(store.data.notifications.filter((n) => n.titre === 'Accès complet débloqué').length, 1);

  const b = await eleve('0708080812');
  const autre = await request(app).post('/api/achats/google').set(b.auth).send({ produit: 'acces_code', jeton: 'jeton-google-0123456789' });
  assert.equal(autre.status, 409);
  assert.equal(store.data.utilisateurs.find((u) => u.id === b.id).acces, undefined);
});

test('Google Play : achat annulé, en attente ou fait depuis un autre compte refusé', async () => {
  let etat;
  const fetchImpl = async (url) => {
    if (url === 'https://jeton.test/token') return { ok: true, status: 200, json: async () => ({ access_token: 'x', expires_in: 3600 }) };
    return { ok: true, status: 200, json: async () => etat };
  };
  const { app, store, eleve } = await prep(fetchImpl);
  const a = await eleve('0708080813');
  etat = { purchaseState: 1, acknowledgementState: 0 };
  assert.equal((await request(app).post('/api/achats/google').set(a.auth).send({ produit: 'acces_code', jeton: 'jeton-annule-000001' })).status, 402);
  etat = { purchaseState: 2, acknowledgementState: 0 };
  assert.equal((await request(app).post('/api/achats/google').set(a.auth).send({ produit: 'acces_code', jeton: 'jeton-attente-00001' })).status, 202);
  etat = { purchaseState: 0, acknowledgementState: 1, obfuscatedExternalAccountId: 'un-autre-compte' };
  assert.equal((await request(app).post('/api/achats/google').set(a.auth).send({ produit: 'acces_code', jeton: 'jeton-autrui-000001' })).status, 409);
  assert.equal((await request(app).post('/api/achats/google').set(a.auth).send({ produit: 'autre_produit', jeton: 'jeton-autrui-000001' })).status, 400);
  assert.equal(store.data.utilisateurs.find((u) => u.id === a.id).acces, undefined);
});

test('App Store : transaction redemandée à Apple (production puis bac à sable), remboursement refusé', async () => {
  const appels = [];
  let rembourse = false;
  const fetchImpl = async (url, opts = {}) => {
    appels.push({ url, opts });
    if (url.startsWith('https://apple.test/')) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ({ signedTransactionInfo: jws({ bundleId: 'ci.mondialcode.app', productId: 'acces_code', transactionId: '2000000123', originalTransactionId: '2000000100', environment: 'Sandbox', ...(rembourse ? { revocationDate: 1 } : {}) }) }) };
  };
  const { app, store, eleve } = await prep(fetchImpl);
  const a = await eleve('0708080814');
  const r = await request(app).post('/api/achats/apple').set(a.auth).send({ produit: 'acces_code', transaction: '2000000123' });
  assert.equal(r.status, 200);
  assert.deepEqual(appels.map((x) => x.url), ['https://apple.test/inApps/v1/transactions/2000000123', 'https://apple-bac.test/inApps/v1/transactions/2000000123']);
  const jeton = appels[0].opts.headers.Authorization.slice(7).split('.');
  assert.deepEqual(JSON.parse(Buffer.from(jeton[0], 'base64url')), { alg: 'ES256', kid: 'CLE123', typ: 'JWT' });
  assert.equal(JSON.parse(Buffer.from(jeton[1], 'base64url')).bid, 'ci.mondialcode.app');
  assert.equal(store.data.achatsStores[0].essai, true);

  const b = await eleve('0708080815');
  rembourse = true;
  assert.equal((await request(app).post('/api/achats/apple').set(b.auth).send({ produit: 'acces_code', transaction: '2000000999' })).status, 402);
  assert.equal((await request(app).post('/api/achats/apple').set(b.auth).send({ produit: 'acces_code', transaction: 'abc' })).status, 400);

  const adm = await request(app).post('/api/auth/connexion').send({ telephone: '0101010101', motDePasse: 'admin-secret-1' });
  const liste = await request(app).get('/api/gestion/achats-stores').set({ Authorization: `Bearer ${adm.body.jeton}` });
  assert.deepEqual([liste.body.length, liste.body[0].store, liste.body[0].eleveNom], [1, 'apple', 'Awa Koné']);
  assert.equal((await request(app).get('/api/gestion/achats-stores').set(b.auth)).status, 403);
});

test('Sans clés, les achats des stores restent fermés', async () => {
  const { app, eleve } = await prep(async () => { throw new Error('aucun appel attendu'); }, reglagesAchats({}));
  assert.deepEqual((await request(app).get('/api/achats/config')).body, { produit: 'acces_code', google: false, apple: false });
  const a = await eleve('0708080816');
  assert.equal((await request(app).post('/api/achats/google').set(a.auth).send({ produit: 'acces_code', jeton: 'jeton-quelconque-01' })).status, 503);
  assert.equal((await request(app).post('/api/achats/apple').set(a.auth).send({ produit: 'acces_code', transaction: '1' })).status, 503);
});
