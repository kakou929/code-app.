// Fonctions ajoutées au tableau de bord admin, liées à l'appli élèves :
// questions et séries du code, tentatives de quiz, notifications, messages avec l'élève,
// attestations de formation, moniteurs et véhicules des auto-écoles.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { requireRole } from './auth.js';
import { validate, rules, ValidationError } from './validate.js';

const lire = (f) => JSON.parse(readFileSync(fileURLToPath(new URL(`./data/${f}`, import.meta.url)), 'utf8'));
let _q, _s;
/** Questions et séries livrées avec l'appli : utilisées tant que l'espace admin ne les a pas modifiées. */
export const questionsDefaut = () => (_q ??= lire('questions-defaut.json').map((q, i) => ({ ...q, sign: q.sign ?? null, ordre: i + 1, actif: true })));
export const seriesDefaut = () => (_s ??= lire('series-defaut.json').map((s, i) => ({ ...s, ordre: i + 1, actif: true })));

export const ICONES_SERIES = ['traffic', 'driver', 'road', 'speed', 'priority', 'danger', 'firstAid', 'shield', 'key', 'doc', 'cours', 'conduite', 'bus', 'flag', 'pin', 'clock', 'bulb', 'star', 'users', 'rain'];
export const TYPES_NOTIF = ['general', 'promo', 'rappel', 'examen', 'paiement', 'note'];
const idOk = (v) => typeof v === 'string' && /^[a-z0-9-]{1,60}$/.test(v);
const parOrdre = (a, b) => (a.ordre ?? 0) - (b.ordre ?? 0);

