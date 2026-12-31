// Alertes immédiates sur le téléphone des élèves (Firebase Cloud Messaging, gratuit), même appli fermée.
// Le téléphone de l'élève donne son adresse d'alerte (« jeton Firebase ») après la connexion. Toutes les
// 5 secondes, le serveur regarde les nouveaux messages de l'équipe et les nouvelles notifications, et
// envoie une alerte avec son et pastille à chaque élève concerné. Sans clé Firebase sur l'hébergeur, rien
// n'est envoyé : l'appli Android vérifie alors elle-même ses messages environ toutes les 15 minutes.
//
// Réglage sur l'hébergeur : FIREBASE_SERVICE_ACCOUNT_JSON = tout le contenu du fichier de clé du compte de
// service Firebase (console Firebase > Paramètres du projet > Comptes de service > Générer une clé).
import { createSign } from 'node:crypto';
import { rules, validate } from './validate.js';
import { requireRole } from './auth.js';

const b64u = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
const MAX_APPAREILS = 5;

export function reglagesPush(env = process.env) {
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) return null;
  try {
    const c = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
    if (c.client_email && c.private_key && c.project_id) return { email: c.client_email, cle: c.private_key, projet: c.project_id, tokenUri: c.token_uri || 'https://oauth2.googleapis.com/token' };
  } catch { /* illisible */ }
  console.error('FIREBASE_SERVICE_ACCOUNT_JSON illisible : alertes immédiates désactivées.');
  return null;
}

