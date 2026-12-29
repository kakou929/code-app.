// Calendrier du candidat : visite médicale, examen du code 14 jours après, examen de conduite 10 jours après le code.
// Pendant les 14 jours avant le code et les 10 jours avant la conduite, l'élève reçoit chaque jour son programme
// (15 panneaux par jour, 3 cours toutes les 4 heures). Le jour de chaque examen, l'élève et l'équipe sont prévenus.
// Les dates se comptent en jours du calendrier, à l'heure d'Abidjan (UTC).
import { randomUUID } from 'node:crypto';
import { requireRole } from './auth.js';
import { validate, rules } from './validate.js';
import { notifierEleve } from './suivi.js';

export const JOURS_CODE = 14;
export const JOURS_CONDUITE = 10;

const jour = (iso) => iso.slice(0, 10);
export const ajouterJours = (j, n) => new Date(Date.parse(`${j}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const ecart = (de, a) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86400000);
const dateFr = (j) => { const [a, m, d] = j.split('-'); return `${d}/${m}/${a}`; };

/** Où en est le candidat aujourd'hui : phase, jour du programme et jours restants. */
export function etatCalendrier(c, aujourdhui) {
  const r = { visite: c?.visite ?? null, code: c?.code ?? null, conduite: c?.conduite ?? null, phase: null, jour: null, total: null, joursAvantCode: null, joursAvantConduite: null };
  if (r.code) r.joursAvantCode = ecart(aujourdhui, r.code);
  if (r.conduite) r.joursAvantConduite = ecart(aujourdhui, r.conduite);
  if (r.code && r.joursAvantCode >= 1 && r.joursAvantCode <= JOURS_CODE) { r.phase = 'code'; r.total = JOURS_CODE; r.jour = JOURS_CODE - r.joursAvantCode + 1; }
  // Le jour du code compte comme le jour 1 des 10 jours avant la conduite.
  else if (r.code && r.joursAvantCode === 0) { r.phase = 'jour-code'; r.total = JOURS_CONDUITE; r.jour = 1; }
  else if (r.conduite && r.joursAvantConduite >= 1 && r.joursAvantConduite <= JOURS_CONDUITE) { r.phase = 'conduite'; r.total = JOURS_CONDUITE; r.jour = JOURS_CONDUITE - r.joursAvantConduite + 1; }
  else if (r.conduite && r.joursAvantConduite === 0) r.phase = 'jour-conduite';
  return r;
}

/** Calcule les nouvelles dates : la visite fixe le code (+14 j), le code fixe la conduite (+10 j), sauf date donnée. */
export function nouvellesDates(avant, b) {
  const c = { ...(avant ?? {}) };
  if (b.visite !== undefined) c.visite = b.visite;
  if (b.code !== undefined) c.code = b.code;
  else if (b.visite) c.code = ajouterJours(b.visite, JOURS_CODE);
  if (b.conduite !== undefined) c.conduite = b.conduite;
  else if (c.code && c.code !== avant?.code) c.conduite = ajouterJours(c.code, JOURS_CONDUITE);
  return c;
}

const resumeDates = (c) => [c.visite && `visite médicale le ${dateFr(c.visite)}`, c.code && `code le ${dateFr(c.code)}`, c.conduite && `conduite le ${dateFr(c.conduite)}`].filter(Boolean).join(', ');

/** Alerte pour l'espace admin (tableau de bord et page Calendrier). */
export function alerter(data, now, eleve, type, message) {
  (data.alertes ??= []).push({ id: randomUUID(), type, eleveId: eleve.id, eleve: `${eleve.prenom} ${eleve.nom}`, autoEcoleId: eleve.autoEcoleId ?? null, message, creeLe: now(), lue: false });
  data.alertes = data.alertes.slice(-2000);
}

/** Passe une fois par quart d'heure : programme du jour et jour des examens, une seule fois par jour et par élève. */
export async function tickCalendrier(store, now = () => new Date().toISOString()) {
  const auj = jour(now());
  let envoyes = 0;
  await store.update((data) => {
    for (const u of data.utilisateurs) {
      if (u.role !== 'eleve' || !u.calendrier || u.actif === false) continue;
      const e = etatCalendrier(u.calendrier, auj);
      if (!e.phase) continue;
      const cle = `${e.phase}-${auj}`;
      const faits = (u.notifsCalendrier ??= []);
      if (faits.includes(cle)) continue;
      faits.push(cle);
      u.notifsCalendrier = faits.slice(-60);
      envoyes++;
      if (e.phase === 'code') {
        notifierEleve(data, now, u.id, `Jour ${e.jour} sur ${e.total} avant le code`, `Ton programme du jour est prêt : 15 panneaux à revoir et 3 cours toutes les 4 heures. Encore ${e.joursAvantCode} jour${e.joursAvantCode > 1 ? 's' : ''} avant l'examen du code.`, 'programme');
      } else if (e.phase === 'conduite') {
        notifierEleve(data, now, u.id, `Jour ${e.jour} sur ${e.total} avant la conduite`, `Ton programme du jour est prêt : 15 panneaux à revoir et 3 cours toutes les 4 heures. Encore ${e.joursAvantConduite} jour${e.joursAvantConduite > 1 ? 's' : ''} avant l'examen de conduite.`, 'programme');
      } else if (e.phase === 'jour-code') {
        notifierEleve(data, now, u.id, "C'est le jour du code", `Bonne chance pour ton examen du code aujourd'hui ! Ton décompte de ${JOURS_CONDUITE} jours avant l'examen de conduite commence aujourd'hui.`, 'calendrier');
        alerter(data, now, u, 'jour-code', `Examen du code aujourd'hui (${dateFr(auj)}).`);
      } else if (e.phase === 'jour-conduite') {
        notifierEleve(data, now, u.id, "C'est le jour de la conduite", "Bonne chance pour ton examen de conduite aujourd'hui !", 'calendrier');
        alerter(data, now, u, 'jour-conduite', `Examen de conduite aujourd'hui (${dateFr(auj)}).`);
      }
    }
  });
  return envoyes;
}

