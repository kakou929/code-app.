// Affiches des offres : préparer, lancer (affiche sur l'accueil + notification générale), arrêter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createStore } from '../src/store.js';
import { hashPassword } from '../src/auth.js';

const SECRET = 'z'.repeat(40);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 0xff, 0xd9]);

async function prep() {
  const dir = await mkdtemp(path.join(tmpdir(), 'code-affiches-'));
  const store = await createStore({ file: path.join(dir, 'db.json'), demo: true });
  await store.update((d) => { d.utilisateurs.push({ id: 'adm', role: 'admin', prenom: 'A', nom: 'D', telephone: '0101010101', motDePasse: hashPassword('admin-secret-1'), actif: true, creeLe: 'x' }); });
  const app = createApp({ store, jwtSecret: SECRET });
  const adm = { Authorization: `Bearer ${(await request(app).post('/api/auth/connexion').send({ telephone: '0101010101', motDePasse: 'admin-secret-1' })).body.jeton}` };
  const r = await request(app).post('/api/auth/inscription').send({ prenom: 'Awa', nom: 'Koné', telephone: '0707070707', motDePasse: 'Bonne-route-2027' });
  return { app, store, adm, el: { Authorization: `Bearer ${r.body.jeton}` } };
}

test('affiche : préparée invisible, lancée visible avec une notification pour tous, arrêtée cachée', async () => {
  const { app, store, adm, el } = await prep();
  assert.equal((await request(app).post('/api/gestion/affiches').set(el).send({ titre: 'X' })).status, 403);
  assert.equal((await request(app).post('/api/gestion/affiches').set(adm).send({ titre: '' })).status, 400);
  const c = await request(app).post('/api/gestion/affiches').set(adm).send({ titre: 'Permis B à 35 000 F', texte: 'Jusqu\'au 31 janvier.', action: 'promo', finLe: '2099-01-31' });
  assert.equal(c.status, 201);
  assert.equal(c.body.statut, 'brouillon');
  const id = c.body.id;
  assert.deepEqual((await request(app).get('/api/affiches')).body, [], 'brouillon invisible');

  const img = await request(app).put(`/api/gestion/images/affiche-${id}`).set(adm).set('Content-Type', 'image/jpeg').send(JPEG);
  assert.equal(img.status, 200);
  assert.equal((await request(app).put('/api/gestion/images/affiche-inconnue').set(adm).set('Content-Type', 'image/jpeg').send(JPEG)).status, 404);

  const avant = (store.data.notifications ?? []).length;
  const l = await request(app).post(`/api/gestion/affiches/${id}/lancer`).set(adm);
  assert.equal(l.status, 200);
  assert.equal(l.body.statut, 'lancee');
  assert.equal(l.body.notificationEnvoyee, true);
  const n = store.data.notifications.at(-1);
  assert.equal(store.data.notifications.length, avant + 1);
  assert.equal(n.cible, 'tous');
  assert.equal(n.type, 'promo');
  assert.equal(n.titre, 'Nouvelle offre : Permis B à 35 000 F');
  const pub = (await request(app).get('/api/affiches')).body;
  assert.equal(pub.length, 1);
  assert.equal(pub[0].titre, 'Permis B à 35 000 F');
  assert.equal(pub[0].action, 'promo');
  assert.match(pub[0].image, /^\/api\/images\/affiche-/);
  const notes = (await request(app).get('/api/moi/notifications').set(el)).body;
  assert.ok(notes.some((x) => x.titre === 'Nouvelle offre : Permis B à 35 000 F'), 'l\'élève reçoit la notification');

  // Relancer ne renvoie pas une deuxième notification.
  assert.equal((await request(app).post(`/api/gestion/affiches/${id}/lancer`).set(adm)).body.notificationEnvoyee, false);
  assert.equal(store.data.notifications.length, avant + 1);

  assert.equal((await request(app).post(`/api/gestion/affiches/${id}/arreter`).set(adm)).body.statut, 'arretee');
  assert.deepEqual((await request(app).get('/api/affiches')).body, []);
  assert.equal((await request(app).delete(`/api/gestion/affiches/${id}`).set(adm)).status, 200);
  assert.equal((await request(app).get('/api/gestion/affiches').set(adm)).body.length, 0);
});

test('affiche : une offre dont la date de fin est passée ne se lance pas et ne s\'affiche plus', async () => {
  const { app, store, adm } = await prep();
  const c = await request(app).post('/api/gestion/affiches').set(adm).send({ titre: 'Ancienne', finLe: '2020-01-01' });
  assert.equal((await request(app).post(`/api/gestion/affiches/${c.body.id}/lancer`).set(adm)).status, 400);
  await store.update((d) => { d.affiches[0].statut = 'lancee'; });
  assert.deepEqual((await request(app).get('/api/affiches')).body, []);
});
