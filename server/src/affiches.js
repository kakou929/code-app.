// Affiches des offres : l'équipe prépare une affiche (titre, texte, image, bouton), puis la lance.
// Au lancement, l'affiche apparaît sur l'accueil de l'appli de tous les élèves et une notification générale
// (type « promo », pour tous) part : alerte immédiate avec Firebase quand il est réglé, sinon vérification
// du téléphone Android toutes les 15 minutes environ.
import { randomUUID } from 'node:crypto';
import { requireRole } from './auth.js';
import { validate, rules, ValidationError } from './validate.js';

export const ACTIONS_AFFICHE = ['aucune', 'promo', 'formules', 'conduite'];
const MAX_AFFICHES = 60;

export function installerAffiches(app, { store, db, now, journal, listeImages }) {
  const catalogue = requireRole('admin', 'gestionnaire');
  const image = (id) => listeImages()[`affiche-${id}`] ?? null;
  const enCours = (a, jour = now().slice(0, 10)) => a.statut === 'lancee' && (!a.finLe || a.finLe >= jour);
  const vue = (a) => ({ ...a, image: image(a.id) });
  const publique = (a) => ({ id: a.id, titre: a.titre, texte: a.texte, action: a.action, image: image(a.id), lanceeLe: a.lanceeLe, finLe: a.finLe ?? null });
  const champs = {
    titre: rules.text(80),
    texte: rules.text(240, { required: false }),
    action: rules.oneOf(ACTIONS_AFFICHE, { required: false }),
    finLe: rules.date({ required: false }),
  };
  const nettoyer = (b) => ({ titre: b.titre, texte: b.texte ?? '', action: b.action ?? 'aucune', finLe: b.finLe || null });

  // Appli élèves : affiches lancées et encore valables, la plus récente en premier.
  app.get('/api/affiches', (_req, res) => {
    res.json((db().affiches ?? []).filter((a) => enCours(a)).sort((a, b) => (b.lanceeLe ?? '').localeCompare(a.lanceeLe ?? '')).map(publique));
  });

  app.get('/api/gestion/affiches', catalogue, (_req, res) => {
    res.json([...(db().affiches ?? [])].sort((a, b) => (b.creeLe ?? '').localeCompare(a.creeLe ?? '')).map(vue));
  });
  app.post('/api/gestion/affiches', catalogue, async (req, res) => {
    const b = nettoyer(validate(req.body, champs));
    const a = await store.update((data) => {
      data.affiches ??= [];
      if (data.affiches.length >= MAX_AFFICHES) throw new ValidationError({ titre: `${MAX_AFFICHES} affiches au plus : supprimez-en une ancienne` });
      const x = { id: randomUUID().slice(0, 12), ...b, statut: 'brouillon', creeLe: now(), lanceeLe: null };
      data.affiches.push(x);
      journal(data, req, `affiche préparée : ${x.titre}`, x.id);
      return x;
    });
    res.status(201).json(vue(a));
  });
  app.put('/api/gestion/affiches/:id', catalogue, async (req, res) => {
    const b = nettoyer(validate(req.body, champs));
    const a = await store.update((data) => {
      const x = (data.affiches ?? []).find((y) => y.id === req.params.id);
      if (!x) return null;
      Object.assign(x, b, { majLe: now() });
      journal(data, req, `affiche modifiée : ${x.titre}`, x.id);
      return x;
    });
    if (!a) return res.status(404).json({ erreur: 'Affiche introuvable.' });
    res.json(vue(a));
  });
  app.delete('/api/gestion/affiches/:id', catalogue, async (req, res) => {
    const ok = await store.update((data) => {
      const avant = (data.affiches ?? []).length;
      data.affiches = (data.affiches ?? []).filter((y) => y.id !== req.params.id);
      if (data.affiches.length < avant) { journal(data, req, 'affiche supprimée', req.params.id); return true; }
      return false;
    });
    if (!ok) return res.status(404).json({ erreur: 'Affiche introuvable.' });
    res.json({ ok: true });
  });

  // Lancer : l'affiche passe sur l'accueil de tous et une notification générale part.
  app.post('/api/gestion/affiches/:id/lancer', catalogue, async (req, res) => {
    const r = await store.update((data) => {
      const x = (data.affiches ?? []).find((y) => y.id === req.params.id);
      if (!x) return null;
      if (x.finLe && x.finLe < now().slice(0, 10)) throw new ValidationError({ finLe: 'la date de fin est passée' });
      const premiere = x.statut !== 'lancee';
      x.statut = 'lancee';
      x.lanceeLe = now();
      let notification = null;
      if (premiere) {
        notification = { id: randomUUID(), titre: `Nouvelle offre : ${x.titre}`.slice(0, 80), message: x.texte || 'Découvrez la nouvelle offre dans l\'appli Mondial Code.', type: 'promo', cible: 'tous', autoEcoleId: null, eleveId: null, afficheId: x.id, creeLe: now(), par: req.user.id, lues: {} };
        (data.notifications ??= []).push(notification);
        data.notifications = data.notifications.slice(-1000);
      }
      journal(data, req, `offre lancée : ${x.titre}`, x.id);
      return { affiche: x, notification: !!notification };
    });
    if (!r) return res.status(404).json({ erreur: 'Affiche introuvable.' });
    const eleves = db().utilisateurs.filter((u) => u.role === 'eleve' && u.actif !== false).length;
    res.json({ ...vue(r.affiche), notificationEnvoyee: r.notification, eleves });
  });
  app.post('/api/gestion/affiches/:id/arreter', catalogue, async (req, res) => {
    const a = await store.update((data) => {
      const x = (data.affiches ?? []).find((y) => y.id === req.params.id);
      if (!x) return null;
      x.statut = 'arretee';
      x.arreteeLe = now();
      journal(data, req, `offre arrêtée : ${x.titre}`, x.id);
      return x;
    });
    if (!a) return res.status(404).json({ erreur: 'Affiche introuvable.' });
    res.json(vue(a));
  });

  return { cleImage: (cle) => /^affiche-[a-z0-9-]{1,60}$/.test(cle) && (db().affiches ?? []).some((a) => `affiche-${a.id}` === cle) };
}
