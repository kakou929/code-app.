// Achats intégrés de Google Play et de l'App Store pour la partie numérique (accès complet au code :
// cours, panneaux et quiz). La conduite et les services réels restent payés par Wave et Orange Money.
//
// L'appli n'est jamais crue sur parole : elle envoie seulement le jeton d'achat (Google) ou le numéro de
// transaction (Apple), et le serveur redemande l'achat au store avec ses propres clés.
// - Google : API Google Play Developer (purchases.products), compte de service. L'achat est ensuite
//   « confirmé » (acknowledge), sinon Google le rembourse au bout de 3 jours.
// - Apple : App Store Server API (transactions), clé In-App Purchase d'App Store Connect.
// Un achat ne sert qu'à un seul compte : un jeton déjà lié à un autre élève est refusé.
// Les clés ne sont lues que dans les variables d'environnement du serveur, jamais dans le dépôt.
import { createSign, sign as signer, randomUUID } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { requireRole } from './auth.js';
import { validate, rules } from './validate.js';
import { notifierEleve } from './suivi.js';

const b64u = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
const charge = (jws) => JSON.parse(Buffer.from(String(jws).split('.')[1] ?? '', 'base64url').toString('utf8'));

/** Réglages lus dans l'environnement. Un store sans ses clés reste désactivé. */
export function reglagesAchats(env = process.env) {
  let google = null;
  if (env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON) {
    try {
      const c = JSON.parse(env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON);
      if (c.client_email && c.private_key) google = { email: c.client_email, cle: c.private_key, tokenUri: c.token_uri || 'https://oauth2.googleapis.com/token', paquet: env.GOOGLE_PLAY_PACKAGE || 'ci.mondialcode.app' };
    } catch { console.error('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON illisible : achats Google désactivés.'); }
  }
  const apple = env.APPLE_IAP_ISSUER_ID && env.APPLE_IAP_KEY_ID && env.APPLE_IAP_PRIVATE_KEY
    ? { issuer: env.APPLE_IAP_ISSUER_ID, kid: env.APPLE_IAP_KEY_ID, cle: env.APPLE_IAP_PRIVATE_KEY.replace(/\\n/g, '\n'), bundle: env.APPLE_BUNDLE_ID || 'ci.mondialcode.app' }
    : null;
  return { produit: env.STORE_PRODUIT_CODE || 'acces_code', google, apple };
}