export function installerExtras(app, { store, db, now, journal, moi, monEcole, listeImages }) {
  const gestion = requireRole('admin', 'gestionnaire', 'support', 'ecole');
  const catalogue = requireRole('admin', 'gestionnaire');
  const equipe = requireRole('admin', 'gestionnaire', 'support');
  const eleve = requireRole('eleve');
  const users = () => new Map(db().utilisateurs.map((u) => [u.id, u]));
  const nomDe = (u) => (u ? `${u.prenom} ${u.nom}` : 'Compte supprimé');
  const elevesVisibles = (req) => { const e = monEcole(req); return db().utilisateurs.filter((u) => u.role === 'eleve' && (!e || u.autoEcoleId === e)); };

  // ——— Questions et séries du code ———
  const toutesSeries = () => db().series ?? seriesDefaut();
  const toutesQuestions = () => db().questions ?? questionsDefaut();
  /** Copie les questions et séries livrées dans la base avant la première modification. */
  const personnaliser = (data) => { data.series ??= structuredClone(seriesDefaut()); data.questions ??= structuredClone(questionsDefaut()); };

  app.get('/api/contenu/questions', (_req, res) => {
    const img = listeImages();
    const series = toutesSeries().filter((s) => s.actif !== false).sort(parOrdre);
    const ouvertes = new Set(series.map((s) => s.id));
    const questions = toutesQuestions().filter((q) => q.actif !== false && ouvertes.has(q.theme)).sort(parOrdre)
      .map(({ ordre, actif, ...q }) => ({ ...q, image: img[`question-${q.id}`] ?? null }));
    res.json({ personnalises: db().questions != null, majLe: db().questionsMajLe ?? null, series: series.map(({ actif, ...s }) => s), questions });
  });

  app.get('/api/gestion/series', catalogue, (_req, res) => {
    const qs = toutesQuestions();
    res.json({ icones: ICONES_SERIES, series: toutesSeries().slice().sort(parOrdre).map((s) => ({ ...s, questions: qs.filter((q) => q.theme === s.id).length, actives: qs.filter((q) => q.theme === s.id && q.actif !== false).length })) });
  });
  const serieSchema = { id: (v) => (v === undefined || idOk(v) ? null : 'identifiant invalide'), titre: rules.text(80), icon: rules.oneOf(ICONES_SERIES), ordre: rules.int(0, 1000, { required: false }), actif: rules.bool({ required: false }) };
  app.post('/api/gestion/series', catalogue, async (req, res) => {
    const b = validate(req.body, serieSchema);
    const id = b.id ?? (b.titre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || `serie-${Date.now()}`);
    if (toutesSeries().some((s) => s.id === id)) return res.status(409).json({ erreur: 'Une série porte déjà cet identifiant.' });
    const s = await store.update((data) => {
      personnaliser(data);
      const x = { id, titre: b.titre, icon: b.icon, ordre: b.ordre ?? data.series.length + 1, actif: b.actif ?? true };
      data.series.push(x); data.questionsMajLe = now(); journal(data, req, 'série ajoutée', id);
      return x;
    });
    res.status(201).json(s);
  });
  app.put('/api/gestion/series/:id', catalogue, async (req, res) => {
    const b = validate(req.body, { titre: rules.text(80), icon: rules.oneOf(ICONES_SERIES), ordre: rules.int(0, 1000, { required: false }), actif: rules.bool({ required: false }) });
    if (!toutesSeries().some((s) => s.id === req.params.id)) return res.status(404).json({ erreur: 'Série introuvable.' });
    const s = await store.update((data) => {
      personnaliser(data);
      const x = data.series.find((y) => y.id === req.params.id);
      Object.assign(x, b); data.questionsMajLe = now(); journal(data, req, 'série modifiée', x.id);
      return x;
    });
    res.json(s);
  });

  const questionSchema = {
    theme: rules.text(60),
    q: rules.text(400),
    choices: (v) => (Array.isArray(v) && v.length >= 2 && v.length <= 5 && v.every((x) => typeof x === 'string' && x.trim() && x.length <= 200) ? null : 'de 2 à 5 réponses'),
    good: (v) => (Array.isArray(v) && v.length >= 1 && v.every((x) => Number.isInteger(x)) && new Set(v).size === v.length ? null : 'au moins une bonne réponse'),
    why: rules.text(800),
    sign: (v) => (v === undefined || v === null || v === '' || idOk(v) ? null : 'panneau invalide'),
    ordre: rules.int(0, 100000, { required: false }),
    actif: rules.bool({ required: false }),
  };
  const verifierQuestion = (b) => {
    if (!toutesSeries().some((s) => s.id === b.theme)) throw new ValidationError({ theme: 'série inconnue' });
    if (b.good.some((i) => i < 0 || i >= b.choices.length)) throw new ValidationError({ good: 'bonne réponse hors de la liste' });
    return { ...b, choices: b.choices.map((x) => x.trim()), good: [...b.good].sort((x, y) => x - y), sign: b.sign || null };
  };
  app.get('/api/gestion/questions', catalogue, (_req, res) => {
    const img = listeImages();
    res.json(toutesQuestions().slice().sort(parOrdre).map((q) => ({ ...q, image: img[`question-${q.id}`] ?? null })));
  });
  app.post('/api/gestion/questions', catalogue, async (req, res) => {
    const b = verifierQuestion(validate(req.body, questionSchema));
    const q = await store.update((data) => {
      personnaliser(data);
      const x = { id: `q-${randomUUID().slice(0, 8)}`, ...b, ordre: b.ordre ?? Math.max(0, ...data.questions.map((y) => y.ordre ?? 0)) + 1, actif: b.actif ?? true };
      data.questions.push(x); data.questionsMajLe = now(); journal(data, req, 'question ajoutée', x.id);
      return x;
    });
    res.status(201).json(q);
  });
  app.put('/api/gestion/questions/:id', catalogue, async (req, res) => {
    const b = verifierQuestion(validate(req.body, questionSchema));
    if (!toutesQuestions().some((q) => q.id === req.params.id)) return res.status(404).json({ erreur: 'Question introuvable.' });
    const q = await store.update((data) => {
      personnaliser(data);
      const x = data.questions.find((y) => y.id === req.params.id);
      Object.assign(x, b); data.questionsMajLe = now(); journal(data, req, 'question modifiée', x.id);
      return x;
    });
    res.json(q);
  });
  app.delete('/api/gestion/questions/:id', catalogue, async (req, res) => {
    if (!toutesQuestions().some((q) => q.id === req.params.id)) return res.status(404).json({ erreur: 'Question introuvable.' });
    await store.update((data) => {
      personnaliser(data);
      data.questions = data.questions.filter((y) => y.id !== req.params.id);
      if (data.images?.[`question-${req.params.id}`]) delete data.images[`question-${req.params.id}`];
      data.questionsMajLe = now(); journal(data, req, 'question supprimée', req.params.id);
    });
    res.json({ ok: true });
  });

  // ——— Tentatives de quiz : examens blancs et séries terminées, envoyés par l'appli ———
  app.get('/api/gestion/tentatives', gestion, (req, res) => {
    const out = [];
    for (const u of elevesVisibles(req)) {
      const r = db().progressions[u.id]?.resume;
      if (!r) continue;
      for (const x of r.examensListe ?? []) out.push({ eleveId: u.id, eleve: nomDe(u), serie: 'Examen blanc', type: 'examen', le: x.le, secondes: x.secondes ?? 0, score: x.score, total: x.total });
      for (const x of r.seriesListe ?? []) out.push({ eleveId: u.id, eleve: nomDe(u), serie: x.nom ?? 'Série', type: x.type ?? 'serie', le: x.le, secondes: x.secondes ?? 0, score: x.score, total: x.total });
    }
    res.json(out.filter((t) => typeof t.le === 'string' && Number.isInteger(t.score) && Number.isInteger(t.total) && t.total > 0)
      .map((t) => ({ ...t, pourcentage: Math.round((100 * t.score) / t.total), reussi: t.type === 'examen' ? t.score >= 35 && t.total === 40 : t.score / t.total >= 0.8 }))
      .sort((a, b) => b.le.localeCompare(a.le)));
  });

  // ——— Notifications envoyées aux élèves ———
  const cibleDe = (n, u) => n.cible === 'tous' || (n.cible === 'ecole' && u.autoEcoleId === n.autoEcoleId) || (n.cible === 'eleve' && u.id === n.eleveId);
  app.get('/api/gestion/notifications', equipe, (_req, res) => {
    const us = users();
    const eleves = db().utilisateurs.filter((u) => u.role === 'eleve');
    res.json((db().notifications ?? []).slice().sort((a, b) => b.creeLe.localeCompare(a.creeLe)).map((n) => {
      const dest = eleves.filter((u) => cibleDe(n, u));
      const destinataire = n.cible === 'tous' ? 'Tous les élèves' : n.cible === 'ecole' ? `Élèves de ${db().autoEcoles.find((a) => a.id === n.autoEcoleId)?.nom ?? 'l\'auto-école'}` : nomDe(us.get(n.eleveId));
      return { ...n, destinataire, destinataires: dest.length, lues: dest.filter((u) => n.lues?.[u.id]).length, parNom: nomDe(us.get(n.par)) };
    }));
  });
  app.post('/api/gestion/notifications', equipe, async (req, res) => {
    const b = validate(req.body, { titre: rules.text(80), message: rules.text(600), type: rules.oneOf(TYPES_NOTIF), cible: rules.oneOf(['tous', 'ecole', 'eleve']), autoEcoleId: rules.text(60, { required: false }), eleveId: rules.text(60, { required: false }) });
    if (b.cible === 'ecole' && !db().autoEcoles.some((a) => a.id === b.autoEcoleId)) throw new ValidationError({ autoEcoleId: 'auto-école inconnue' });
    if (b.cible === 'eleve' && !db().utilisateurs.some((u) => u.id === b.eleveId && u.role === 'eleve')) throw new ValidationError({ eleveId: 'élève inconnu' });
    const n = await store.update((data) => {
      const x = { id: randomUUID(), titre: b.titre, message: b.message, type: b.type, cible: b.cible, autoEcoleId: b.cible === 'ecole' ? b.autoEcoleId : null, eleveId: b.cible === 'eleve' ? b.eleveId : null, creeLe: now(), par: req.user.id, lues: {} };
      (data.notifications ??= []).push(x); data.notifications = data.notifications.slice(-1000);
      journal(data, req, 'notification envoyée', x.id);
      return x;
    });
    res.status(201).json(n);
  });
  app.delete('/api/gestion/notifications/:id', equipe, async (req, res) => {
    const ok = await store.update((data) => { const avant = (data.notifications ?? []).length; data.notifications = (data.notifications ?? []).filter((n) => n.id !== req.params.id); return data.notifications.length < avant; });
    if (!ok) return res.status(404).json({ erreur: 'Notification introuvable.' });
    res.json({ ok: true });
  });
  app.get('/api/moi/notifications', eleve, (req, res) => {
    const u = moi(req);
    res.json((db().notifications ?? []).filter((n) => cibleDe(n, u) && n.creeLe >= (u.creeLe ?? '').slice(0, 10)).sort((a, b) => b.creeLe.localeCompare(a.creeLe)).slice(0, 100)
      .map((n) => ({ id: n.id, titre: n.titre, message: n.message, type: n.type, creeLe: n.creeLe, lu: !!n.lues?.[u.id] })));
  });
  app.post('/api/moi/notifications/lues', eleve, async (req, res) => {
    const u = moi(req);
    await store.update((data) => { for (const n of data.notifications ?? []) if (cibleDe(n, u)) (n.lues ??= {})[u.id] ??= now(); });
    res.json({ ok: true });
  });

  // ——— Messages entre l'élève et l'équipe ———
  const limiteMessages = new Map();
  const peutEcrire = (id) => {
    const t = Date.now(); const l = (limiteMessages.get(id) ?? []).filter((x) => t - x < 60_000);
    if (l.length >= 10) return false;
    l.push(t); limiteMessages.set(id, l); return true;
  };
  const vueMessage = (m, us) => ({ id: m.id, de: m.de, texte: m.texte, creeLe: m.creeLe, lu: !!m.lu, parNom: m.de === 'equipe' ? nomDe(us.get(m.par)) : null });
  app.get('/api/moi/messages', eleve, (req, res) => {
    const us = users();
    res.json((db().messages ?? []).filter((m) => m.eleveId === req.user.id).sort((a, b) => a.creeLe.localeCompare(b.creeLe)).slice(-200).map((m) => ({ ...vueMessage(m, us), parNom: m.de === 'equipe' ? (us.get(m.par)?.prenom ?? 'L\'équipe') : null })));
  });
  app.post('/api/moi/messages', eleve, async (req, res) => {
    const b = validate(req.body, { texte: rules.text(1000) });
    if (!peutEcrire(req.user.id)) return res.status(429).json({ erreur: 'Trop de messages d\'un coup. Réessayez dans une minute.' });
    const m = await store.update((data) => { const x = { id: randomUUID(), eleveId: req.user.id, de: 'eleve', par: req.user.id, texte: b.texte, creeLe: now(), lu: false }; (data.messages ??= []).push(x); return x; });
    res.status(201).json(vueMessage(m, users()));
  });
  app.post('/api/moi/messages/lus', eleve, async (req, res) => {
    await store.update((data) => { for (const m of data.messages ?? []) if (m.eleveId === req.user.id && m.de === 'equipe') m.lu = true; });
    res.json({ ok: true });
  });
  app.get('/api/gestion/messages', gestion, (req, res) => {
    const visibles = new Map(elevesVisibles(req).map((u) => [u.id, u]));
    const fils = new Map();
    for (const m of db().messages ?? []) {
      if (!visibles.has(m.eleveId)) continue;
      const f = fils.get(m.eleveId) ?? { eleveId: m.eleveId, eleve: nomDe(visibles.get(m.eleveId)), telephone: visibles.get(m.eleveId).telephone, nombre: 0, nonLus: 0, dernier: null };
      f.nombre++; if (m.de === 'eleve' && !m.lu) f.nonLus++;
      if (!f.dernier || m.creeLe > f.dernier.creeLe) f.dernier = { texte: m.texte, de: m.de, creeLe: m.creeLe, lu: !!m.lu };
      fils.set(m.eleveId, f);
    }
    res.json([...fils.values()].sort((a, b) => b.dernier.creeLe.localeCompare(a.dernier.creeLe)));
  });
  app.get('/api/gestion/messages/:eleveId', gestion, async (req, res) => {
    const u = elevesVisibles(req).find((x) => x.id === req.params.eleveId);
    if (!u) return res.status(404).json({ erreur: 'Élève introuvable.' });
    await store.update((data) => { for (const m of data.messages ?? []) if (m.eleveId === u.id && m.de === 'eleve') m.lu = true; });
    const us = users();
    res.json({ eleve: { id: u.id, nom: nomDe(u), telephone: u.telephone }, messages: (db().messages ?? []).filter((m) => m.eleveId === u.id).sort((a, b) => a.creeLe.localeCompare(b.creeLe)).map((m) => vueMessage(m, us)) });
  });
  app.post('/api/gestion/messages/:eleveId', gestion, async (req, res) => {
    const b = validate(req.body, { texte: rules.text(1000) });
    const u = elevesVisibles(req).find((x) => x.id === req.params.eleveId);
    if (!u) return res.status(404).json({ erreur: 'Élève introuvable.' });
    const m = await store.update((data) => {
      // Répondre vaut lecture des messages de l'élève.
      for (const y of data.messages ?? []) if (y.eleveId === u.id && y.de === 'eleve') y.lu = true;
      const x = { id: randomUUID(), eleveId: u.id, de: 'equipe', par: req.user.id, texte: b.texte, creeLe: now(), lu: false };
      (data.messages ??= []).push(x); journal(data, req, 'message envoyé à l\'élève', u.id);
      return x;
    });
    res.status(201).json(vueMessage(m, users()));
  });

  // ——— Attestations de formation ———
  const vueAttestation = (a, us) => ({ ...a, eleve: nomDe(us.get(a.eleveId)), parNom: nomDe(us.get(a.par)) });
  app.get('/api/gestion/attestations', gestion, (req, res) => {
    const ids = new Set(elevesVisibles(req).map((u) => u.id));
    const us = users();
    res.json((db().attestations ?? []).filter((a) => ids.has(a.eleveId)).sort((a, b) => b.delivreLe.localeCompare(a.delivreLe)).map((a) => vueAttestation(a, us)));
  });
  app.post('/api/gestion/attestations', requireRole('admin', 'gestionnaire', 'ecole'), async (req, res) => {
    const b = validate(req.body, { eleveId: rules.text(60), categorie: rules.oneOf(['A', 'B', 'C', 'D', 'E']), heures: rules.int(0, 500), lecons: rules.int(0, 500), mention: rules.text(160, { required: false }) });
    const u = elevesVisibles(req).find((x) => x.id === b.eleveId);
    if (!u) return res.status(404).json({ erreur: 'Élève introuvable.' });
    const a = await store.update((data) => {
      data.compteurAttestations = (data.compteurAttestations ?? 0) + 1;
      const x = { id: randomUUID(), numero: `OVO-ATT-${new Date().getFullYear()}-${String(data.compteurAttestations).padStart(5, '0')}`, eleveId: u.id, categorie: b.categorie, heures: b.heures, lecons: b.lecons, mention: b.mention ?? '', autoEcoleId: u.autoEcoleId ?? null, delivreLe: now(), par: req.user.id };
      (data.attestations ??= []).push(x); journal(data, req, 'attestation délivrée', u.id);
      return x;
    });
    res.status(201).json(vueAttestation(a, users()));
  });
  app.get('/api/moi/attestations', eleve, (req, res) => res.json((db().attestations ?? []).filter((a) => a.eleveId === req.user.id).map(({ par, ...a }) => a)));

  // ——— Moniteurs et véhicules des auto-écoles ———
  const ecoleOk = (req, id) => { const e = monEcole(req); return db().autoEcoles.some((a) => a.id === id) && (!e || e === id); };
  const parc = (cle, schema, libelle) => {
    const gerer = requireRole('admin', 'gestionnaire', 'ecole');
    app.get(`/api/gestion/${cle}`, gestion, (req, res) => { const e = monEcole(req); res.json((db()[cle] ?? []).filter((x) => !e || x.autoEcoleId === e)); });
    app.post(`/api/gestion/${cle}`, gerer, async (req, res) => {
      const b = validate(req.body, schema);
      if (!ecoleOk(req, b.autoEcoleId)) throw new ValidationError({ autoEcoleId: 'auto-école inconnue' });
      const x = await store.update((data) => { const y = { id: randomUUID(), ...b, actif: b.actif ?? true, creeLe: now() }; (data[cle] ??= []).push(y); journal(data, req, `${libelle} ajouté`, y.id); return y; });
      res.status(201).json(x);
    });
    app.put(`/api/gestion/${cle}/:id`, gerer, async (req, res) => {
      const b = validate(req.body, schema);
      const e = monEcole(req);
      const ancien = (db()[cle] ?? []).find((x) => x.id === req.params.id && (!e || x.autoEcoleId === e));
      if (!ancien) return res.status(404).json({ erreur: `${libelle[0].toUpperCase()}${libelle.slice(1)} introuvable.` });
      if (!ecoleOk(req, b.autoEcoleId)) throw new ValidationError({ autoEcoleId: 'auto-école inconnue' });
      const x = await store.update((data) => { const y = data[cle].find((z) => z.id === ancien.id); Object.assign(y, b, { majLe: now() }); journal(data, req, `${libelle} modifié`, y.id); return y; });
      res.json(x);
    });
  };
  parc('moniteurs', { prenom: rules.text(60), nom: rules.text(60), telephone: rules.phoneCI({ required: false }), autoEcoleId: rules.text(60), categories: (v) => (v === undefined || (Array.isArray(v) && v.every((c) => ['A', 'B', 'C', 'D', 'E'].includes(c))) ? null : 'catégories A à E'), actif: rules.bool({ required: false }) }, 'moniteur');
  parc('vehicules', { marque: rules.text(40), modele: rules.text(40), immatriculation: rules.text(20), boite: rules.oneOf(['manuelle', 'automatique']), autoEcoleId: rules.text(60), actif: rules.bool({ required: false }) }, 'véhicule');

  /** Moniteur et véhicule choisis pour une demande : ils doivent appartenir à la même auto-école. */
  return {
    affectation(d, b) {
      const out = {};
      for (const [cle, champ] of [['moniteurs', 'moniteurId'], ['vehicules', 'vehiculeId']]) {
        if (b[champ] === undefined) continue;
        if (b[champ] === null || b[champ] === '') { out[champ] = null; continue; }
        if (!(db()[cle] ?? []).some((x) => x.id === b[champ] && x.autoEcoleId === d.autoEcoleId)) throw new ValidationError({ [champ]: 'pas dans cette auto-école' });
        out[champ] = b[champ];
      }
      return out;
    },
    /** Ce que l'élève voit du moniteur et du véhicule. */
    detailsPourEleve(d) {
      const m = (db().moniteurs ?? []).find((x) => x.id === d.moniteurId);
      const v = (db().vehicules ?? []).find((x) => x.id === d.vehiculeId);
      return { moniteur: m ? { prenom: m.prenom, nom: m.nom } : null, vehicule: v ? { marque: v.marque, modele: v.modele, immatriculation: v.immatriculation, boite: v.boite } : null };
    },
    cleImage: (cle) => /^question-[a-z0-9-]{1,60}$/.test(cle) && toutesQuestions().some((q) => `question-${q.id}` === cle),
  };
}
