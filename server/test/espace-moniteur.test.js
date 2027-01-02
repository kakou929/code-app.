// Espace moniteur : compte créé par l'admin, numéro de moniteur, disponibilités, réservation par l'élève,
// acceptation, leçon faite, revenus, avis, élèves suivis, commentaire et « prêt pour l'examen ».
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

async function prep() {
  const dir = await mkdtemp(path.join(tmpdir(), 'code-moniteur-'));
  const store = await createStore({ file: path.join(dir, 'db.json'), demo: true });
  await store.update((d) => { d.utilisateurs.push({ id: 'adm', role: 'admin', prenom: 'A', nom: 'D', telephone: '0101010101', motDePasse: hashPassword('admin-secret-1'), actif: true, creeLe: 'x' }); });
  const app = createApp({ store, jwtSecret: SECRET });
  const adm = { Authorization: `Bearer ${(await request(app).post('/api/auth/connexion').send({ telephone: '0101010101', motDePasse: 'admin-secret-1' })).body.jeton}` };
  const r = await request(app).post('/api/auth/inscription').send({ prenom: 'Awa', nom: 'Koné', telephone: '0707070707', motDePasse: 'Bonne-route-2027' });
  const el = { Authorization: `Bearer ${r.body.jeton}` };
  const ecole = store.data.autoEcoles[0].id;
  return { app, store, adm, el, eleveId: r.body.utilisateur.id, ecole };
}

