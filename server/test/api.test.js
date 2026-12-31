import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createStore } from '../src/store.js';
import { hashPassword } from '../src/auth.js';

const SECRET = 'x'.repeat(40);
let app, store, adminTok, ecoleTok, eleveTok, demandeId;

before(async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'code-api-'));
  store = await createStore({ file: path.join(dir, 'db.json'), demo: true });
  await store.update((d) => {
    d.utilisateurs.push({ id: 'adm', role: 'admin', prenom: 'A', nom: 'D', telephone: '0101010101', motDePasse: hashPassword('admin-secret-1'), actif: true, creeLe: 'x' });
    d.utilisateurs.push({ id: 'eco', role: 'ecole', prenom: 'E', nom: 'C', telephone: '0202020202', autoEcoleId: 'lagune', motDePasse: hashPassword('ecole-secret-1'), actif: true, creeLe: 'x' });
  });
  app = createApp({ store, jwtSecret: SECRET });
  adminTok = (await request(app).post('/api/auth/connexion').send({ telephone: '0101010101', motDePasse: 'admin-secret-1' })).body.jeton;
  ecoleTok = (await request(app).post('/api/auth/connexion').send({ telephone: '0202020202', motDePasse: 'ecole-secret-1' })).body.jeton;
});

const demain = () => { const d = new Date(Date.now() + 86400000 * 3); return d.toISOString().slice(0, 10); };

test('public : santé, réglages et auto-écoles sans données privées', async () => {
  assert.equal((await request(app).get('/api/sante')).body.ok, true);
  const r = await request(app).get('/api/auto-ecoles');
  assert.equal(r.status, 200);
  assert.equal(r.body.length, 3);
  assert.ok(r.body[0].offres.length);
  assert.equal(r.body[0].actif, undefined);
});

test('inscription élève : mot de passe haché, doublon refusé, mauvais mot de passe refusé', async () => {
  const r = await request(app).post('/api/auth/inscription').send({ prenom: 'Awa', nom: 'Koné', telephone: '07 00 00 00 01', motDePasse: 'Klaxon-route-7' });
  assert.equal(r.status, 201);
  assert.equal(r.body.utilisateur.telephone, '0700000001');
  assert.equal(r.body.utilisateur.motDePasse, undefined);
  eleveTok = r.body.jeton;
  assert.ok(store.data.utilisateurs.find((u) => u.telephone === '0700000001').motDePasse.startsWith('scrypt$'));
  assert.equal((await request(app).post('/api/auth/inscription').send({ prenom: 'X', nom: 'Y', telephone: '2250700000001', motDePasse: 'Klaxon-route-7' })).status, 409);
  assert.equal((await request(app).post('/api/auth/connexion').send({ telephone: '0700000001', motDePasse: 'faux-mot-de-passe' })).status, 401);
  assert.equal((await request(app).post('/api/auth/inscription').send({ prenom: 'X', nom: 'Y', telephone: '123', motDePasse: 'court' })).status, 400);
});

test('profil : modification et auto-école choisie', async () => {
  const r = await request(app).patch('/api/moi').set('Authorization', `Bearer ${eleveTok}`).send({ autoEcoleId: 'lagune', dateExamen: '2027-02-15', role: 'admin' });
  assert.equal(r.status, 200);
  assert.equal(r.body.autoEcoleId, 'lagune');
  assert.equal(r.body.role, 'eleve');
  assert.equal((await request(app).patch('/api/moi').set('Authorization', `Bearer ${eleveTok}`).send({ autoEcoleId: 'inconnue' })).status, 400);
});

test('progression : enregistrée et relue', async () => {
  const put = await request(app).put('/api/moi/progression').set('Authorization', `Bearer ${eleveTok}`)
    .send({ etat: { answers: {} }, resume: { preparation: 42, vues: 10, reussies: 8, examens: 1, dernierExamen: 30, lecons: 2, heuresConduite: 1.5 } });
  assert.equal(put.status, 200);
  const get = await request(app).get('/api/moi/progression').set('Authorization', `Bearer ${eleveTok}`);
  assert.equal(get.body.resume.preparation, 42);
  assert.equal((await request(app).put('/api/moi/progression').set('Authorization', `Bearer ${eleveTok}`).send({ etat: [] })).status, 400);
});

test('demandes : création, contrôle des dates et des offres', async () => {
  const auth = { Authorization: `Bearer ${eleveTok}` };
  assert.equal((await request(app).post('/api/moi/demandes').set(auth).send({ type: 'inscription', autoEcoleId: 'lagune', offreId: 'zzz', date: demain(), creneau: '09:00' })).status, 404);
  assert.equal((await request(app).post('/api/moi/demandes').set(auth).send({ type: 'inscription', autoEcoleId: 'lagune', date: '2020-01-01', creneau: '09:00' })).status, 400);
  const r = await request(app).post('/api/moi/demandes').set(auth).send({ type: 'inscription', autoEcoleId: 'lagune', offreId: 'lagune-b', date: demain(), creneau: '09:00', message: 'Le matin' });
  assert.equal(r.status, 201);
  assert.equal(r.body.statut, 'nouvelle');
  demandeId = r.body.id;
  assert.equal((await request(app).get('/api/moi/demandes').set(auth)).body.length, 1);
});

test('gestion : l\'auto-école voit et confirme ses demandes, pas celles des autres', async () => {
  const autre = await request(app).post('/api/moi/demandes').set('Authorization', `Bearer ${eleveTok}`).send({ type: 'lecon', autoEcoleId: 'yop', date: demain(), creneau: '09:30' });
  const list = await request(app).get('/api/gestion/demandes').set('Authorization', `Bearer ${ecoleTok}`);
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.map((d) => d.id), [demandeId]);
  assert.equal(list.body[0].eleve.prenom, 'Awa');
  assert.equal((await request(app).patch(`/api/gestion/demandes/${autre.body.id}`).set('Authorization', `Bearer ${ecoleTok}`).send({ statut: 'confirmee' })).status, 404);
  const ok = await request(app).patch(`/api/gestion/demandes/${demandeId}`).set('Authorization', `Bearer ${ecoleTok}`).send({ statut: 'confirmee', reponse: 'À lundi 9 h' });
  assert.equal(ok.body.statut, 'confirmee');
  const vue = (await request(app).get('/api/moi/demandes').set('Authorization', `Bearer ${eleveTok}`)).body.find((d) => d.id === demandeId);
  assert.equal(vue.reponse, 'À lundi 9 h');
  const eleves = await request(app).get('/api/gestion/eleves').set('Authorization', `Bearer ${ecoleTok}`);
  assert.equal(eleves.body.length, 1);
  assert.equal(eleves.body[0].resume.preparation, 42);
});