export function installerAchatsStores(app, { store, db, now, journal, reglages, fetchImpl = fetch, urls = {} }) {
  const r = reglages ?? { produit: 'acces_code', google: null, apple: null };
  const U = {
    google: urls.google ?? 'https://androidpublisher.googleapis.com/androidpublisher/v3',
    apple: urls.apple ?? 'https://api.storekit.itunes.apple.com',
    appleSandbox: urls.appleSandbox ?? 'https://api.storekit-sandbox.itunes.apple.com',
  };
  const eleve = requireRole('eleve');
  const equipe = requireRole('admin', 'gestionnaire', 'support');
  const limite = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => req.user.id, message: { erreur: 'Trop de vérifications d\'achat. Réessayez plus tard.' } });
  let jetonGoogle = null;

  async function accesGoogle() {
    if (jetonGoogle && jetonGoogle.fin > Date.now() + 60_000) return jetonGoogle.valeur;
    const t = Math.floor(Date.now() / 1000);
    const corps = `${b64u({ alg: 'RS256', typ: 'JWT' })}.${b64u({ iss: r.google.email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: r.google.tokenUri, iat: t, exp: t + 3600 })}`;
    const s = createSign('RSA-SHA256'); s.update(corps);
    const assertion = `${corps}.${s.sign(r.google.cle).toString('base64url')}`;
    const rep = await fetchImpl(r.google.tokenUri, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }).toString() });
    const j = await rep.json().catch(() => ({}));
    if (!rep.ok || !j.access_token) throw new Error('Connexion à Google Play refusée.');
    jetonGoogle = { valeur: j.access_token, fin: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
    return jetonGoogle.valeur;
  }

  function jwtApple() {
    const t = Math.floor(Date.now() / 1000);
    const corps = `${b64u({ alg: 'ES256', kid: r.apple.kid, typ: 'JWT' })}.${b64u({ iss: r.apple.issuer, iat: t, exp: t + 1200, aud: 'appstoreconnect-v1', bid: r.apple.bundle })}`;
    return `${corps}.${signer('sha256', Buffer.from(corps), { key: r.apple.cle, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
  }

  /** Lie l'achat à l'élève et ouvre l'accès, une seule fois. */
  async function accorder(req, achat) {
    let resultat;
    await store.update((data) => {
      data.achatsStores ??= [];
      const deja = data.achatsStores.find((a) => a.store === achat.store && a.cle === achat.cle);
      if (deja && deja.eleveId !== req.user.id) { resultat = { code: 409 }; return; }
      const u = data.utilisateurs.find((x) => x.id === req.user.id);
      if (!u) { resultat = { code: 404 }; return; }
      if (!deja) {
        data.achatsStores.push({ id: randomUUID(), ...achat, eleveId: u.id, le: now() });
        data.achatsStores = data.achatsStores.slice(-20000);
        journal(data, req, `achat ${achat.store === 'google' ? 'Google Play' : 'App Store'} : accès complet au code`, u.id);
      }
      const nouveau = !u.acces;
      u.acces = true;
      if (nouveau) notifierEleve(data, now, u.id, 'Accès complet débloqué', 'Merci pour votre achat. Tous les cours, panneaux et quiz sont maintenant ouverts.', 'paiement');
      resultat = { code: 200, nouveau };
    });
    return resultat;
  }

  const reponse = (res, r2) => {
    if (r2.code === 409) return res.status(409).json({ erreur: 'Cet achat est déjà utilisé par un autre compte.' });
    if (r2.code === 404) return res.status(404).json({ erreur: 'Compte introuvable.' });
    return res.json({ acces: true, nouveau: r2.nouveau });
  };

  app.get('/api/achats/config', (_req, res) => res.json({ produit: r.produit, google: !!r.google, apple: !!r.apple }));

  app.post('/api/achats/google', eleve, limite, async (req, res, next) => {
    try {
      const b = validate(req.body, { produit: rules.text(100), jeton: rules.text(2000) });
      if (b.jeton.length < 10) return res.status(400).json({ erreur: 'Achat inconnu.' });
      if (!r.google) return res.status(503).json({ erreur: 'Les achats Google Play ne sont pas encore ouverts.' });
      if (b.produit !== r.produit) return res.status(400).json({ erreur: 'Produit inconnu.' });
      const base = `${U.google}/applications/${encodeURIComponent(r.google.paquet)}/purchases/products/${encodeURIComponent(r.produit)}/tokens/${encodeURIComponent(b.jeton)}`;
      const cle = await accesGoogle();
      const rep = await fetchImpl(base, { headers: { Authorization: `Bearer ${cle}` } });
      if (rep.status === 404 || rep.status === 400 || rep.status === 410) return res.status(402).json({ erreur: 'Google Play ne trouve pas cet achat.' });
      if (!rep.ok) return res.status(502).json({ erreur: 'Google Play ne répond pas. Réessayez dans un instant.' });
      const a = await rep.json();
      if (a.purchaseState === 2) return res.status(202).json({ attente: true, erreur: 'Paiement en attente chez Google Play.' });
      if (a.purchaseState !== 0) return res.status(402).json({ erreur: 'Cet achat a été annulé ou remboursé.' });
      if (a.obfuscatedExternalAccountId && a.obfuscatedExternalAccountId !== req.user.id) return res.status(409).json({ erreur: 'Cet achat a été fait depuis un autre compte.' });
      if (a.acknowledgementState !== 1) {
        const ack = await fetchImpl(`${base}:acknowledge`, { method: 'POST', headers: { Authorization: `Bearer ${cle}`, 'Content-Type': 'application/json' }, body: '{}' });
        if (!ack.ok) return res.status(502).json({ erreur: 'Google Play ne répond pas. Réessayez dans un instant.' });
      }
      return reponse(res, await accorder(req, { store: 'google', cle: b.jeton, produit: r.produit, commande: a.orderId ?? null }));
    } catch (e) { if (e.message === 'Connexion à Google Play refusée.') return res.status(502).json({ erreur: 'Google Play ne répond pas. Réessayez dans un instant.' }); return next(e); }
  });

  app.post('/api/achats/apple', eleve, limite, async (req, res, next) => {
    try {
      const b = validate(req.body, { produit: rules.text(100), transaction: rules.text(64) });
      if (!r.apple) return res.status(503).json({ erreur: 'Les achats App Store ne sont pas encore ouverts.' });
      if (b.produit !== r.produit || !/^\d+$/.test(b.transaction)) return res.status(400).json({ erreur: 'Achat inconnu.' });
      const auth = { Authorization: `Bearer ${jwtApple()}` };
      let rep = await fetchImpl(`${U.apple}/inApps/v1/transactions/${b.transaction}`, { headers: auth });
      if (rep.status === 404) rep = await fetchImpl(`${U.appleSandbox}/inApps/v1/transactions/${b.transaction}`, { headers: auth });
      if (rep.status === 404 || rep.status === 400) return res.status(402).json({ erreur: 'L\'App Store ne trouve pas cet achat.' });
      if (!rep.ok) return res.status(502).json({ erreur: 'L\'App Store ne répond pas. Réessayez dans un instant.' });
      const t = charge((await rep.json()).signedTransactionInfo);
      if (t.bundleId !== r.apple.bundle || t.productId !== r.produit) return res.status(402).json({ erreur: 'Cet achat ne correspond pas à Mondial Code.' });
      if (t.revocationDate) return res.status(402).json({ erreur: 'Cet achat a été remboursé.' });
      if (t.appAccountToken && t.appAccountToken.toLowerCase() !== req.user.id.toLowerCase()) return res.status(409).json({ erreur: 'Cet achat a été fait depuis un autre compte.' });
      return reponse(res, await accorder(req, { store: 'apple', cle: String(t.originalTransactionId ?? b.transaction), produit: r.produit, commande: String(t.transactionId ?? b.transaction), essai: t.environment === 'Sandbox' }));
    } catch (e) { return next(e); }
  });

  app.get('/api/gestion/achats-stores', equipe, (_req, res) => {
    const noms = new Map(db().utilisateurs.map((u) => [u.id, `${u.prenom} ${u.nom}`]));
    res.json((db().achatsStores ?? []).slice(-500).reverse().map((a) => ({ id: a.id, store: a.store, produit: a.produit, commande: a.commande, essai: !!a.essai, le: a.le, eleveId: a.eleveId, eleveNom: noms.get(a.eleveId) ?? 'Compte supprimé' })));
  });

  return { actif: { google: !!r.google, apple: !!r.apple } };
}