test('moniteur : compte, numéro, disponibilités, réservation par numéro, leçon faite, avis et revenus', async () => {
  const { app, store, adm, el, eleveId, ecole } = await prep();
  const m = await request(app).post('/api/gestion/moniteurs').set(adm).send({ prenom: 'Yao', nom: 'Kouassi', telephone: '0505050505', autoEcoleId: ecole, categories: ['B'] });
  assert.equal(m.status, 201);
  const liste = (await request(app).get('/api/gestion/moniteurs-comptes').set(adm)).body;
  const fiche = liste.find((x) => x.id === m.body.id);
  assert.match(fiche.numero, /^\d{5}$/);
  assert.equal(fiche.compte, null);
  assert.equal((await request(app).post(`/api/gestion/moniteurs/${m.body.id}/compte`).set(el)).status, 403);
  const c = await request(app).post(`/api/gestion/moniteurs/${m.body.id}/compte`).set(adm);
  assert.equal(c.status, 201);
  assert.equal(c.body.numero, fiche.numero);

  const cx = await request(app).post('/api/auth/connexion').send({ telephone: '0505050505', motDePasse: c.body.motDePasseProvisoire });
  assert.equal(cx.status, 200);
  assert.equal(cx.body.utilisateur.role, 'moniteur');
  assert.equal(cx.body.utilisateur.aChanger, true);
  const mo = { Authorization: `Bearer ${cx.body.jeton}` };
  assert.equal((await request(app).get('/api/gestion/eleves').set(mo)).status, 403, 'pas d\'accès à l\'espace admin');
  const moi = (await request(app).get('/api/moniteur/moi').set(mo)).body;
  assert.equal(moi.moniteur.numero, fiche.numero);
  assert.equal(moi.prixLecon, 5000);

  // Disponibilités : tous les jours de 8 h à 12 h.
  assert.equal((await request(app).put('/api/moniteur/disponibilites').set(mo).send({ disponibilites: [{ jour: 1, debut: '10:00', fin: '10:30' }] })).status, 400);
  const dispo = [1, 2, 3, 4, 5, 6, 7].map((jour) => ({ jour, debut: '08:00', fin: '12:00' }));
  assert.equal((await request(app).put('/api/moniteur/disponibilites').set(mo).send({ disponibilites: dispo })).status, 200);

  // L'élève tape le numéro et voit les créneaux libres.
  assert.equal((await request(app).get('/api/moniteurs/numero/00000').set(el)).status, 404);
  const v = await request(app).get(`/api/moniteurs/numero/${fiche.numero}`).set(el);
  assert.equal(v.status, 200);
  assert.equal(v.body.prenom, 'Yao');
  assert.ok(v.body.creneaux.length >= 13);
  const { date, heures } = v.body.creneaux[1];
  assert.deepEqual(heures, ['08:00', '09:00', '10:00', '11:00']);
  const d = await request(app).post('/api/moi/lecons').set(el).send({ numero: fiche.numero, date, heure: '09:00', lieu: 'Cocody, pharmacie du carrefour' });
  assert.equal(d.status, 201);
  assert.equal(d.body.statut, 'a_valider', "la demande attend d'abord l'espace admin");
  assert.equal((await request(app).post('/api/moi/lecons').set(el).send({ numero: fiche.numero, date, heure: '09:00' })).status, 409, 'créneau déjà pris');
  assert.ok(!(await request(app).get(`/api/moniteurs/numero/${fiche.numero}`).set(el)).body.creneaux.find((x) => x.date === date).heures.includes('09:00'));

  // Le moniteur ne voit rien tant que l'admin n'a pas validé.
  assert.equal((await request(app).get('/api/moniteur/resume').set(mo)).body.demandes.length, 0);
  assert.equal((await request(app).get('/api/moniteur/lecons').set(mo)).body.length, 0);
  assert.equal((await request(app).get('/api/gestion/resume').set(adm)).body.leconsAValider, 1);
  const aValider = (await request(app).get('/api/gestion/lecons').set(adm)).body;
  assert.equal(aValider[0].statut, 'a_valider');
  assert.equal(aValider[0].eleve.prenom, 'Awa');
  assert.equal((await request(app).post(`/api/gestion/lecons/${d.body.id}/valider`).set(el)).status, 403, 'un élève ne valide pas');
  const val = await request(app).post(`/api/gestion/lecons/${d.body.id}/valider`).set(adm).send({});
  assert.equal(val.status, 200);
  assert.equal(val.body.statut, 'demandee');
  assert.ok(store.data.notifications.some((n) => n.eleveId === eleveId && n.titre === 'Demande de leçon validée'));
  assert.equal((await request(app).post(`/api/gestion/lecons/${d.body.id}/valider`).set(adm).send({})).status, 409, 'déjà traitée');

  // Le moniteur accepte, puis marque la leçon faite.
  const r1 = (await request(app).get('/api/moniteur/resume').set(mo)).body;
  assert.equal(r1.demandes.length, 1);
  assert.equal(r1.demandes[0].eleve, 'Awa Koné');
  assert.equal((await request(app).patch(`/api/moniteur/lecons/${d.body.id}`).set(mo).send({ action: 'faite' })).status, 409, 'pas faite avant d\'être acceptée');
  assert.equal((await request(app).patch(`/api/moniteur/lecons/${d.body.id}`).set(mo).send({ action: 'accepter' })).body.statut, 'acceptee');
  assert.ok(store.data.notifications.some((n) => n.eleveId === eleveId && n.titre === 'Leçon acceptée'));
  assert.equal((await request(app).post(`/api/moi/lecons/${d.body.id}/avis`).set(el).send({ note: 5 })).status, 409, 'avis seulement après la leçon');
  await store.update((x) => { x.lecons[0].date = x.lecons[0].date.slice(0, 7) + '-01'; });
  assert.equal((await request(app).patch(`/api/moniteur/lecons/${d.body.id}`).set(mo).send({ action: 'faite', commentaire: 'Bons rétroviseurs.' })).body.statut, 'faite');
  const r2 = (await request(app).get('/api/moniteur/resume').set(mo)).body;
  assert.equal(r2.revenusMois, 5000);
  assert.equal(r2.leconsMois, 1);
  assert.equal((await request(app).post(`/api/moi/lecons/${d.body.id}/avis`).set(el).send({ note: 5, texte: 'Très patient' })).status, 200);
  assert.deepEqual((await request(app).get('/api/moniteur/moi').set(mo)).body.avis.moyenne, 5);
  const mes = (await request(app).get('/api/moi/lecons').set(el)).body;
  assert.equal(mes[0].moniteur.numero, fiche.numero);
  assert.equal(mes[0].avis.note, 5);

  // Élèves suivis, commentaire, prêt pour l'examen.
  const eleves = (await request(app).get('/api/moniteur/eleves').set(mo)).body;
  assert.equal(eleves.length, 1);
  assert.equal(eleves[0].leconsFaites, 1);
  assert.equal((await request(app).post(`/api/moniteur/eleves/${eleveId}/commentaire`).set(mo).send({ commentaire: 'Travailler le créneau.' })).status, 201);
  assert.equal((await request(app).post(`/api/moniteur/eleves/${eleveId}/pret`).set(mo).send({ pret: true })).body.pret, true);
  assert.ok(store.data.notifications.some((n) => n.eleveId === eleveId && n.titre === 'Prêt pour l\'examen'));
  assert.equal((await request(app).post('/api/moniteur/eleves/inconnu/pret').set(mo).send({ pret: true })).status, 404);
  const notes = (await request(app).get('/api/moi/notes').set(el)).body;
  assert.ok(notes.some((n) => n.commentaire === 'Travailler le créneau.'));

  // Le moniteur prévoit une leçon, la déplace, puis l'annule.
  const demain = v.body.creneaux[2].date;
  const p = await request(app).post('/api/moniteur/lecons').set(mo).send({ eleveId, date: demain, heure: '10:00' });
  assert.equal(p.status, 201);
  assert.equal((await request(app).post('/api/moniteur/lecons').set(mo).send({ eleveId, date: demain, heure: '10:30' })).status, 409, 'chevauchement');
  assert.equal((await request(app).patch(`/api/moniteur/lecons/${p.body.id}`).set(mo).send({ action: 'deplacer', date: demain, heure: '11:00' })).body.heure, '11:00');
  assert.equal((await request(app).patch(`/api/moniteur/lecons/${p.body.id}`).set(mo).send({ action: 'annuler' })).body.statut, 'annulee');

  // Fiche désactivée : l'espace moniteur se ferme.
  await store.update((x) => { x.moniteurs.find((y) => y.id === m.body.id).actif = false; });
  assert.equal((await request(app).get('/api/moniteur/moi').set(mo)).status, 403);
  assert.ok(!(await request(app).get('/api/gestion/equipe').set(adm)).body.some((u) => u.role === 'moniteur'), 'les moniteurs ne sont pas dans Mon équipe');
});