test('droits : un élève n\'accède pas à la gestion, une auto-école ne modifie pas les offres', async () => {
  assert.equal((await request(app).get('/api/gestion/demandes').set('Authorization', `Bearer ${eleveTok}`)).status, 403);
  assert.equal((await request(app).get('/api/gestion/demandes')).status, 401);
  assert.equal((await request(app).post('/api/gestion/auto-ecoles').set('Authorization', `Bearer ${ecoleTok}`).send({ nom: 'X', commune: 'Y' })).status, 403);
});

test('administrateur : auto-écoles, offres, numéro d\'aide, comptes', async () => {
  const auth = { Authorization: `Bearer ${adminTok}` };
  const c = await request(app).post('/api/gestion/auto-ecoles').set(auth).send({ nom: 'Auto-école Test', commune: 'Abobo', telephone: '0505050505', offres: [{ titre: 'Permis B', prix: 160000, heures: 20 }] });
  assert.equal(c.status, 201);
  assert.ok(c.body.offres[0].id);
  assert.equal((await request(app).post('/api/gestion/auto-ecoles').set(auth).send({ nom: 'X', commune: 'Y', offres: [{ titre: 'Z', prix: -5, heures: 1 }] })).status, 400);
  // Date de fin d'offre : vide = pas de fin, JJ/MM/AAAA accepté et ramené à AAAA-MM-JJ, autre texte refusé.
  const d = await request(app).post('/api/gestion/auto-ecoles').set(auth).send({ nom: 'Dates', commune: 'Yopougon', offres: [{ titre: 'A', prix: 35000, heures: 0, finLe: '31/12/2026' }, { titre: 'B', prix: 35000, heures: 0, finLe: '' }, { titre: 'C', prix: 35000, heures: 0, finLe: '2027-01-15' }] });
  assert.equal(d.status, 201);
  assert.deepEqual(d.body.offres.map((o) => o.finLe), ['2026-12-31', undefined, '2027-01-15']);
  assert.equal((await request(app).post('/api/gestion/auto-ecoles').set(auth).send({ nom: 'X', commune: 'Y', offres: [{ titre: 'Z', prix: 1, heures: 1, finLe: 'fin janvier' }] })).status, 400);
  const u = await request(app).put(`/api/gestion/auto-ecoles/${c.body.id}`).set(auth).send({ nom: 'Auto-école Test', commune: 'Abobo', actif: false });
  assert.equal(u.body.actif, false);
  assert.ok(!(await request(app).get('/api/auto-ecoles')).body.some((a) => a.id === c.body.id));
  const cfg = await request(app).put('/api/gestion/config').set(auth).send({ telephoneAide: '07 11 22 33 44' });
  assert.equal(cfg.body.telephoneAide, '2250711223344');
  assert.equal((await request(app).get('/api/config')).body.telephoneAide, '2250711223344');
});

