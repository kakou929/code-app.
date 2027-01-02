// Espace moniteur : le moniteur se connecte dans l'appli Mondial Code avec son propre compte.
// Il voit ses leçons du jour, accepte les demandes, donne ses disponibilités, gère son calendrier,
// suit ses élèves et montre son numéro de moniteur. L'élève tape ce numéro pour réserver directement.
import { randomInt, randomUUID } from 'node:crypto';
import { requireRole, hashPassword } from './auth.js';
import { validate, rules, ValidationError } from './validate.js';
import { notifierEleve, DOMAINES_NOTE, LIBELLES } from './suivi.js';

const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DOCUMENTS = ['permis', 'carte', 'identite'];
// « a_valider » : demandée par l'élève, en attente de l'espace admin. Le moniteur ne la voit pas encore.
const STATUTS = ['a_valider', 'demandee', 'acceptee', 'refusee', 'annulee', 'faite'];
/** Vrai pour une leçon que le moniteur ne doit pas voir : pas encore validée, ou refusée par l'admin. */
const cacheeAuMoniteur = (l) => l.statut === 'a_valider' || (l.statut === 'refusee' && l.refuseePar === 'admin');
const minutes = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
/** Jour de la semaine d'une date AAAA-MM-JJ : 1 = lundi … 7 = dimanche. */
const jourSemaine = (d) => { const j = new Date(`${d}T12:00:00Z`).getUTCDay(); return j === 0 ? 7 : j; };
const plusJours = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const fcfa = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} F`;
const dateFr = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

export function installerEspaceMoniteur(app, { store, db, now, journal, tel, provisoire, publicUser, monEcole }) {
  // Accès moniteur : un compte moniteur, ou un compte existant (équipe, élève) relié à une fiche de moniteur.
  const connecte = requireRole();
  const moniteur = (req, res, next) => connecte(req, res, () => {
    const u = db().utilisateurs.find((x) => x.id === req.user.id);
    if (req.user.role === 'moniteur' || u?.moniteurId) return next();
    res.status(403).json({ erreur: "Ce compte n'est pas relié à une fiche de moniteur. Demandez à votre auto-école de créer votre accès." });
  });
  /** Code d'accès à 6 chiffres, facile à dicter : le moniteur le remplace par son mot de passe à la première connexion. */
  const codeAcces = () => String(randomInt(0, 1000000)).padStart(6, '0');
  const photoDe = (m) => { const i = db().images?.[`moniteur-${m.id}`]; return i ? `/api/images/moniteur-${m.id}?v=${i.v}` : null; };
  const eleve = requireRole('eleve');
  const admin = requireRole('admin', 'gestionnaire', 'ecole');

  const compteDe = (req) => db().utilisateurs.find((u) => u.id === req.user.id);
  const ficheDe = (req) => { const u = compteDe(req); return (db().moniteurs ?? []).find((m) => m.id === u?.moniteurId && m.actif !== false) ?? null; };
  const sonMoniteur = (req, res) => { const m = ficheDe(req); if (!m) res.status(403).json({ erreur: 'Votre fiche de moniteur est introuvable ou désactivée. Contactez votre auto-école.' }); return m; };
  const ecoleDe = (m) => db().autoEcoles.find((a) => a.id === m.autoEcoleId) ?? null;
  const prixLecon = () => Number(db().config?.prixLecon ?? 5000);
  const avisDe = (id) => { const l = (db().lecons ?? []).filter((x) => x.moniteurId === id && x.avis); return { moyenne: l.length ? Math.round((l.reduce((s, x) => s + x.avis.note, 0) / l.length) * 10) / 10 : null, nombre: l.length, derniers: l.slice(-5).reverse().map((x) => ({ note: x.avis.note, texte: x.avis.texte ?? '', le: x.avis.le })) }; };
  const nomEleve = (id) => { const u = db().utilisateurs.find((x) => x.id === id); return u ? `${u.prenom} ${u.nom}` : 'Élève'; };
  const occupe = (moniteurId, date, exceptId = null) => (db().lecons ?? []).filter((l) => l.moniteurId === moniteurId && l.date === date && l.id !== exceptId && ['a_valider', 'demandee', 'acceptee'].includes(l.statut));
  const chevauche = (moniteurId, date, heure, duree, exceptId = null) => occupe(moniteurId, date, exceptId).some((l) => minutes(heure) < minutes(l.heure) + l.duree && minutes(l.heure) < minutes(heure) + duree);

  /** Numéro de moniteur à 5 chiffres, unique : l'élève le tape pour réserver. */
  const numeroter = async () => {
    if (!(db().moniteurs ?? []).some((m) => !m.numero)) return;
    await store.update((data) => {
      const pris = new Set((data.moniteurs ?? []).map((m) => m.numero).filter(Boolean));
      for (const m of data.moniteurs ?? []) {
        if (m.numero) continue;
        let n;
        do { n = String(randomInt(10000, 100000)); } while (pris.has(n));
        pris.add(n); m.numero = n;
      }
    });
  };

  /** Créneaux libres d'une heure sur 14 jours, d'après les disponibilités et les leçons déjà prises. */
  const creneaux = (m) => {
    const dispo = m.disponibilites ?? [];
    const aujourdHui = now().slice(0, 10);
    const maintenant = minutes(now().slice(11, 16));
    const out = [];
    for (let i = 0; i < 14; i++) {
      const d = plusJours(aujourdHui, i);
      const heures = [];
      for (const p of dispo.filter((x) => x.jour === jourSemaine(d))) {
        for (let t = minutes(p.debut); t + 60 <= minutes(p.fin); t += 60) {
          if (i === 0 && t <= maintenant + 60) continue;
          const h = hhmm(t);
          if (!chevauche(m.id, d, h, 60)) heures.push(h);
        }
      }
      if (heures.length) out.push({ date: d, heures: [...new Set(heures)].sort() });
    }
    return out;
  };

  const vueLecon = (l) => ({ ...l, eleve: nomEleve(l.eleveId), eleveTelephone: db().utilisateurs.find((u) => u.id === l.eleveId)?.telephone ?? null });
  const vueLeconEleve = (l) => {
    const m = (db().moniteurs ?? []).find((x) => x.id === l.moniteurId);
    return { id: l.id, date: l.date, heure: l.heure, duree: l.duree, statut: l.statut, lieu: l.lieu ?? '', prix: l.prix, avis: l.avis ?? null, commentaire: l.commentaire ?? '', motif: l.refuseePar === 'admin' ? (l.motif ?? '') : '', moniteur: m ? { prenom: m.prenom, nom: m.nom, numero: m.numero, telephone: m.telephone ?? null } : null, autoEcole: m ? ecoleDe(m)?.nom ?? '' : '' };
  };

  // ——— Espace admin : compte du moniteur, documents, numéro ———
  app.get('/api/gestion/moniteurs-comptes', admin, async (req, res) => {
    await numeroter();
    res.json((db().moniteurs ?? []).filter((m) => !monEcole(req) || m.autoEcoleId === monEcole(req)).map((m) => {
      const u = db().utilisateurs.find((x) => x.role === 'moniteur' && x.moniteurId === m.id) ?? db().utilisateurs.find((x) => x.moniteurId === m.id);
      return { id: m.id, numero: m.numero, photo: photoDe(m), compte: u ? { telephone: u.telephone, actif: u.actif !== false, derniereConnexion: u.derniereConnexion ?? null, relie: u.role !== 'moniteur' } : null, documents: m.documents ?? {}, avis: avisDe(m.id), lecons: (db().lecons ?? []).filter((l) => l.moniteurId === m.id && l.statut === 'faite').length };
    }));
  });
  const duMemeEcole = (req, m) => !monEcole(req) || m.autoEcoleId === monEcole(req);
  app.post('/api/gestion/moniteurs/:id/compte', admin, async (req, res) => {
    await numeroter();
    const m = (db().moniteurs ?? []).find((x) => x.id === req.params.id && duMemeEcole(req, x));
    if (!m) return res.status(404).json({ erreur: 'Moniteur introuvable.' });
    if (!m.telephone) throw new ValidationError({ telephone: 'ajoutez d\'abord le numéro de téléphone du moniteur' });
    const t = tel(m.telephone);
    const existant = db().utilisateurs.find((u) => u.telephone === t);
    // Numéro déjà utilisé par un compte de l'équipe ou d'élève : on le relie à la fiche, sans toucher à son mot de passe.
    if (existant && existant.role !== 'moniteur') {
      if (existant.moniteurId && existant.moniteurId !== m.id) return res.status(409).json({ erreur: 'Ce numéro est déjà relié à un autre moniteur.' });
      await store.update((data) => {
        const u = data.utilisateurs.find((x) => x.id === existant.id);
        u.moniteurId = m.id;
        journal(data, req, 'compte existant relié à la fiche du moniteur', u.id);
      });
      return res.json({ telephone: t, numero: (db().moniteurs ?? []).find((x) => x.id === m.id).numero, relie: true, motDePasseProvisoire: null });
    }
    if (existant && existant.moniteurId !== m.id) return res.status(409).json({ erreur: 'Ce numéro est déjà le compte d\'un autre moniteur.' });
    const code = codeAcces();
    await store.update((data) => {
      let u = data.utilisateurs.find((x) => x.role === 'moniteur' && x.moniteurId === m.id);
      if (!u) { u = { id: randomUUID(), role: 'moniteur', moniteurId: m.id, prenom: m.prenom, nom: m.nom, telephone: t, autoEcoleId: m.autoEcoleId, creeLe: now() }; data.utilisateurs.push(u); }
      Object.assign(u, { motDePasse: hashPassword(code), aChanger: true, actif: true, jv: (u.jv ?? 0) + 1, telephone: t });
      journal(data, req, existant ? 'code d\'accès du moniteur renouvelé' : 'compte moniteur créé', u.id);
    });
    res.status(existant ? 200 : 201).json({ telephone: t, numero: (db().moniteurs ?? []).find((x) => x.id === m.id).numero, relie: false, motDePasseProvisoire: code });
  });
  app.put('/api/gestion/moniteurs/:id/documents', admin, async (req, res) => {
    const b = validate(req.body, Object.fromEntries(DOCUMENTS.map((d) => [d, rules.bool({ required: false })])));
    const m = await store.update((data) => {
      const x = (data.moniteurs ?? []).find((y) => y.id === req.params.id && duMemeEcole(req, y));
      if (!x) return null;
      x.documents = { ...(x.documents ?? {}), ...b };
      journal(data, req, 'documents du moniteur mis à jour', x.id);
      return x;
    });
    if (!m) return res.status(404).json({ erreur: 'Moniteur introuvable.' });
    res.json({ documents: m.documents });
  });

  // ——— Moniteur ———
  app.get('/api/moniteur/moi', moniteur, async (req, res) => {
    await numeroter();
    const m = sonMoniteur(req, res); if (!m) return;
    const e = ecoleDe(m);
    res.json({ compte: publicUser(compteDe(req)), moniteur: { id: m.id, prenom: m.prenom, nom: m.nom, numero: m.numero, photo: photoDe(m), telephone: m.telephone ?? null, categories: m.categories ?? [], documents: m.documents ?? {}, autoEcole: e ? { nom: e.nom, commune: e.commune } : null }, disponibilites: m.disponibilites ?? [], avis: avisDe(m.id), prixLecon: prixLecon() });
  });
  app.put('/api/moniteur/disponibilites', moniteur, async (req, res) => {
    const m = sonMoniteur(req, res); if (!m) return;
    const l = req.body?.disponibilites;
    if (!Array.isArray(l) || l.length > 28) throw new ValidationError({ disponibilites: 'liste de plages attendue (28 au plus)' });
    const propres = l.map((p) => ({ jour: Number(p?.jour), debut: String(p?.debut ?? ''), fin: String(p?.fin ?? '') }));
    for (const p of propres) {
      if (!Number.isInteger(p.jour) || p.jour < 1 || p.jour > 7 || !HEURE.test(p.debut) || !HEURE.test(p.fin) || minutes(p.fin) - minutes(p.debut) < 60) throw new ValidationError({ disponibilites: 'chaque plage : un jour et au moins une heure de travail' });
    }
    await store.update((data) => { const x = data.moniteurs.find((y) => y.id === m.id); x.disponibilites = propres.sort((a, b) => a.jour - b.jour || a.debut.localeCompare(b.debut)); });
    res.json({ disponibilites: (db().moniteurs.find((y) => y.id === m.id)).disponibilites });
  });
  app.get('/api/moniteur/lecons', moniteur, (req, res) => {
    const m = sonMoniteur(req, res); if (!m) return;
    const depuis = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.depuis ?? '')) ? String(req.query.depuis) : plusJours(now().slice(0, 10), -31);
    res.json((db().lecons ?? []).filter((l) => l.moniteurId === m.id && !cacheeAuMoniteur(l) && (l.date >= depuis || l.statut === 'demandee')).sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure)).map(vueLecon));
  });
  app.get('/api/moniteur/resume', moniteur, (req, res) => {
    const m = sonMoniteur(req, res); if (!m) return;
    const l = (db().lecons ?? []).filter((x) => x.moniteurId === m.id && !cacheeAuMoniteur(x));
    const jour = now().slice(0, 10), mois = jour.slice(0, 7);
    const faitesMois = l.filter((x) => x.statut === 'faite' && x.date.startsWith(mois));
    res.json({
      aujourdHui: l.filter((x) => x.date === jour && ['acceptee', 'faite'].includes(x.statut)).sort((a, b) => a.heure.localeCompare(b.heure)).map(vueLecon),
      demandes: l.filter((x) => x.statut === 'demandee').sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure)).map(vueLecon),
      revenusMois: faitesMois.reduce((s, x) => s + (x.prix ?? 0), 0),
      leconsMois: faitesMois.length,
      aVenir: l.filter((x) => x.statut === 'acceptee' && x.date >= jour).length,
    });
  });
  // Le moniteur ajoute une leçon pour un de ses élèves (élève qui a déjà une leçon avec lui, ou par téléphone).
  app.post('/api/moniteur/lecons', moniteur, async (req, res) => {
    const m = sonMoniteur(req, res); if (!m) return;
    const b = validate(req.body, { eleveId: rules.text(60, { required: false }), telephone: rules.phoneCI({ required: false }), date: rules.date(), heure: (v) => (typeof v === 'string' && HEURE.test(v) ? null : 'heure HH:MM'), duree: rules.int(30, 240, { required: false }), lieu: rules.text(200, { required: false }) });
    const u = b.eleveId ? db().utilisateurs.find((x) => x.id === b.eleveId && x.role === 'eleve') : b.telephone ? db().utilisateurs.find((x) => x.telephone === tel(b.telephone) && x.role === 'eleve') : null;
    if (!u) throw new ValidationError({ eleveId: 'élève introuvable : il doit avoir un compte Mondial Code' });
    if (b.date < now().slice(0, 10)) throw new ValidationError({ date: 'date passée' });
    const duree = b.duree ?? 60;
    if (chevauche(m.id, b.date, b.heure, duree)) return res.status(409).json({ erreur: 'Vous avez déjà une leçon à cette heure-là.' });
    const l = await store.update((data) => {
      const x = { id: randomUUID(), moniteurId: m.id, eleveId: u.id, autoEcoleId: m.autoEcoleId, date: b.date, heure: b.heure, duree, lieu: b.lieu ?? '', prix: prixLecon(), statut: 'acceptee', par: 'moniteur', creeLe: now() };
      (data.lecons ??= []).push(x);
      notifierEleve(data, now, u.id, 'Leçon de conduite prévue', `${m.prenom} ${m.nom} a prévu une leçon le ${dateFr(b.date)} à ${b.heure}.`, 'rappel');
      return x;
    });
    res.status(201).json(vueLecon(l));
  });
  app.patch('/api/moniteur/lecons/:id', moniteur, async (req, res) => {
    const m = sonMoniteur(req, res); if (!m) return;
    const b = validate(req.body, { action: rules.oneOf(['accepter', 'refuser', 'annuler', 'deplacer', 'faite']), date: rules.date({ required: false }), heure: (v) => (v === undefined || (typeof v === 'string' && HEURE.test(v)) ? null : 'heure HH:MM'), commentaire: rules.text(500, { required: false }) });
    const l0 = (db().lecons ?? []).find((x) => x.id === req.params.id && x.moniteurId === m.id);
    if (!l0) return res.status(404).json({ erreur: 'Leçon introuvable.' });
    const permis = { accepter: ['demandee'], refuser: ['demandee'], annuler: ['demandee', 'acceptee'], deplacer: ['demandee', 'acceptee'], faite: ['acceptee'] };
    if (!permis[b.action].includes(l0.statut)) return res.status(409).json({ erreur: 'Cette leçon ne peut plus être modifiée ainsi.' });
    if (b.action === 'deplacer') {
      if (!b.date || !b.heure) throw new ValidationError({ date: 'nouvelle date et heure requises' });
      if (b.date < now().slice(0, 10)) throw new ValidationError({ date: 'date passée' });
      if (chevauche(m.id, b.date, b.heure, l0.duree, l0.id)) return res.status(409).json({ erreur: 'Vous avez déjà une leçon à cette heure-là.' });
    }
    const l = await store.update((data) => {
      const x = data.lecons.find((y) => y.id === l0.id);
      const nom = `${m.prenom} ${m.nom}`;
      if (b.action === 'accepter') { x.statut = 'acceptee'; notifierEleve(data, now, x.eleveId, 'Leçon acceptée', `${nom} a accepté votre leçon du ${dateFr(x.date)} à ${x.heure}.`, 'rappel'); }
      if (b.action === 'refuser') { x.statut = 'refusee'; notifierEleve(data, now, x.eleveId, 'Leçon pas possible', `${nom} ne peut pas le ${dateFr(x.date)} à ${x.heure}. Choisissez un autre créneau.`, 'rappel'); }
      if (b.action === 'annuler') { x.statut = 'annulee'; notifierEleve(data, now, x.eleveId, 'Leçon annulée', `${nom} a annulé la leçon du ${dateFr(x.date)} à ${x.heure}.`, 'rappel'); }
      if (b.action === 'deplacer') { notifierEleve(data, now, x.eleveId, 'Leçon déplacée', `${nom} a déplacé votre leçon du ${dateFr(x.date)} à ${x.heure} au ${dateFr(b.date)} à ${b.heure}.`, 'rappel'); x.date = b.date; x.heure = b.heure; }
      if (b.action === 'faite') { x.statut = 'faite'; x.faiteLe = now(); if (b.commentaire) x.commentaire = b.commentaire; notifierEleve(data, now, x.eleveId, 'Leçon terminée', `Leçon du ${dateFr(x.date)} avec ${nom} terminée. Donnez votre avis dans l'appli.`, 'rappel'); }
      x.majLe = now();
      return x;
    });
    res.json(vueLecon(l));
  });
  app.get('/api/moniteur/eleves', moniteur, (req, res) => {
    const m = sonMoniteur(req, res); if (!m) return;
    const siennes = (db().lecons ?? []).filter((l) => l.moniteurId === m.id && l.statut !== 'refusee' && !cacheeAuMoniteur(l));
    const ids = [...new Set(siennes.map((l) => l.eleveId))];
    res.json(ids.map((id) => db().utilisateurs.find((u) => u.id === id && u.role === 'eleve')).filter(Boolean).map((u) => {
      const r = db().progressions[u.id]?.resume ?? null;
      const notes = (db().notes ?? []).filter((n) => n.eleveId === u.id && n.moniteurId === m.id).sort((a, b) => b.le.localeCompare(a.le));
      const l = siennes.filter((x) => x.eleveId === u.id);
      return { id: u.id, prenom: u.prenom, nom: u.nom, telephone: u.telephone, categorie: u.categorie ?? 'B', preparation: r?.preparation ?? null, examens: r?.examens ?? 0, leconsFaites: l.filter((x) => x.statut === 'faite').length, prochaine: l.filter((x) => x.statut === 'acceptee' && x.date >= now().slice(0, 10)).sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure))[0] ?? null, pret: !!u.pretExamen, commentaires: notes.slice(0, 5).map((n) => ({ note: n.note, domaine: n.domaine, commentaire: n.commentaire, le: n.le })) };
    }));
  });
  const monEleve = (m, id) => (db().lecons ?? []).some((l) => l.moniteurId === m.id && l.eleveId === id && l.statut !== 'refusee' && !cacheeAuMoniteur(l)) ? db().utilisateurs.find((u) => u.id === id && u.role === 'eleve') : null;
  app.post('/api/moniteur/eleves/:id/commentaire', moniteur, async (req, res) => {
    const m = sonMoniteur(req, res); if (!m) return;
    const b = validate(req.body, { commentaire: rules.text(500), domaine: rules.oneOf(DOMAINES_NOTE, { required: false }), note: (v) => (v === undefined || v === null || (typeof v === 'number' && v >= 0 && v <= 20 && Math.round(v * 2) === v * 2) ? null : 'entre 0 et 20') });
    const u = monEleve(m, req.params.id);
    if (!u) return res.status(404).json({ erreur: 'Élève introuvable dans vos élèves.' });
    const domaine = b.domaine ?? 'conduite';
    await store.update((data) => {
      (data.notes ??= []).push({ id: randomUUID(), eleveId: u.id, note: typeof b.note === 'number' ? b.note : null, sur: 20, domaine, commentaire: b.commentaire, moniteurId: m.id, par: req.user.id, parNom: `${m.prenom} ${m.nom}`, le: now() });
      notifierEleve(data, now, u.id, 'Commentaire de votre moniteur', `${m.prenom} ${m.nom} (${LIBELLES[domaine].toLowerCase()}) : « ${b.commentaire.slice(0, 140)} »`, 'note');
    });
    res.status(201).json({ ok: true });
  });
  app.post('/api/moniteur/eleves/:id/pret', moniteur, async (req, res) => {
    const m = sonMoniteur(req, res); if (!m) return;
    const b = validate(req.body, { pret: rules.bool() });
    const u = monEleve(m, req.params.id);
    if (!u) return res.status(404).json({ erreur: 'Élève introuvable dans vos élèves.' });
    await store.update((data) => {
      const x = data.utilisateurs.find((y) => y.id === u.id);
      x.pretExamen = b.pret ? { moniteurId: m.id, le: now() } : null;
      if (b.pret) notifierEleve(data, now, u.id, 'Prêt pour l\'examen', `${m.prenom} ${m.nom} vous juge prêt pour l'examen de conduite. Bravo !`, 'examen');
    });
    res.json({ pret: b.pret });
  });

  // ——— Espace admin : chaque leçon demandée par un élève passe par l'admin avant d'arriver chez le moniteur ———
  const vueLeconAdmin = (l) => {
    const m = (db().moniteurs ?? []).find((x) => x.id === l.moniteurId);
    const u = db().utilisateurs.find((x) => x.id === l.eleveId);
    return {
      id: l.id, date: l.date, heure: l.heure, duree: l.duree, lieu: l.lieu ?? '', prix: l.prix, statut: l.statut, par: l.par ?? 'eleve', creeLe: l.creeLe,
      refuseePar: l.refuseePar ?? null, motif: l.motif ?? '', valideePar: l.valideeParNom ?? null, valideeLe: l.valideeLe ?? null,
      commentaire: l.commentaire ?? '', avis: l.avis ?? null, annuleePar: l.annuleePar ?? null,
      eleve: u ? { id: u.id, prenom: u.prenom, nom: u.nom, telephone: u.telephone } : null,
      moniteur: m ? { id: m.id, prenom: m.prenom, nom: m.nom, numero: m.numero, telephone: m.telephone ?? null } : null,
      autoEcole: m ? ecoleDe(m)?.nom ?? '' : '',
    };
  };
  const lecon = (req) => { const e = monEcole(req); return (db().lecons ?? []).find((x) => x.id === req.params.id && (!e || x.autoEcoleId === e)); };
  app.get('/api/gestion/lecons', admin, (req, res) => {
    const e = monEcole(req);
    res.json((db().lecons ?? []).filter((l) => !e || l.autoEcoleId === e)
      .sort((a, b) => (a.statut === 'a_valider' ? 0 : 1) - (b.statut === 'a_valider' ? 0 : 1) || (b.creeLe ?? '').localeCompare(a.creeLe ?? ''))
      .slice(0, 500).map(vueLeconAdmin));
  });
  app.post('/api/gestion/lecons/:id/valider', admin, async (req, res) => {
    const b = validate(req.body ?? {}, { moniteurId: rules.text(60, { required: false }) });
    const l0 = lecon(req);
    if (!l0) return res.status(404).json({ erreur: 'Leçon introuvable.' });
    if (l0.statut !== 'a_valider') return res.status(409).json({ erreur: 'Cette leçon a déjà été traitée.' });
    const e = monEcole(req);
    const m = (db().moniteurs ?? []).find((x) => x.id === (b.moniteurId || l0.moniteurId) && x.actif !== false && (!e || x.autoEcoleId === e));
    if (!m) return res.status(409).json({ erreur: 'Ce moniteur est introuvable ou désactivé.' });
    if (occupe(m.id, l0.date, l0.id).some((x) => x.heure === l0.heure && x.statut !== 'a_valider')) return res.status(409).json({ erreur: `${m.prenom} ${m.nom} a déjà une leçon à cette heure. Choisissez un autre moniteur.` });
    const par = db().utilisateurs.find((u) => u.id === req.user.id);
    const l = await store.update((data) => {
      const x = data.lecons.find((y) => y.id === l0.id);
      const change = x.moniteurId !== m.id;
      x.moniteurId = m.id; x.autoEcoleId = m.autoEcoleId; x.statut = 'demandee'; x.valideeLe = now(); x.valideeParNom = par ? `${par.prenom ?? ''} ${par.nom ?? ''}`.trim() : ''; x.majLe = now();
      notifierEleve(data, now, x.eleveId, 'Demande de leçon validée', `L'auto-école a validé votre leçon du ${dateFr(x.date)} à ${x.heure}${change ? ` avec ${m.prenom} ${m.nom}` : ''}. Le moniteur va la confirmer.`, 'rappel');
      journal(data, req, `leçon validée et transmise à ${m.prenom} ${m.nom}`, x.id);
      return x;
    });
    res.json(vueLeconAdmin(l));
  });
  app.post('/api/gestion/lecons/:id/refuser', admin, async (req, res) => {
    const b = validate(req.body ?? {}, { motif: rules.text(300, { required: false }) });
    const l0 = lecon(req);
    if (!l0) return res.status(404).json({ erreur: 'Leçon introuvable.' });
    if (!['a_valider', 'demandee', 'acceptee'].includes(l0.statut)) return res.status(409).json({ erreur: 'Cette leçon ne peut plus être refusée.' });
    const l = await store.update((data) => {
      const x = data.lecons.find((y) => y.id === l0.id);
      const avantValidation = x.statut === 'a_valider';
      x.statut = 'refusee'; x.refuseePar = 'admin'; x.motif = b.motif ?? ''; x.majLe = now();
      notifierEleve(data, now, x.eleveId, 'Demande de leçon refusée', `L'auto-école ne peut pas confirmer votre leçon du ${dateFr(x.date)} à ${x.heure}.${b.motif ? ` ${b.motif}` : ''} Choisissez un autre créneau.`, 'rappel');
      if (!avantValidation) x.refuseeApresValidation = true;
      journal(data, req, 'leçon refusée par l\'auto-école', x.id);
      return x;
    });
    res.json(vueLeconAdmin(l));
  });

  // Tous les échanges de la plateforme, pour l'espace admin : messages élèves et équipe, commentaires
  // des moniteurs, avis des élèves sur les leçons, commentaires de fin de leçon.
  app.get('/api/gestion/echanges', admin, (req, res) => {
    const e = monEcole(req);
    const eleveVisible = (id) => { const u = db().utilisateurs.find((x) => x.id === id); return u && (!e || u.autoEcoleId === e) ? u : null; };
    const nomM = (id) => { const m = (db().moniteurs ?? []).find((x) => x.id === id); return m ? `${m.prenom} ${m.nom}` : 'Moniteur'; };
    const out = [];
    for (const m of db().messages ?? []) {
      const u = eleveVisible(m.eleveId); if (!u) continue;
      out.push({ id: `m-${m.id}`, type: 'message', le: m.creeLe, de: m.de === 'eleve' ? `${u.prenom} ${u.nom}` : (m.parNom ?? 'Équipe Mondial Code'), vers: m.de === 'eleve' ? 'Équipe Mondial Code' : `${u.prenom} ${u.nom}`, texte: m.texte, eleveId: u.id });
    }
    for (const n of db().notes ?? []) {
      if (!n.moniteurId) continue;
      const u = eleveVisible(n.eleveId); if (!u) continue;
      out.push({ id: `n-${n.id}`, type: 'commentaire', le: n.le, de: n.parNom ?? nomM(n.moniteurId), vers: `${u.prenom} ${u.nom}`, texte: `${typeof n.note === 'number' ? `${n.note}/20 · ` : ''}${n.commentaire}`, eleveId: u.id });
    }
    for (const l of db().lecons ?? []) {
      if (e && l.autoEcoleId !== e) continue;
      const u = db().utilisateurs.find((x) => x.id === l.eleveId); const nomE = u ? `${u.prenom} ${u.nom}` : 'Élève';
      out.push({ id: `r-${l.id}`, type: 'reservation', le: l.creeLe, de: l.par === 'moniteur' ? nomM(l.moniteurId) : nomE, vers: l.par === 'moniteur' ? nomE : nomM(l.moniteurId), texte: `Leçon du ${dateFr(l.date)} à ${l.heure}${l.lieu ? `, ${l.lieu}` : ''} (${({ a_valider: 'à valider', demandee: 'chez le moniteur', acceptee: 'confirmée', refusee: 'refusée', annulee: 'annulée', faite: 'faite' })[l.statut] ?? l.statut})`, eleveId: l.eleveId });
      if (l.commentaire) out.push({ id: `c-${l.id}`, type: 'commentaire', le: l.faiteLe ?? l.majLe ?? l.creeLe, de: nomM(l.moniteurId), vers: nomE, texte: `Fin de leçon du ${dateFr(l.date)} : ${l.commentaire}`, eleveId: l.eleveId });
      if (l.avis) out.push({ id: `a-${l.id}`, type: 'avis', le: l.avis.le, de: nomE, vers: nomM(l.moniteurId), texte: `${'★'.repeat(l.avis.note)}${l.avis.texte ? ` ${l.avis.texte}` : ''}`, eleveId: l.eleveId });
    }
    res.json(out.filter((x) => x.le).sort((a, b) => b.le.localeCompare(a.le)).slice(0, 1000));
  });

  // ——— Élève : liste des moniteurs avec photo, et réservation avec leur numéro ———
  app.get('/api/moniteurs', async (req, res) => {
    await numeroter();
    const ecole = typeof req.query.autoEcoleId === 'string' ? req.query.autoEcoleId : null;
    res.json((db().moniteurs ?? [])
      .filter((m) => m.actif !== false && (!ecole || m.autoEcoleId === ecole))
      .map((m) => { const e = ecoleDe(m); const a = avisDe(m.id); return { id: m.id, numero: m.numero, prenom: m.prenom, nom: m.nom, photo: photoDe(m), categories: m.categories ?? [], autoEcole: e ? { id: e.id, nom: e.nom, commune: e.commune } : null, avis: { moyenne: a.moyenne, nombre: a.nombre }, libre: creneaux(m).some((c) => c.heures.length > 0) }; })
      .sort((a, b) => Number(b.libre) - Number(a.libre) || (b.avis.moyenne ?? 0) - (a.avis.moyenne ?? 0) || a.prenom.localeCompare(b.prenom)));
  });
  app.get('/api/moniteurs/numero/:numero', eleve, async (req, res) => {
    await numeroter();
    const n = String(req.params.numero).replace(/\D/g, '');
    const m = (db().moniteurs ?? []).find((x) => x.numero === n && x.actif !== false);
    if (!m) return res.status(404).json({ erreur: 'Aucun moniteur avec ce numéro. Vérifiez les 5 chiffres.' });
    const e = ecoleDe(m);
    res.json({ id: m.id, numero: m.numero, prenom: m.prenom, nom: m.nom, photo: photoDe(m), categories: m.categories ?? [], autoEcole: e ? { nom: e.nom, commune: e.commune } : null, avis: avisDe(m.id), prixLecon: prixLecon(), creneaux: creneaux(m) });
  });
  app.get('/api/moi/lecons', eleve, (req, res) => {
    res.json((db().lecons ?? []).filter((l) => l.eleveId === req.user.id).sort((a, b) => (b.date + b.heure).localeCompare(a.date + a.heure)).map(vueLeconEleve));
  });
  app.post('/api/moi/lecons', eleve, async (req, res) => {
    const b = validate(req.body, { numero: rules.text(10), date: rules.date(), heure: (v) => (typeof v === 'string' && HEURE.test(v) ? null : 'heure HH:MM'), lieu: rules.text(200, { required: false }) });
    const m = (db().moniteurs ?? []).find((x) => x.numero === String(b.numero).replace(/\D/g, '') && x.actif !== false);
    if (!m) return res.status(404).json({ erreur: 'Aucun moniteur avec ce numéro.' });
    if (!creneaux(m).some((c) => c.date === b.date && c.heures.includes(b.heure))) return res.status(409).json({ erreur: 'Ce créneau n\'est plus libre. Choisissez-en un autre.' });
    const enAttente = (db().lecons ?? []).filter((l) => l.eleveId === req.user.id && ['a_valider', 'demandee'].includes(l.statut)).length;
    if (enAttente >= 5) return res.status(429).json({ erreur: 'Vous avez déjà 5 demandes en attente. Attendez la réponse de l\'auto-école.' });
    const l = await store.update((data) => {
      const x = { id: randomUUID(), moniteurId: m.id, eleveId: req.user.id, autoEcoleId: m.autoEcoleId, date: b.date, heure: b.heure, duree: 60, lieu: b.lieu ?? '', prix: prixLecon(), statut: 'a_valider', par: 'eleve', creeLe: now() };
      (data.lecons ??= []).push(x);
      journal(data, req, `leçon demandée à ${m.prenom} ${m.nom} (à valider par l'auto-école)`, x.id);
      return x;
    });
    res.status(201).json(vueLeconEleve(l));
  });
  app.post('/api/moi/lecons/:id/annuler', eleve, async (req, res) => {
    const l0 = (db().lecons ?? []).find((x) => x.id === req.params.id && x.eleveId === req.user.id);
    if (!l0) return res.status(404).json({ erreur: 'Leçon introuvable.' });
    if (!['a_valider', 'demandee', 'acceptee'].includes(l0.statut)) return res.status(409).json({ erreur: 'Cette leçon ne peut plus être annulée.' });
    const l = await store.update((data) => { const x = data.lecons.find((y) => y.id === l0.id); x.statut = 'annulee'; x.annuleePar = 'eleve'; x.majLe = now(); return x; });
    res.json(vueLeconEleve(l));
  });
  app.post('/api/moi/lecons/:id/avis', eleve, async (req, res) => {
    const b = validate(req.body, { note: rules.int(1, 5), texte: rules.text(300, { required: false }) });
    const l0 = (db().lecons ?? []).find((x) => x.id === req.params.id && x.eleveId === req.user.id);
    if (!l0) return res.status(404).json({ erreur: 'Leçon introuvable.' });
    if (l0.statut !== 'faite') return res.status(409).json({ erreur: 'Vous pourrez donner votre avis une fois la leçon faite.' });
    const l = await store.update((data) => { const x = data.lecons.find((y) => y.id === l0.id); x.avis = { note: b.note, texte: b.texte ?? '', le: now() }; return x; });
    res.json(vueLeconEleve(l));
  });

  /** Photo d'un moniteur : clé d'image « moniteur-<id> », changée dans l'espace admin. */
  const cleImage = (cle) => /^moniteur-[A-Za-z0-9-]{1,60}$/.test(cle) && (db().moniteurs ?? []).some((m) => `moniteur-${m.id}` === cle);
  return { STATUTS, fcfa, cleImage };
}