test('moniteur : code d\'accès à 6 chiffres, numéro déjà utilisé par l\'équipe relié à la fiche, liste publique avec photo', async () => {
  const { app, adm, el, ecole } = await prep();
  // Le gérant est aussi moniteur : sa fiche porte le même numéro que son compte admin.
  const m = await request(app).post('/api/gestion/moniteurs').set(adm).send({ prenom: 'Parfait', nom: 'Kakou', telephone: '01 01 01 01 01', autoEcoleId: ecole, categories: ['B'] });
  const c = await request(app).post(`/api/gestion/moniteurs/${m.body.id}/compte`).set(adm);
  assert.equal(c.status, 200);
  assert.equal(c.body.relie, true);
  assert.equal(c.body.motDePasseProvisoire, null);
  const cx = await request(app).post('/api/auth/connexion').send({ telephone: '0101010101', motDePasse: 'admin-secret-1' });
  assert.equal(cx.body.utilisateur.role, 'admin');
  assert.equal(cx.body.utilisateur.moniteurId, m.body.id);
  const moi = await request(app).get('/api/moniteur/moi').set({ Authorization: `Bearer ${cx.body.jeton}` });
  assert.equal(moi.status, 200);
  assert.equal(moi.body.moniteur.prenom, 'Parfait');
  assert.equal((await request(app).get('/api/moniteur/moi').set(el)).status, 403, 'un élève non relié n\'entre pas');
  const fiches = (await request(app).get('/api/gestion/moniteurs-comptes').set(adm)).body;
  assert.equal(fiches.find((x) => x.id === m.body.id).compte.relie, true);

  // Nouveau moniteur : code d'accès à 6 chiffres.
  const m2 = await request(app).post('/api/gestion/moniteurs').set(adm).send({ prenom: 'Guy', nom: 'Bamba', telephone: '0102020520', autoEcoleId: ecole, categories: ['B'] });
  const c2 = await request(app).post(`/api/gestion/moniteurs/${m2.body.id}/compte`).set(adm);
  assert.equal(c2.status, 201);
  assert.match(c2.body.motDePasseProvisoire, /^\d{6}$/);
  assert.equal((await request(app).post('/api/auth/connexion').send({ telephone: '01 02 02 05 20', motDePasse: c2.body.motDePasseProvisoire })).status, 200);

  // Photo du moniteur, puis liste publique des moniteurs.
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a3a10000000049454e44ae426082', 'hex');
  assert.equal((await request(app).put(`/api/gestion/images/moniteur-${m2.body.id}`).set(adm).set('Content-Type', 'image/png').send(png)).status, 200);
  const liste = (await request(app).get('/api/moniteurs')).body;
  const guy = liste.find((x) => x.id === m2.body.id);
  assert.match(guy.photo, new RegExp(`^/api/images/moniteur-${m2.body.id}\\?v=`));
  assert.match(guy.numero, /^\d{5}$/);
  assert.equal(guy.autoEcole.id, ecole);
  assert.equal((await request(app).get(guy.photo)).status, 200);
  assert.ok((await request(app).get(`/api/moniteurs?autoEcoleId=${ecole}`)).body.length >= 2);
});