test('équipe : ajout avec mot de passe provisoire à changer, rôles, désactivation', async () => {
  const auth = { Authorization: `Bearer ${adminTok}` };
  const c = await request(app).post('/api/gestion/equipe').set(auth).send({ prenom: 'Fatou', nom: 'Bamba', telephone: '0303030303', role: 'support' });
  assert.equal(c.status, 201);
  assert.match(c.body.motDePasseProvisoire, /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
  assert.equal(c.body.membre.aChanger, true);
  const login = await request(app).post('/api/auth/connexion').send({ telephone: '0303030303', motDePasse: c.body.motDePasseProvisoire });
  const tok = { Authorization: `Bearer ${login.body.jeton}` };
  assert.equal(login.body.utilisateur.aChanger, true);
  assert.equal((await request(app).get('/api/gestion/demandes').set(tok)).body.code, 'MOT_DE_PASSE_A_CHANGER');
  const chg = await request(app).post('/api/moi/mot-de-passe').set(tok).send({ actuel: c.body.motDePasseProvisoire, nouveau: 'support-secret-9' });
  assert.equal(chg.status, 200);
  // L'ancien jeton est coupé ; le nouveau, rendu avec la réponse, marche.
  assert.equal((await request(app).get('/api/gestion/demandes').set(tok)).status, 401);
  tok.Authorization = `Bearer ${chg.body.jeton}`;
  assert.equal((await request(app).get('/api/gestion/demandes').set(tok)).status, 200);
  // Le support ne gère ni l'équipe ni les offres.
  assert.equal((await request(app).get('/api/gestion/equipe').set(tok)).status, 403);
  assert.equal((await request(app).post('/api/gestion/auto-ecoles').set(tok).send({ nom: 'X', commune: 'Y' })).status, 403);
  // Passage en gestionnaire : peut gérer les offres.
  await request(app).patch(`/api/gestion/equipe/${c.body.membre.id}`).set(auth).send({ role: 'gestionnaire' });
  const tok2 = { Authorization: `Bearer ${(await request(app).post('/api/auth/connexion').send({ telephone: '0303030303', motDePasse: 'support-secret-9' })).body.jeton}` };
  assert.equal((await request(app).post('/api/gestion/auto-ecoles').set(tok2).send({ nom: 'Auto-école Gestion', commune: 'Bingerville' })).status, 201);
  // Réinitialisation puis désactivation : accès coupé tout de suite.
  const r = await request(app).post(`/api/gestion/equipe/${c.body.membre.id}/reinitialiser`).set(auth);
  assert.ok(r.body.motDePasseProvisoire);
  await request(app).patch(`/api/gestion/equipe/${c.body.membre.id}`).set(auth).send({ actif: false });
  assert.equal((await request(app).get('/api/gestion/demandes').set(tok2)).status, 401);
  assert.equal((await request(app).post('/api/auth/connexion').send({ telephone: '0303030303', motDePasse: r.body.motDePasseProvisoire })).status, 401);
  // On garde toujours un administrateur.
  assert.equal((await request(app).patch('/api/gestion/equipe/adm').set(auth).send({ actif: false })).status, 400);
  const j = await request(app).get('/api/gestion/journal').set(auth);
  assert.ok(j.body.some((x) => x.action.startsWith('membre ajouté') && x.parNom === 'A D'));
});

test('auto-école : modifie sa propre fiche, pas celle des autres', async () => {
  const auth = { Authorization: `Bearer ${ecoleTok}` };
  const mine = await request(app).get('/api/gestion/auto-ecoles').set(auth);
  assert.deepEqual(mine.body.map((a) => a.id), ['lagune']);
  assert.equal((await request(app).put('/api/gestion/auto-ecoles/lagune').set(auth).send({ nom: 'Auto-école Lagune', commune: 'Cocody', actif: false })).body.actif, true);
  assert.equal((await request(app).put('/api/gestion/auto-ecoles/yop').set(auth).send({ nom: 'X', commune: 'Y' })).status, 404);
  const res = await request(app).get('/api/gestion/resume').set(auth);
  assert.equal(res.body.autoEcoles, 1);
  assert.equal(res.body.equipe, null);
});

test('suppression du compte élève et de ses données', async () => {
  const auth = { Authorization: `Bearer ${eleveTok}` };
  assert.equal((await request(app).delete('/api/moi').set(auth)).status, 204);
  assert.equal((await request(app).get('/api/moi').set(auth)).status, 401);
  assert.equal(store.data.demandes.length, 0);
  assert.equal(Object.keys(store.data.progressions).length, 0);
});

test('commande de véhicule : boîte et durée obligatoires, détails gardés', async () => {
  const t = (await request(app).post('/api/auth/inscription').send({ prenom: 'Moussa', nom: 'Traoré', telephone: '0701020399', motDePasse: 'secret1234' })).body.jeton;
  const sans = await request(app).post('/api/moi/demandes').set('Authorization', `Bearer ${t}`).send({ type: 'vehicule', autoEcoleId: 'lagune', date: demain(), creneau: '09:00' });
  assert.equal(sans.status, 400);
  const ok = await request(app).post('/api/moi/demandes').set('Authorization', `Bearer ${t}`).send({ type: 'vehicule', autoEcoleId: 'lagune', date: demain(), creneau: '09:00', boite: 'automatique', duree: 2, lieu: 'Cocody, devant la pharmacie' });
  assert.equal(ok.status, 201);
  assert.deepEqual([ok.body.boite, ok.body.duree, ok.body.lieu], ['automatique', 2, 'Cocody, devant la pharmacie']);
  const lecon = await request(app).post('/api/moi/demandes').set('Authorization', `Bearer ${t}`).send({ type: 'lecon', autoEcoleId: 'lagune', date: demain(), creneau: '09:00', boite: 'manuelle' });
  assert.equal(lecon.body.boite, undefined);
  const vue = (await request(app).get('/api/gestion/demandes').set('Authorization', `Bearer ${ecoleTok}`)).body.find((d) => d.id === ok.body.id);
  assert.equal(vue.lieu, 'Cocody, devant la pharmacie');
});

test('images des rubriques : changées par l\'administrateur, servies à tous, remises à l\'origine', async () => {
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4a20000000049454e44ae426082', 'hex');
  const adm = { Authorization: `Bearer ${adminTok}` };
  assert.equal((await request(app).put('/api/gestion/images/promo').set('Authorization', `Bearer ${ecoleTok}`).set('Content-Type', 'image/png').send(png)).status, 403);
  assert.equal((await request(app).put('/api/gestion/images/inconnue').set(adm).set('Content-Type', 'image/png').send(png)).status, 404);
  assert.equal((await request(app).put('/api/gestion/images/promo').set(adm).set('Content-Type', 'image/png').send(Buffer.from('pas une image'))).status, 400);
  const ok = await request(app).put('/api/gestion/images/promo').set(adm).set('Content-Type', 'image/png').send(png);
  assert.equal(ok.status, 200);
  const liste = (await request(app).get('/api/images')).body;
  assert.match(liste.promo, /^\/api\/images\/promo\?v=/);
  const f = await request(app).get(liste.promo);
  assert.equal(f.status, 200);
  assert.equal(f.headers['content-type'], 'image/png');
  assert.equal((await request(app).get('/api/gestion/images').set(adm)).body.find((r) => r.cle === 'promo').image, liste.promo);
  assert.equal((await request(app).delete('/api/gestion/images/promo').set(adm)).status, 200);
  assert.equal((await request(app).get('/api/images')).body.promo, undefined);
});

test('réglages : lien de paiement en https et prix de la formule', async () => {
  const adm = { Authorization: `Bearer ${adminTok}` };
  assert.equal((await request(app).put('/api/gestion/config').set(adm).send({ telephoneAide: '', lienPaiement: 'http://pas-sur.ci' })).status, 400);
  const ok = await request(app).put('/api/gestion/config').set(adm).send({ telephoneAide: '', lienPaiement: 'https://pay.exemple.ci/code', prixFormule: 35000 });
  assert.equal(ok.status, 200);
  const c = (await request(app).get('/api/config')).body;
  assert.deepEqual([c.lienPaiement, c.prixFormule], ['https://pay.exemple.ci/code', 35000]);
});

test('formules et paiement en 3 fois : versements, reçus, accès illimité', async () => {
  const t = (await request(app).post('/api/auth/inscription').send({ prenom: 'Fatou', nom: 'Bamba', telephone: '0701020311', motDePasse: 'secret1234' })).body.jeton;
  const el = { Authorization: `Bearer ${t}` };
  const adm = { Authorization: `Bearer ${adminTok}` };
  const f = (await request(app).get('/api/config')).body.formules;
  assert.deepEqual(f.map((x) => [x.id, x.prix]), [['code-conduite', 35000], ['abcde', 110000], ['ab', 85000], ['a', 65000]]);
  assert.equal((await request(app).post('/api/moi/commandes').set(el).send({ formuleId: 'a', mode: '3x' })).status, 400);
  const c = await request(app).post('/api/moi/commandes').set(el).send({ formuleId: 'abcde', mode: '3x' });
  assert.equal(c.status, 201);
  assert.deepEqual([c.body.echeancier, c.body.prochain, c.body.statut], [[50000, 30000, 30000], 50000, 'en_attente']);
  assert.equal((await request(app).get('/api/moi').set(el)).body.acces, false);
  assert.equal((await request(app).post(`/api/gestion/paiements/${c.body.id}/versements`).set('Authorization', `Bearer ${ecoleTok}`).send({ montant: 50000, moyen: 'Wave' })).status, 403);
  assert.equal((await request(app).post(`/api/gestion/paiements/${c.body.id}/versements`).set(adm).send({ montant: 200000, moyen: 'Wave' })).status, 400);
  const v = await request(app).post(`/api/gestion/paiements/${c.body.id}/versements`).set(adm).send({ montant: 50000, moyen: 'Wave', reference: 'TX123' });
  assert.equal(v.status, 201);
  assert.match(v.body.versement.recu, /^MC-\d{4}-\d{5}$/);
  assert.deepEqual([v.body.commande.reste, v.body.commande.prochain, v.body.commande.statut], [60000, 30000, 'en_cours']);
  assert.equal((await request(app).get('/api/moi').set(el)).body.acces, true);
  assert.equal((await request(app).post('/api/moi/commandes').set(el).send({ formuleId: 'a', mode: '1x' })).status, 409);
  const p = (await request(app).get('/api/moi/paiements').set(el)).body;
  assert.equal(p.commandes[0].versements[0].reference, 'TX123');
  assert.equal((await request(app).get('/api/gestion/paiements').set(adm)).body.length >= 1, true);
});

test('suivi de l\'élève : temps, panneaux et leçons vus, examens, détail pour l\'admin', async () => {
  const t = (await request(app).post('/api/auth/inscription').send({ prenom: 'Yao', nom: 'Kouassi', telephone: '0701020312', motDePasse: 'secret1234' })).body.jeton;
  const el = { Authorization: `Bearer ${t}` };
  const resume = { preparation: 40, vues: 30, reussies: 20, examens: 1, dernierExamen: 31, lecons: 2, heuresConduite: 0, tempsMinutes: 95,
    panneauxVus: ['Stop', 'Cédez le passage'], leconsVues: ['La priorité à droite'], examensListe: [{ le: '2026-12-27T10:00:00Z', score: 31, total: 40, secondes: 1500 }], themes: [{ nom: 'Signalisation', vues: 10, reussite: 70 }] };
  assert.equal((await request(app).put('/api/moi/progression').set(el).send({ etat: { a: 1 }, resume })).status, 200);
  assert.equal((await request(app).put('/api/moi/progression').set(el).send({ etat: { a: 1 }, resume: { ...resume, panneauxVus: 'x' } })).status, 400);
  const me = (await request(app).get('/api/moi').set(el)).body;
  const d = await request(app).get(`/api/gestion/eleves/${me.id}`).set('Authorization', `Bearer ${adminTok}`);
  assert.equal(d.status, 200);
  assert.deepEqual([d.body.resume.tempsMinutes, d.body.resume.panneauxVus.length, d.body.resume.examensListe[0].score], [95, 2, 31]);
  const r = (await request(app).get('/api/gestion/resume').set('Authorization', `Bearer ${adminTok}`)).body;
  assert.equal(typeof r.tempsMoyenMinutes, 'number');
});

test('véhicule : trajet sur la carte, prix selon la distance, position du moniteur suivie par l\'élève', async () => {
  const t = (await request(app).post('/api/auth/inscription').send({ prenom: 'Ama', nom: 'Kra', telephone: '0701020313', motDePasse: 'secret1234' })).body.jeton;
  const el = { Authorization: `Bearer ${t}` };
  const c = (await request(app).get('/api/config')).body;
  assert.deepEqual([c.prixPriseEnCharge, c.prixKm], [1000, 300]);
  const depart = { lat: 5.3599, lng: -3.9870 }, arrivee = { lat: 5.3200, lng: -4.0170 };
  const d = await request(app).post('/api/moi/demandes').set(el).send({ type: 'vehicule', autoEcoleId: 'lagune', date: demain(), creneau: '09:00', boite: 'manuelle', duree: 1, depart, arrivee, prixTrajet: 1 });
  assert.equal(d.status, 201);
  assert.ok(d.body.distanceKm > 5 && d.body.distanceKm < 10, `distance ${d.body.distanceKm}`);
  assert.equal(d.body.prixTrajet % 100, 0);
  assert.ok(d.body.prixTrajet > 1000, 'le prix envoyé par l\'appli est ignoré');
  assert.equal((await request(app).post('/api/moi/demandes').set(el).send({ type: 'vehicule', autoEcoleId: 'lagune', date: demain(), creneau: '09:00', boite: 'manuelle', duree: 1, depart: { lat: 'x' } })).status, 400);
  const adm = { Authorization: `Bearer ${adminTok}` };
  assert.equal((await request(app).put(`/api/gestion/demandes/${d.body.id}/position`).set(adm).send({ lat: 5.35, lng: -3.99 })).status, 409);
  await request(app).patch(`/api/gestion/demandes/${d.body.id}`).set(adm).send({ statut: 'confirmee' });
  assert.equal((await request(app).put(`/api/gestion/demandes/${d.body.id}/position`).set(el).send({ lat: 5.35, lng: -3.99 })).status, 403);
  assert.equal((await request(app).put(`/api/gestion/demandes/${d.body.id}/position`).set(adm).send({ lat: 5.35, lng: -3.99 })).status, 200);
  const s = (await request(app).get(`/api/moi/demandes/${d.body.id}/suivi`).set(el)).body;
  assert.deepEqual([s.statut, s.position.lat, s.depart.lat], ['confirmee', 5.35, 5.3599]);
  assert.equal((await request(app).put('/api/gestion/config').set(adm).send({ telephoneAide: '', prixPriseEnCharge: 1500, prixKm: 400 })).status, 200);
});

test('inscription à la promotion 35 000 F : sans compte, doublon refusé, suivie par l\'équipe', async () => {
  const r = await request(app).post('/api/promo/inscriptions').send({ prenom: 'Fatou', nom: 'Bamba', telephone: '07 11 22 33 44', commune: 'Yopougon' });
  assert.equal(r.status, 201);
  assert.equal(r.body.prix, 35000);
  assert.equal((await request(app).post('/api/promo/inscriptions').send({ prenom: 'Fatou', nom: 'Bamba', telephone: '0711223344', commune: 'Yopougon' })).status, 409);
  assert.equal((await request(app).post('/api/promo/inscriptions').send({ prenom: 'X', nom: 'Y', telephone: '12', commune: 'Z' })).status, 400);
  assert.equal((await request(app).get('/api/gestion/inscriptions-promo').set('Authorization', `Bearer ${ecoleTok}`)).status, 403);
  const liste = await request(app).get('/api/gestion/inscriptions-promo').set('Authorization', `Bearer ${adminTok}`);
  assert.equal(liste.status, 200);
  const i = liste.body.find((x) => x.prenom === 'Fatou');
  assert.equal(i.statut, 'a_rappeler');
  assert.equal(i.commune, 'Yopougon');
  const p = await request(app).patch(`/api/gestion/inscriptions-promo/${i.id}`).set('Authorization', `Bearer ${adminTok}`).send({ statut: 'rappele', note: 'Rappelée, vient lundi.' });
  assert.equal(p.status, 200);
  assert.equal(p.body.statut, 'rappele');
  // Rappelée : toujours inscrite, pas de deuxième inscription.
  assert.equal((await request(app).post('/api/promo/inscriptions').send({ prenom: 'Fatou', nom: 'Bamba', telephone: '0711223344', commune: 'Yopougon' })).status, 409);
});

test('inscription à la promotion avec un compte élève : liée au compte, puis « déjà inscrit »', async () => {
  const t = (await request(app).post('/api/auth/inscription').send({ prenom: 'Koffi', nom: 'Yao', telephone: '0566778899', motDePasse: 'Promo-essai-2027' })).body.jeton;
  const el = { Authorization: `Bearer ${t}` };
  assert.deepEqual((await request(app).get('/api/moi/promo').set(el)).body, { inscrit: false });
  assert.equal((await request(app).get('/api/moi/promo')).status, 401);
  const r = await request(app).post('/api/promo/inscriptions').set(el).send({ prenom: 'Koffi', nom: 'Yao', telephone: '0566778899', commune: 'Cocody' });
  assert.equal(r.status, 201);
  const m = (await request(app).get('/api/moi/promo').set(el)).body;
  assert.equal(m.inscrit, true);
  assert.equal(m.statut, 'a_rappeler');
  // Même compte, autre numéro : refusé.
  const d = await request(app).post('/api/promo/inscriptions').set(el).send({ prenom: 'Koffi', nom: 'Yao', telephone: '0101020304', commune: 'Cocody' });
  assert.equal(d.status, 409);
  assert.equal(d.body.statut, 'a_rappeler');
  const liste = await request(app).get('/api/gestion/inscriptions-promo').set('Authorization', `Bearer ${adminTok}`);
  assert.ok(liste.body.find((x) => x.prenom === 'Koffi').eleveId);
});

test('bannière publicitaire : réglée par l\'administrateur, lue par l\'appli', async () => {
  const adm = { Authorization: `Bearer ${adminTok}` };
  assert.deepEqual((await request(app).get('/api/config')).body.banniere, { active: false, texte: '', lien: '' });
  assert.equal((await request(app).put('/api/gestion/config').set(adm).send({ telephoneAide: '', banniereActive: true, banniereTexte: 'Lavage auto -20 %', banniereLien: 'http://pas-sur.ci' })).status, 400);
  assert.equal((await request(app).put('/api/gestion/config').set(adm).send({ telephoneAide: '', banniereActive: true, banniereTexte: 'Lavage auto -20 %', banniereLien: 'https://exemple.ci/promo' })).status, 200);
  assert.deepEqual((await request(app).get('/api/config')).body.banniere, { active: true, texte: 'Lavage auto -20 %', lien: 'https://exemple.ci/promo' });
  assert.ok((await request(app).get('/api/gestion/images').set(adm)).body.some((r) => r.cle === 'banniere'));
});

test('cours de théorie : modifiés dans l\'espace admin, lus par l\'appli, image par leçon', async () => {
  const pub = await request(app).get('/api/cours');
  assert.equal(pub.status, 200);
  assert.ok(pub.body.cours.length >= 5);
  const g = await request(app).get('/api/gestion/cours').set('Authorization', `Bearer ${adminTok}`);
  assert.equal(g.status, 200);
  assert.equal(g.body.personnalises, false);
  assert.equal((await request(app).get('/api/gestion/cours').set('Authorization', `Bearer ${ecoleTok}`)).status, 403);
  const cours = g.body.cours.map(({ image, ...c }) => ({ ...c, lessons: c.lessons.map(({ image: _, ...l }) => l) }));
  // Nouveau cours en premier, un cours masqué, une leçon ajoutée.
  cours.forEach((c, i) => { c.ordre = i + 2; });
  cours[1].actif = false;
  cours.push({ id: 'permis', titre: 'Permis de conduire', icon: 'doc', couleur: '#1D4ED8', ordre: 1, actif: true, lessons: [
    { id: 'documents', titre: 'Documents à fournir', minutes: 5, ordre: 1, actif: true, blocks: [{ t: 'p', text: 'Pièce d\'identité et photos.' }, { t: 'list', items: ['CNI', '4 photos'] }] },
  ] });
  assert.equal((await request(app).put('/api/gestion/cours').set('Authorization', `Bearer ${adminTok}`).send({ cours: [...cours, { ...cours[0] }] })).status, 400, 'doublon refusé');
  assert.equal((await request(app).put('/api/gestion/cours').set('Authorization', `Bearer ${adminTok}`).send({ cours: [{ ...cours[0], icon: 'inconnue' }] })).status, 400);
  const ok = await request(app).put('/api/gestion/cours').set('Authorization', `Bearer ${adminTok}`).send({ cours });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  const lu = (await request(app).get('/api/cours')).body.cours;
  assert.equal(lu[0].id, 'permis');
  assert.equal(lu[0].couleur, '#1D4ED8');
  assert.equal(lu.length, cours.length - 1, 'le cours masqué n\'est pas envoyé');
  // Image d'une leçon.
  const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
  const im = await request(app).put('/api/gestion/images/lecon-documents').set('Authorization', `Bearer ${adminTok}`).set('Content-Type', 'image/png').send(png);
  assert.equal(im.status, 200);
  assert.equal((await request(app).put('/api/gestion/images/lecon-inconnue').set('Authorization', `Bearer ${adminTok}`).set('Content-Type', 'image/png').send(png)).status, 404);
  const lu2 = (await request(app).get('/api/cours')).body.cours;
  assert.match(lu2[0].lessons[0].image, /^\/api\/images\/lecon-documents\?v=/);
});

test('questions et séries : modifiées dans l\'espace admin, lues par l\'appli', async () => {
  const pub = await request(app).get('/api/contenu/questions');
  assert.equal(pub.status, 200);
  assert.equal(pub.body.personnalises, false);
  const nb = pub.body.questions.length;
  assert.ok(nb > 50 && pub.body.series.length > 3);
  const auth = { Authorization: `Bearer ${adminTok}` };
  assert.equal((await request(app).get('/api/gestion/questions').set('Authorization', `Bearer ${ecoleTok}`)).status, 403);
  const serie = pub.body.series[0].id;
  // Bonne réponse hors de la liste : refusée.
  assert.equal((await request(app).post('/api/gestion/questions').set(auth).send({ theme: serie, q: 'Question ?', choices: ['Oui', 'Non'], good: [2], why: 'Parce que.' })).status, 400);
  const q = await request(app).post('/api/gestion/questions').set(auth).send({ theme: serie, q: 'Faut-il allumer ses feux la nuit ?', choices: ['Oui', 'Non'], good: [0], why: 'Pour voir et être vu.' });
  assert.equal(q.status, 201);
  let p = await request(app).get('/api/contenu/questions');
  assert.equal(p.body.questions.length, nb + 1);
  assert.ok(p.body.questions.some((x) => x.id === q.body.id && x.q === 'Faut-il allumer ses feux la nuit ?'));
  // Question désactivée puis série désactivée : plus envoyées à l'appli.
  assert.equal((await request(app).put(`/api/gestion/questions/${q.body.id}`).set(auth).send({ theme: serie, q: 'Faut-il allumer ses feux la nuit ?', choices: ['Oui', 'Non'], good: [0], why: 'Pour voir.', actif: false })).status, 200);
  p = await request(app).get('/api/contenu/questions');
  assert.equal(p.body.questions.length, nb);
  const s = (await request(app).get('/api/gestion/series').set(auth)).body.series.find((x) => x.id === serie);
  assert.ok(s.questions >= 1);
  assert.equal((await request(app).put(`/api/gestion/series/${serie}`).set(auth).send({ titre: s.titre, icon: s.icon, actif: false })).status, 200);
  p = await request(app).get('/api/contenu/questions');
  assert.ok(!p.body.series.some((x) => x.id === serie));
  assert.ok(!p.body.questions.some((x) => x.theme === serie));
  await request(app).put(`/api/gestion/series/${serie}`).set(auth).send({ titre: s.titre, icon: s.icon, actif: true });
  assert.equal((await request(app).delete(`/api/gestion/questions/${q.body.id}`).set(auth)).status, 200);
});

test('tentatives, notifications, messages et attestations', async () => {
  const el = await request(app).post('/api/auth/inscription').send({ prenom: 'Essai', nom: 'Suivi', telephone: '0505050599', motDePasse: 'eleve-secret-9' });
  const tok = el.body.jeton;
  const id = el.body.utilisateur.id;
  const e = { Authorization: `Bearer ${tok}` };
  const a = { Authorization: `Bearer ${adminTok}` };
  await request(app).patch('/api/moi').set(e).send({ autoEcoleId: 'lagune' });
  await request(app).put('/api/moi/progression').set(e).send({ etat: {}, resume: { preparation: 40, vues: 20, reussies: 15, examens: 1, lecons: 2, heuresConduite: 0,
    examensListe: [{ le: '2026-12-20T10:00:00.000Z', score: 36, total: 40, secondes: 1500 }],
    seriesListe: [{ le: '2026-12-21T10:00:00.000Z', nom: 'Teste ton niveau', type: 'niveau', score: 7, total: 10, secondes: 180 }] } });
  const t = await request(app).get('/api/gestion/tentatives').set(a);
  const mes = t.body.filter((x) => x.eleveId === id);
  assert.equal(mes.length, 2);
  assert.deepEqual(mes.map((x) => [x.serie, x.pourcentage, x.reussi]), [['Teste ton niveau', 70, false], ['Examen blanc', 90, true]]);

  // Notification à tous puis lue par l'élève.
  assert.equal((await request(app).post('/api/gestion/notifications').set(a).send({ titre: 'Bienvenue', message: 'Bonne révision', type: 'general', cible: 'eleve' })).status, 400);
  const n = await request(app).post('/api/gestion/notifications').set(a).send({ titre: 'Bienvenue', message: 'Bonne révision', type: 'general', cible: 'eleve', eleveId: id });
  assert.equal(n.status, 201);
  let mn = await request(app).get('/api/moi/notifications').set(e);
  assert.deepEqual(mn.body.map((x) => [x.titre, x.lu]).filter(([t]) => !t.startsWith('Bienvenue sur Mondial Code')), [['Bienvenue', false]]);
  await request(app).post('/api/moi/notifications/lues').set(e);
  mn = await request(app).get('/api/moi/notifications').set(e);
  assert.equal(mn.body[0].lu, true);
  const ln = (await request(app).get('/api/gestion/notifications').set(a)).body.find((x) => x.id === n.body.id);
  assert.equal(ln.lues, 1);

  // Messages : l'élève écrit, l'auto-école de l'élève répond, une autre ne voit rien.
  assert.equal((await request(app).post('/api/moi/messages').set(e).send({ texte: 'Bonjour, quand commence la conduite ?' })).status, 201);
  const fils = await request(app).get('/api/gestion/messages').set({ Authorization: `Bearer ${ecoleTok}` });
  const f = fils.body.find((x) => x.eleveId === id);
  assert.equal(f.nonLus, 1);
  assert.equal((await request(app).post(`/api/gestion/messages/${id}`).set({ Authorization: `Bearer ${ecoleTok}` }).send({ texte: 'Dès lundi.' })).status, 201);
  const m = await request(app).get('/api/moi/messages').set(e);
  assert.deepEqual(m.body.map((x) => [x.de, x.texte]), [['eleve', 'Bonjour, quand commence la conduite ?'], ['equipe', 'Dès lundi.']]);
  assert.equal((await request(app).get('/api/gestion/messages').set(a)).body.find((x) => x.eleveId === id).nonLus, 0);

  // Attestation de formation.
  const at = await request(app).post('/api/gestion/attestations').set(a).send({ eleveId: id, categorie: 'B', heures: 20, lecons: 12 });
  assert.equal(at.status, 201);
  assert.match(at.body.numero, /^MC-ATT-\d{4}-\d{5}$/);
  assert.equal((await request(app).get('/api/moi/attestations').set(e)).body.length, 1);
  // Suppression du compte : messages et attestations effacés.
  await request(app).delete('/api/moi').set(e);
  assert.ok(!(await request(app).get('/api/gestion/messages').set(a)).body.some((x) => x.eleveId === id));
  assert.ok(!(await request(app).get('/api/gestion/attestations').set(a)).body.some((x) => x.eleveId === id));
});

test('moniteurs et véhicules : par auto-école, affectés à une commande et visibles par l\'élève', async () => {
  const a = { Authorization: `Bearer ${adminTok}` };
  const eco = { Authorization: `Bearer ${ecoleTok}` };
  const mons = await request(app).get('/api/gestion/moniteurs').set(eco);
  assert.ok(mons.body.length >= 1 && mons.body.every((x) => x.autoEcoleId === 'lagune'));
  // Une auto-école ne crée pas de moniteur chez une autre.
  assert.equal((await request(app).post('/api/gestion/moniteurs').set(eco).send({ prenom: 'X', nom: 'Y', autoEcoleId: 'plateau' })).status, 400);
  const v = await request(app).post('/api/gestion/vehicules').set(eco).send({ marque: 'Toyota', modele: 'Corolla', immatriculation: 'TEST-99', boite: 'manuelle', autoEcoleId: 'lagune' });
  assert.equal(v.status, 201);
  const el = await request(app).post('/api/auth/inscription').send({ prenom: 'Essai', nom: 'Parc', telephone: '0505050598', motDePasse: 'eleve-secret-8' });
  const e = { Authorization: `Bearer ${el.body.jeton}` };
  await request(app).patch('/api/moi').set(e).send({ autoEcoleId: 'lagune' });
  const d = await request(app).post('/api/moi/demandes').set(e).send({ type: 'vehicule', autoEcoleId: 'lagune', date: demain(), creneau: '09:00', boite: 'manuelle', duree: 1 });
  assert.equal(d.status, 201);
  const autre = (await request(app).get('/api/gestion/vehicules').set(a)).body.find((x) => x.autoEcoleId === 'plateau');
  assert.equal((await request(app).patch(`/api/gestion/demandes/${d.body.id}`).set(eco).send({ statut: 'confirmee', vehiculeId: autre.id })).status, 400);
  const ok = await request(app).patch(`/api/gestion/demandes/${d.body.id}`).set(eco).send({ statut: 'confirmee', moniteurId: mons.body[0].id, vehiculeId: v.body.id });
  assert.equal(ok.status, 200);
  const vue = (await request(app).get('/api/moi/demandes').set(e)).body.find((x) => x.id === d.body.id);
  assert.deepEqual(vue.vehicule, { marque: 'Toyota', modele: 'Corolla', immatriculation: 'TEST-99', boite: 'manuelle' });
  assert.equal(vue.moniteur.prenom, mons.body[0].prenom);
  assert.equal(vue.moniteur.telephone, undefined);
});

test('notes données par l\'auto-école, visibles par l\'élève, avec notification', async () => {
  const eco = { Authorization: `Bearer ${ecoleTok}` };
  const el = await request(app).post('/api/auth/inscription').send({ prenom: 'Essai', nom: 'Notes', telephone: '0505050577', motDePasse: 'eleve-secret-9' });
  const e = { Authorization: `Bearer ${el.body.jeton}` };
  const id = el.body.utilisateur.id;
  // Élève d'une autre auto-école : refusé.
  assert.equal((await request(app).post('/api/gestion/notes').set(eco).send({ eleveId: id, note: 14, domaine: 'conduite' })).status, 400);
  await request(app).patch('/api/moi').set(e).send({ autoEcoleId: 'lagune' });
  assert.equal((await request(app).post('/api/gestion/notes').set(eco).send({ eleveId: id, note: 21, domaine: 'conduite' })).status, 400);
  assert.equal((await request(app).post('/api/gestion/notes').set(eco).send({ eleveId: id, note: 13.3, domaine: 'conduite' })).status, 400);
  const mon = (await request(app).get('/api/gestion/moniteurs').set(eco)).body[0];
  const n = await request(app).post('/api/gestion/notes').set(eco).send({ eleveId: id, note: 14.5, domaine: 'manoeuvres', commentaire: 'Bon créneau, regarder plus les rétroviseurs.', moniteurId: mon.id });
  assert.equal(n.status, 201);
  const mes = (await request(app).get('/api/moi/notes').set(e)).body;
  assert.equal(mes.length, 1);
  assert.equal(mes[0].note, 14.5);
  assert.equal(mes[0].parNom, `${mon.prenom} ${mon.nom}`);
  const notifs = (await request(app).get('/api/moi/notifications').set(e)).body;
  assert.ok(notifs.some((x) => x.type === 'note' && x.message.includes('14,5/20')));
  assert.equal((await request(app).get('/api/gestion/notes').set(eco)).body.filter((x) => x.eleveId === id).length, 1);
  assert.equal((await request(app).delete(`/api/gestion/notes/${n.body.id}`).set(eco)).status, 200);
  assert.equal((await request(app).get('/api/moi/notes').set(e)).body.length, 0);
});

test('paiement Wave déclaré par l\'élève, validé dans l\'admin : reçu, notification et reste à payer', async () => {
  const a = { Authorization: `Bearer ${adminTok}` };
  await request(app).put('/api/gestion/config').set(a).send({ telephoneAide: '0788005332', waveNumero: '0707070707', waveLien: 'https://pay.wave.com/m/exemple', orangeNumero: '0707070708' });
  const conf = (await request(app).get('/api/config')).body;
  assert.equal(conf.paiement.wave.numero, '0707070707');
  assert.equal(conf.telephoneAide, '2250788005332');
  const el = await request(app).post('/api/auth/inscription').send({ prenom: 'Essai', nom: 'Wave', telephone: '0505050566', motDePasse: 'eleve-secret-7' });
  const e = { Authorization: `Bearer ${el.body.jeton}` };
  const c = await request(app).post('/api/moi/commandes').set(e).send({ formuleId: 'abcde', mode: '3x' });
  assert.equal(c.status, 201);
  const cid = c.body.id ?? c.body.commande?.id;
  assert.equal((await request(app).post(`/api/moi/commandes/${cid}/declarations`).set(e).send({ moyen: 'wave', montant: 200000, reference: 'T1', telephone: '0505050566' })).status, 400);
  const d = await request(app).post(`/api/moi/commandes/${cid}/declarations`).set(e).send({ moyen: 'wave', montant: 50000, reference: 'WAVE-ABC-123', telephone: '0505050566' });
  assert.equal(d.status, 201);
  assert.equal((await request(app).post(`/api/moi/commandes/${cid}/declarations`).set(e).send({ moyen: 'wave', montant: 50000, reference: 'wave-abc-123', telephone: '0505050566' })).status, 409);
  const liste = (await request(app).get('/api/gestion/declarations').set(a)).body;
  const x = liste.find((y) => y.reference === 'WAVE-ABC-123');
  assert.equal(x.statut, 'a_verifier');
  assert.equal((await request(app).get('/api/gestion/resume').set(a)).body.paiementsDeclares >= 1, true);
  const v = await request(app).post(`/api/gestion/declarations/${x.id}`).set(a).send({ decision: 'valider' });
  assert.equal(v.status, 200);
  assert.equal(v.body.commande.reste, 60000);
  assert.match(v.body.versement.recu, /^MC-/);
  assert.equal((await request(app).post(`/api/gestion/declarations/${x.id}`).set(a).send({ decision: 'valider' })).status, 409);
  const notifs = (await request(app).get('/api/moi/notifications').set(e)).body;
  assert.ok(notifs.some((n) => n.type === 'paiement' && n.message.includes('50 000 F') && n.message.includes('Reste à payer : 60 000 F')));
  const p = (await request(app).get('/api/moi/paiements').set(e)).body;
  assert.equal(p.acces, true);
  // Une déclaration refusée prévient l'élève.
  const d2 = await request(app).post(`/api/moi/commandes/${cid}/declarations`).set(e).send({ moyen: 'orange', montant: 30000, reference: 'OM-999', telephone: '0505050566' });
  const r = await request(app).post(`/api/gestion/declarations/${d2.body.id}`).set(a).send({ decision: 'refuser', motif: 'Référence introuvable.' });
  assert.equal(r.status, 200);
  assert.ok((await request(app).get('/api/moi/notifications').set(e)).body.some((n) => n.titre === 'Paiement non confirmé'));
});

test('sécurité : mot de passe facile refusé, blocage après 5 essais faux, jeton falsifié refusé, rôle relu à chaque appel', async () => {
  // Appli neuve : la limite par adresse des autres tests ne compte pas ici.
  const dir = await mkdtemp(path.join(tmpdir(), 'code-sec-'));
  const st = await createStore({ file: path.join(dir, 'db.json'), demo: true });
  await st.update((d) => { d.utilisateurs.push({ id: 'adm', role: 'admin', prenom: 'A', nom: 'D', telephone: '0101010101', motDePasse: hashPassword('admin-secret-1'), actif: true, creeLe: 'x' }); });
  const app = createApp({ store: st, jwtSecret: SECRET });
  assert.equal((await request(app).post('/api/auth/inscription').send({ prenom: 'A', nom: 'B', telephone: '0709090901', motDePasse: '12345678' })).status, 400);
  assert.equal((await request(app).post('/api/auth/inscription').send({ prenom: 'A', nom: 'B', telephone: '0709090901', motDePasse: '0709090901' })).status, 400);
  const ok = await request(app).post('/api/auth/inscription').send({ prenom: 'A', nom: 'B', telephone: '0709090901', motDePasse: 'Bonne-route-2027' });
  assert.equal(ok.status, 201);
  for (let i = 0; i < 5; i++) assert.equal((await request(app).post('/api/auth/connexion').send({ telephone: '0709090901', motDePasse: 'faux-' + i })).status, 401);
  // Même le bon mot de passe est refusé pendant le blocage.
  assert.equal((await request(app).post('/api/auth/connexion').send({ telephone: '0709090901', motDePasse: 'Bonne-route-2027' })).status, 429);
  // Jeton signé avec une autre clé, ou sans signature : refusé.
  const jwt = (await import('jsonwebtoken')).default;
  const faux = jwt.sign({ sub: 'adm', role: 'admin', v: 0 }, 'une-autre-cle-de-32-caracteres-au-moins!', { issuer: 'mondial-code' });
  assert.equal((await request(app).get('/api/gestion/equipe').set({ Authorization: `Bearer ${faux}` })).status, 401);
  const sansSig = jwt.sign({ sub: 'adm', role: 'admin', v: 0 }, '', { algorithm: 'none', issuer: 'mondial-code' });
  assert.equal((await request(app).get('/api/gestion/equipe').set({ Authorization: `Bearer ${sansSig}` })).status, 401);
  // Un élève ne peut pas se donner l'accès ni enregistrer un paiement lui-même.
  const t = { Authorization: `Bearer ${ok.body.jeton}` };
  await request(app).patch('/api/moi').set(t).send({ acces: true, role: 'admin' });
  const moi = await request(app).get('/api/moi').set(t);
  assert.equal(moi.body.role, 'eleve');
  assert.equal(moi.body.acces, false);
  const cmd = await request(app).post('/api/moi/commandes').set(t).send({ formuleId: 'abcde', mode: '3x' });
  assert.equal((await request(app).post(`/api/gestion/paiements/${cmd.body.id}/versements`).set(t).send({ montant: 110000, moyen: 'Wave' })).status, 403);
  assert.equal((await request(app).post(`/api/moi/commandes/${cmd.body.id}/declarations`).set(t).send({ moyen: 'wave', montant: 999999, reference: 'TX-FAUX-1', telephone: '0709090901' })).status, 400);
});

test('https obligatoire : le contrôle de santé de l\'hébergeur passe en http, le reste est refusé', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'code-https-'));
  const s = await createStore({ file: path.join(dir, 'db.json') });
  const app = createApp({ store: s, jwtSecret: 'x'.repeat(40), forceHttps: true, trustProxy: 1 });
  assert.equal((await request(app).get('/api/sante')).status, 200);
  assert.equal((await request(app).get('/api/config')).status, 403);
  assert.equal((await request(app).get('/api/config').set('X-Forwarded-Proto', 'https')).status, 200);
});