export function installerCalendrier(app, { store, db, now, journal, monEcole }) {
  const eleve = requireRole('eleve');
  const gestion = requireRole('admin', 'gestionnaire', 'support', 'ecole');
  const dateOuNull = (v) => (v === null ? null : rules.date({ required: false })(v));
  const corpsDates = (body) => validate(body, { visite: dateOuNull, code: dateOuNull, conduite: dateOuNull });
  const auj = () => jour(now());

  async function changer(req, eleveId, b, parEquipe) {
    return store.update((data) => {
      const u = data.utilisateurs.find((x) => x.id === eleveId && x.role === 'eleve');
      if (!u) return null;
      const avant = u.calendrier ?? {};
      const c = nouvellesDates(avant, b);
      if (c.code && c.conduite && c.conduite <= c.code) c.conduite = ajouterJours(c.code, JOURS_CONDUITE);
      u.calendrier = c;
      u.dateExamen = c.code ?? u.dateExamen ?? null; // compte à rebours déjà affiché dans le profil
      const txt = resumeDates(c);
      if (txt) {
        notifierEleve(data, now, u.id, 'Tes dates sont à jour', `${parEquipe ? "L'équipe a mis à jour ton calendrier" : 'Ton calendrier est enregistré'} : ${txt}. Tu recevras ton programme chaque jour.`, 'calendrier');
        alerter(data, now, u, 'dates', `Dates ${parEquipe ? 'modifiées par l\'équipe' : 'renseignées par l\'élève'} : ${txt}.`);
      }
      if (parEquipe) journal(data, req, 'calendrier modifié', u.id);
      return u;
    });
  }

  app.get('/api/moi/calendrier', eleve, (req, res) => {
    const u = db().utilisateurs.find((x) => x.id === req.user.id);
    res.json(etatCalendrier(u?.calendrier, auj()));
  });
  app.put('/api/moi/calendrier', eleve, async (req, res) => {
    const u = await changer(req, req.user.id, corpsDates(req.body), false);
    res.json(etatCalendrier(u.calendrier, auj()));
  });

  // ——— Espace admin ———
  const visibles = (req) => { const e = monEcole(req); return db().utilisateurs.filter((u) => u.role === 'eleve' && (!e || u.autoEcoleId === e)); };
  app.get('/api/gestion/calendrier', gestion, (req, res) => {
    const a = auj();
    res.json(visibles(req).map((u) => ({ eleveId: u.id, eleve: `${u.prenom} ${u.nom}`, telephone: u.telephone, ...etatCalendrier(u.calendrier, a) }))
      .sort((x, y) => (x.code ?? '9999').localeCompare(y.code ?? '9999')));
  });
  app.put('/api/gestion/calendrier/:eleveId', gestion, async (req, res) => {
    if (!visibles(req).some((u) => u.id === req.params.eleveId)) return res.status(404).json({ erreur: 'Élève introuvable.' });
    const u = await changer(req, req.params.eleveId, corpsDates(req.body), true);
    res.json(etatCalendrier(u.calendrier, auj()));
  });
  app.get('/api/gestion/alertes', gestion, (req, res) => {
    const e = monEcole(req);
    res.json((db().alertes ?? []).filter((x) => !e || x.autoEcoleId === e).slice(-200).reverse());
  });
  app.post('/api/gestion/alertes/lues', gestion, async (req, res) => {
    const e = monEcole(req);
    await store.update((data) => { for (const x of data.alertes ?? []) if (!e || x.autoEcoleId === e) x.lue = true; });
    res.json({ ok: true });
  });
}