test("réservation refusée par l'admin : le moniteur ne la voit jamais ; tous les échanges visibles dans l'admin", async () => {
  const { app, store, adm, el, eleveId, ecole } = await prep();
  const m = await request(app).post('/api/gestion/moniteurs').set(adm).send({ prenom: 'Fabrice', nom: 'Kouassi', telephone: '0506060606', autoEcoleId: ecole, categories: ['B'] });
  const c = await request(app).post(`/api/gestion/moniteurs/${m.body.id}/compte`).set(adm);
  const cx = await request(app).post('/api/auth/connexion').send({ telephone: '0506060606', motDePasse: c.body.motDePasseProvisoire });
  const mo = { Authorization: `Bearer ${cx.body.jeton}` };
  await request(app).put('/api/moniteur/disponibilites').set(mo).send({ disponibilites: [1, 2, 3, 4, 5, 6, 7].map((jour) => ({ jour, debut: '08:00', fin: '12:00' })) });
  const v = (await request(app).get(`/api/moniteurs/numero/${c.body.numero}`).set(el)).body;
  const d = await request(app).post('/api/moi/lecons').set(el).send({ numero: c.body.numero, date: v.creneaux[1].date, heure: '10:00' });
  assert.equal(d.body.statut, 'a_valider');
  const ref = await request(app).post(`/api/gestion/lecons/${d.body.id}/refuser`).set(adm).send({ motif: 'Le moniteur est en congé ce jour-là.' });
  assert.equal(ref.status, 200);
  assert.equal(ref.body.statut, 'refusee');
  assert.equal(ref.body.refuseePar, 'admin');
  assert.equal((await request(app).get('/api/moniteur/lecons').set(mo)).body.length, 0, 'jamais vue par le moniteur');
  const mes = (await request(app).get('/api/moi/lecons').set(el)).body;
  assert.equal(mes[0].motif, 'Le moniteur est en congé ce jour-là.');
  assert.ok(store.data.notifications.some((n) => n.eleveId === eleveId && n.titre === 'Demande de leçon refusée'));
  // Échanges : message de l'élève, réservation, commentaire du moniteur.
  await request(app).post('/api/moi/messages').set(el).send({ texte: 'Bonjour, je veux une leçon samedi.' });
  const ech = (await request(app).get('/api/gestion/echanges').set(adm)).body;
  assert.ok(ech.some((x) => x.type === 'message' && x.texte.includes('samedi')));
  assert.ok(ech.some((x) => x.type === 'reservation' && x.de === 'Awa Koné'));
  assert.equal((await request(app).get('/api/gestion/echanges').set(el)).status, 403);
});
