// Suivi de l'élève : notes données par le moniteur ou l'équipe, et paiements Wave / Orange Money
// déclarés par l'élève puis vérifiés dans l'espace admin (le reçu et la notification partent à la validation).
import { randomUUID } from 'node:crypto';
import { requireRole } from './auth.js';
import { validate, rules, ValidationError } from './validate.js';

export const DOMAINES_NOTE = ['code', 'conduite', 'manoeuvres', 'circulation', 'comportement', 'examen-blanc'];
export const MOYENS_MOBILE = { wave: 'Wave', orange: 'Orange Money' };

/** Notification envoyée à un seul élève (paiement reçu, nouvelle note…). */
export function notifierEleve(data, now, eleveId, titre, message, type = 'general') {
  (data.notifications ??= []).push({ id: randomUUID(), titre, message, type, cible: 'eleve', autoEcoleId: null, eleveId, creeLe: now(), par: null, lues: {} });
  data.notifications = data.notifications.slice(-1000);
}

const fcfa = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} F`;

export function installerSuivi(app, { store, db, now, journal, moi, monEcole, commandeVue, enregistrerVersement }) {
  const gestion = requireRole('admin', 'gestionnaire', 'support', 'ecole');
  const caisse = requireRole('admin', 'gestionnaire');
  const eleve = requireRole('eleve');
  const nomDe = (u) => (u ? `${u.prenom} ${u.nom}` : 'Compte supprimé');
  const elevesVisibles = (req) => { const e = monEcole(req); return db().utilisateurs.filter((u) => u.role === 'eleve' && (!e || u.autoEcoleId === e)); };

  // ——— Notes ———
  const vueNote = (n, us) => ({ ...n, eleve: nomDe(us.get(n.eleveId)), parNom: n.parNom ?? nomDe(us.get(n.par)), moniteur: (db().moniteurs ?? []).find((m) => m.id === n.moniteurId) ?? null });
  app.get('/api/gestion/notes', gestion, (req, res) => {
    const visibles = new Set(elevesVisibles(req).map((u) => u.id));
    const us = new Map(db().utilisateurs.map((u) => [u.id, u]));
    const liste = (db().notes ?? []).filter((n) => visibles.has(n.eleveId) && (!req.query.eleveId || n.eleveId === req.query.eleveId));
    res.json(liste.slice().sort((a, b) => b.le.localeCompare(a.le)).map((n) => vueNote(n, us)));
  });
  app.post('/api/gestion/notes', gestion, async (req, res) => {
    const b = validate(req.body, {
      eleveId: rules.text(60), note: (v) => (typeof v === 'number' && v >= 0 && v <= 20 && Math.round(v * 2) === v * 2 ? null : 'entre 0 et 20, par demi-point'),
      domaine: rules.oneOf(DOMAINES_NOTE), commentaire: rules.text(500, { required: false }), moniteurId: rules.text(60, { required: false }),
    });
    const u = elevesVisibles(req).find((x) => x.id === b.eleveId);
    if (!u) throw new ValidationError({ eleveId: 'élève introuvable' });
    if (b.moniteurId && !(db().moniteurs ?? []).some((m) => m.id === b.moniteurId && (!monEcole(req) || m.autoEcoleId === monEcole(req)))) throw new ValidationError({ moniteurId: 'moniteur inconnu' });
    const par = moi(req);
    const n = await store.update((data) => {
      const x = { id: randomUUID(), eleveId: u.id, note: b.note, sur: 20, domaine: b.domaine, commentaire: b.commentaire ?? '', moniteurId: b.moniteurId ?? null, par: par.id, parNom: nomDe(par), le: now() };
      (data.notes ??= []).push(x);
      notifierEleve(data, now, u.id, 'Nouvelle note', `Vous avez reçu ${String(b.note).replace('.', ',')}/20 en ${LIBELLES[b.domaine].toLowerCase()}.${b.commentaire ? ` « ${b.commentaire.slice(0, 120)} »` : ''}`, 'note');
      journal(data, req, `note ${b.note}/20 (${b.domaine})`, u.id);
      return x;
    });
    res.status(201).json(n);
  });
  app.delete('/api/gestion/notes/:id', gestion, async (req, res) => {
    const visibles = new Set(elevesVisibles(req).map((u) => u.id));
    const ok = await store.update((data) => {
      const avant = (data.notes ?? []).length;
      data.notes = (data.notes ?? []).filter((n) => !(n.id === req.params.id && visibles.has(n.eleveId)));
      if (data.notes.length < avant) journal(data, req, 'note supprimée', req.params.id);
      return data.notes.length < avant;
    });
    if (!ok) return res.status(404).json({ erreur: 'Note introuvable.' });
    res.json({ ok: true });
  });
  app.get('/api/moi/notes', eleve, (req, res) => {
    const us = new Map(db().utilisateurs.map((u) => [u.id, u]));
    res.json((db().notes ?? []).filter((n) => n.eleveId === req.user.id).sort((a, b) => b.le.localeCompare(a.le))
      .map((n) => { const v = vueNote(n, us); return { id: v.id, note: v.note, sur: v.sur, domaine: v.domaine, commentaire: v.commentaire, le: v.le, parNom: v.moniteur ? `${v.moniteur.prenom} ${v.moniteur.nom}` : v.parNom }; }));
  });

  // ——— Paiements Wave / Orange Money déclarés par l'élève ———
  const limite = new Map();
  app.post('/api/moi/commandes/:id/declarations', eleve, async (req, res) => {
    const b = validate(req.body, { moyen: rules.oneOf(Object.keys(MOYENS_MOBILE)), montant: rules.int(100, 5_000_000), reference: rules.text(60), telephone: rules.phoneCI() });
    const c0 = db().commandes.find((c) => c.id === req.params.id && c.eleveId === req.user.id);
    if (!c0) return res.status(404).json({ erreur: 'Formule introuvable.' });
    const vue = commandeVue(c0);
    if (vue.reste <= 0) return res.status(409).json({ erreur: 'Cette formule est déjà payée.' });
    if (b.montant > vue.reste) throw new ValidationError({ montant: `${vue.reste} FCFA au plus (reste à payer)` });
    const t = Date.now(); const l = (limite.get(req.user.id) ?? []).filter((x) => t - x < 60 * 60 * 1000);
    if (l.length >= 5) return res.status(429).json({ erreur: 'Trop de déclarations. Réessayez dans une heure.' });
    limite.set(req.user.id, [...l, t]);
    if ((c0.declarations ?? []).some((d) => d.statut === 'a_verifier' && d.reference.toLowerCase() === b.reference.toLowerCase())) return res.status(409).json({ erreur: 'Ce paiement est déjà en cours de vérification.' });
    const d = await store.update((data) => {
      const c = data.commandes.find((x) => x.id === req.params.id);
      const x = { id: randomUUID(), moyen: MOYENS_MOBILE[b.moyen], montant: b.montant, reference: b.reference.trim(), telephone: b.telephone, le: now(), statut: 'a_verifier' };
      (c.declarations ??= []).push(x);
      return x;
    });
    res.status(201).json(d);
  });

  app.get('/api/gestion/declarations', caisse, (_req, res) => {
    const us = new Map(db().utilisateurs.map((u) => [u.id, u]));
    const out = [];
    for (const c of db().commandes) for (const d of c.declarations ?? []) out.push({ ...d, commandeId: c.id, formule: c.formule, eleveId: c.eleveId, eleve: nomDe(us.get(c.eleveId)), reste: commandeVue(c).reste });
    res.json(out.sort((a, b) => (a.statut === 'a_verifier' ? 0 : 1) - (b.statut === 'a_verifier' ? 0 : 1) || b.le.localeCompare(a.le)));
  });
  app.post('/api/gestion/declarations/:id', caisse, async (req, res) => {
    const b = validate(req.body, { decision: rules.oneOf(['valider', 'refuser']), motif: rules.text(200, { required: false }) });
    const c0 = db().commandes.find((c) => (c.declarations ?? []).some((d) => d.id === req.params.id));
    const d0 = c0?.declarations.find((d) => d.id === req.params.id);
    if (!d0) return res.status(404).json({ erreur: 'Paiement déclaré introuvable.' });
    if (d0.statut !== 'a_verifier') return res.status(409).json({ erreur: 'Ce paiement a déjà été traité.' });
    if (b.decision === 'valider' && d0.montant > commandeVue(c0).reste) throw new ValidationError({ montant: `${commandeVue(c0).reste} FCFA au plus (reste à payer)` });
    const r = await store.update((data) => {
      const c = data.commandes.find((x) => x.id === c0.id);
      const d = c.declarations.find((x) => x.id === req.params.id);
      d.traiteLe = now(); d.par = req.user.id;
      if (b.decision === 'refuser') {
        d.statut = 'refusee'; d.motif = b.motif ?? '';
        notifierEleve(data, now, c.eleveId, 'Paiement non confirmé', `Nous n’avons pas trouvé votre paiement ${d.moyen} de ${fcfa(d.montant)} (référence ${d.reference}).${d.motif ? ` ${d.motif}` : ''} Contactez-nous si besoin.`, 'paiement');
        journal(data, req, `paiement déclaré refusé (${d.reference})`, c.eleveId);
        return { declaration: d, commande: commandeVue(c) };
      }
      d.statut = 'validee';
      const v = enregistrerVersement(data, req, c, { montant: d.montant, moyen: d.moyen, reference: d.reference });
      d.recu = v.recu;
      return { declaration: d, commande: commandeVue(c), versement: v };
    });
    res.json(r);
  });
}

export const LIBELLES = { code: 'Code', conduite: 'Conduite', manoeuvres: 'Manœuvres', circulation: 'Circulation', comportement: 'Comportement', 'examen-blanc': 'Examen blanc' };