export function installerPush(app, { store, db, now, reglages, fetchImpl = fetch, urlFcm = 'https://fcm.googleapis.com/v1', intervalle = 5000 }) {
  const eleve = requireRole('eleve');
  const r = reglages ?? null;

  // ——— Appareils de l'élève (adresses d'alerte Firebase) ———
  app.get('/api/push/config', (_req, res) => res.json({ actif: !!r }));
  // Pour l'espace admin : alertes réglées ou non, et nombre de téléphones d'élèves qui peuvent les recevoir.
  app.get('/api/gestion/push', requireRole('admin', 'gestionnaire'), (_req, res) => {
    const a = db().appareils ?? [];
    res.json({ actif: !!r, appareils: a.length, eleves: new Set(a.map((x) => x.eleveId)).size });
  });
  app.post('/api/moi/appareils', eleve, async (req, res) => {
    const b = validate(req.body, { jeton: (v) => (typeof v === 'string' && v.length >= 20 && v.length <= 4096 && /^[\w:.-]+$/.test(v) ? null : 'jeton invalide'), plateforme: rules.oneOf(['android', 'ios']) });
    await store.update((data) => {
      data.appareils = (data.appareils ?? []).filter((a) => a.jeton !== b.jeton);
      data.appareils.push({ eleveId: req.user.id, jeton: b.jeton, plateforme: b.plateforme, le: now() });
      // Au plus 5 appareils par élève : on garde les plus récents.
      const siens = data.appareils.filter((a) => a.eleveId === req.user.id);
      if (siens.length > MAX_APPAREILS) {
        const enTrop = new Set(siens.slice(0, siens.length - MAX_APPAREILS).map((a) => a.jeton));
        data.appareils = data.appareils.filter((a) => !enTrop.has(a.jeton));
      }
    });
    res.status(204).end();
  });
  app.delete('/api/moi/appareils', eleve, async (req, res) => {
    const jeton = typeof req.body?.jeton === 'string' ? req.body.jeton : null;
    await store.update((data) => { data.appareils = (data.appareils ?? []).filter((a) => a.eleveId !== req.user.id || (jeton && a.jeton !== jeton)); });
    res.status(204).end();
  });

  if (!r) return { verifier: async () => 0, arreter: () => {} };

  // ——— Envoi ———
  let acces = null;
  async function jetonAcces() {
    if (acces && acces.fin > Date.now() + 60_000) return acces.valeur;
    const t = Math.floor(Date.now() / 1000);
    const corps = `${b64u({ alg: 'RS256', typ: 'JWT' })}.${b64u({ iss: r.email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: r.tokenUri, iat: t, exp: t + 3600 })}`;
    const s = createSign('RSA-SHA256'); s.update(corps);
    const assertion = `${corps}.${s.sign(r.cle).toString('base64url')}`;
    const rep = await fetchImpl(r.tokenUri, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }).toString() });
    const j = await rep.json().catch(() => ({}));
    if (!rep.ok || !j.access_token) throw new Error('Connexion à Firebase refusée.');
    acces = { valeur: j.access_token, fin: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
    return acces.valeur;
  }

  const couper = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
  async function envoyer(appareil, titre, texte, type) {
    const message = {
      token: appareil.jeton,
      notification: { title: couper(titre, 80), body: couper(texte, 180) },
      data: { type, ouvrir: type === 'message' ? 'messages' : 'notifications' },
      android: { priority: 'HIGH', notification: { channel_id: 'messages', sound: 'default', notification_count: 1 } },
      apns: { payload: { aps: { sound: 'default', badge: 1 } } },
    };
    const rep = await fetchImpl(`${urlFcm}/projects/${r.projet}/messages:send`, { method: 'POST', headers: { Authorization: `Bearer ${await jetonAcces()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ message }) });
    if (rep.ok) return 'ok';
    const j = await rep.json().catch(() => ({}));
    const code = JSON.stringify(j);
    // Appli désinstallée ou adresse périmée : on oublie cet appareil.
    if (rep.status === 404 || code.includes('UNREGISTERED') || code.includes('INVALID_ARGUMENT')) return 'perime';
    return 'erreur';
  }

  // Ce qui existe au démarrage est déjà connu : seules les nouveautés partent.
  const vus = new Set([...(db().messages ?? []).map((m) => m.id), ...(db().notifications ?? []).map((n) => n.id)]);
  let enCours = false;

  async function verifier() {
    if (enCours) return 0;
    enCours = true;
    try {
      const data = db();
      const alertes = [];
      for (const m of data.messages ?? []) {
        if (vus.has(m.id)) continue;
        vus.add(m.id);
        if (m.de === 'equipe') alertes.push({ eleves: [m.eleveId], titre: "Nouveau message de l'équipe Mondial Code", texte: m.texte, type: 'message' });
      }
      const eleves = (data.utilisateurs ?? []).filter((u) => u.role === 'eleve' && u.actif !== false);
      for (const n of data.notifications ?? []) {
        if (vus.has(n.id)) continue;
        vus.add(n.id);
        if (n.type === 'programme') continue; // déjà rappelé par le téléphone lui-même
        const cibles = n.cible === 'eleve' ? [n.eleveId] : n.cible === 'ecole' ? eleves.filter((u) => u.autoEcoleId === n.autoEcoleId).map((u) => u.id) : eleves.map((u) => u.id);
        alertes.push({ eleves: cibles, titre: n.titre, texte: n.message, type: n.type });
      }
      if (!alertes.length) return 0;
      const perimes = new Set();
      let n = 0;
      for (const a of alertes) {
        const qui = new Set(a.eleves);
        for (const ap of (data.appareils ?? []).filter((x) => qui.has(x.eleveId))) {
          try {
            const res = await envoyer(ap, a.titre, a.texte, a.type);
            if (res === 'ok') n++;
            if (res === 'perime') perimes.add(ap.jeton);
          } catch (e) { console.error('Alerte Firebase impossible', e.message); }
        }
      }
      if (perimes.size) await store.update((d) => { d.appareils = (d.appareils ?? []).filter((x) => !perimes.has(x.jeton)); });
      return n;
    } finally {
      enCours = false;
    }
  }

  const timer = intervalle > 0 ? setInterval(() => { verifier().catch((e) => console.error('Alertes', e)); }, intervalle) : null;
  timer?.unref?.();
  return { verifier, arreter: () => timer && clearInterval(timer) };
}
