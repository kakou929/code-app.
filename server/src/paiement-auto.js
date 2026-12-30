// Paiement automatique : l'élève paie sur la page du fournisseur, le fournisseur prévient le serveur,
// et le serveur enregistre le versement tout seul (reçu, notification, reste à payer).
//
// - Wave : API officielle Wave Business (Checkout). Confirmation par webhook signé (en-tête Wave-Signature,
//   HMAC-SHA256 de « horodatage + corps brut » avec le secret du webhook).
// - Orange Money (et MTN, Moov) : agrégateur CinetPay. La notification n'est jamais crue sur parole :
//   le serveur vérifie le jeton x-token (HMAC-SHA256) puis redemande l'état du paiement à CinetPay.
//
// Dans les deux cas, le montant et la devise reçus doivent être exactement ceux que le serveur a demandés,
// et un paiement ne compte qu'une fois, même si le fournisseur prévient plusieurs fois.
// Les clés ne sont lues que dans les variables d'environnement du serveur, jamais dans le dépôt.
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireRole } from './auth.js';
import { validate, rules } from './validate.js';

const egal = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};
const hmac = (secret, texte) => createHmac('sha256', secret).update(texte).digest('hex');

/** Vérifie l'en-tête Wave-Signature : t=<horodatage>,v1=<signature>[,v1=…]. */
export function signatureWaveOk(entete, corps, secret, maintenant = Date.now()) {
  if (!entete || !secret || !Buffer.isBuffer(corps)) return false;
  const parts = String(entete).split(',').map((p) => p.trim().split('='));
  const t = parts.find(([k]) => k === 't')?.[1];
  const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!t || !/^\d+$/.test(t) || !sigs.length) return false;
  if (Math.abs(maintenant / 1000 - Number(t)) > 300) return false;
  const attendu = hmac(secret, t + corps.toString('utf8'));
  return sigs.some((s) => egal(s, attendu));
}

/** Champs signés par CinetPay, dans cet ordre (documentation « HMAC »). */
const CHAMPS_CINETPAY = ['cpm_site_id', 'cpm_trans_id', 'cpm_trans_date', 'cpm_amount', 'cpm_currency', 'signature', 'payment_method', 'cel_phone_num', 'cpm_phone_prefixe', 'cpm_language', 'cpm_version', 'cpm_payment_config', 'cpm_page_action', 'cpm_custom', 'cpm_designation', 'cpm_error_message'];
export const jetonCinetPay = (corps, secret) => hmac(secret, CHAMPS_CINETPAY.map((c) => corps[c] ?? '').join(''));

/** Réglages lus dans l'environnement. Un fournisseur sans ses clés reste désactivé. */
export function reglagesPaiement(env = process.env) {
  return {
    publicUrl: (env.PUBLIC_URL ?? '').replace(/\/$/, ''),
    wave: env.WAVE_API_KEY && env.WAVE_WEBHOOK_SECRET ? { cle: env.WAVE_API_KEY, secret: env.WAVE_WEBHOOK_SECRET } : null,
    cinetpay: env.CINETPAY_APIKEY && env.CINETPAY_SITE_ID && env.CINETPAY_SECRET_KEY ? { apikey: env.CINETPAY_APIKEY, siteId: env.CINETPAY_SITE_ID, secret: env.CINETPAY_SECRET_KEY } : null,
  };
}

export function installerPaiementAuto(app, { store, db, now, journal, commandeVue, enregistrerVersement, reglages, fetchImpl = fetch }) {
  const r = reglages;
  const actif = { wave: !!(r.wave && r.publicUrl.startsWith('https://')), orange: !!(r.cinetpay && r.publicUrl.startsWith('https://')) };
  const eleve = requireRole('eleve');
  const caisse = requireRole('admin', 'gestionnaire');
  const SYSTEME = { user: { id: 'paiement-automatique' } };
  const limite = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => req.user.id, message: { erreur: 'Trop de paiements commencés. Réessayez plus tard.' } });

  const vue = (p) => ({ ref: p.ref, moyen: p.moyen, montant: p.montant, statut: p.statut, creeLe: p.creeLe, payeLe: p.payeLe ?? null, recu: p.recu ?? null, motif: p.motif ?? null });

  /** Enregistre le paiement une seule fois : reçu, accès, notification et reste à payer. */
  async function confirmer(ref, { montant, devise, transaction }) {
    return store.update((data) => {
      const p = (data.paiementsEnLigne ?? []).find((x) => x.ref === ref);
      if (!p || p.statut === 'paye') return p ?? null;
      if (String(montant) !== String(p.montant) || devise !== 'XOF') {
        p.statut = 'a_verifier';
        p.motif = `montant ou devise différents (${montant} ${devise})`;
        journal(data, SYSTEME, `paiement en ligne ${p.moyen} à vérifier : ${p.motif}`, p.eleveId);
        return p;
      }
      const c = data.commandes.find((x) => x.id === p.commandeId);
      if (!c) { p.statut = 'a_verifier'; p.motif = 'formule introuvable'; return p; }
      const v = enregistrerVersement(data, SYSTEME, c, { montant: p.montant, moyen: p.moyen === 'wave' ? 'Wave' : 'Orange Money', reference: transaction || p.ref });
      p.statut = 'paye';
      p.payeLe = now();
      p.recu = v.recu;
      p.transaction = transaction ?? null;
      return p;
    });
  }

  // ——— Public : l'appli sait quels paiements automatiques sont ouverts ———
  app.get('/api/paiements/auto', (_req, res) => res.json(actif));

  // ——— Élève : commencer un paiement ———
  app.post('/api/moi/commandes/:id/payer', eleve, limite, async (req, res) => {
    const b = validate(req.body, { moyen: rules.oneOf(['wave', 'orange']) });
    if (!actif[b.moyen]) return res.status(409).json({ erreur: 'Le paiement automatique n\'est pas encore ouvert pour ce moyen. Utilisez le paiement avec référence.' });
    const c = db().commandes.find((x) => x.id === req.params.id && x.eleveId === req.user.id);
    if (!c) return res.status(404).json({ erreur: 'Formule introuvable.' });
    // Le montant vient toujours du serveur : le prochain versement de l'échéancier.
    const montant = commandeVue(c).prochain;
    if (!montant) return res.status(409).json({ erreur: 'Cette formule est déjà payée.' });
    const u = db().utilisateurs.find((x) => x.id === req.user.id);
    const ref = `MC${Date.now().toString(36).toUpperCase()}${randomUUID().slice(0, 6).toUpperCase()}`;
    const retour = `${r.publicUrl}/paiement/retour?ref=${ref}`;
    let url, session = null;
    try {
      if (b.moyen === 'wave') {
        const rep = await fetchImpl('https://api.wave.com/v1/checkout/sessions', {
          method: 'POST',
          headers: { Authorization: `Bearer ${r.wave.cle}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ amount: String(montant), currency: 'XOF', client_reference: ref, success_url: retour, error_url: `${retour}&echec=1` }),
        });
        const j = await rep.json();
        if (!rep.ok || !j.wave_launch_url) throw new Error(`Wave ${rep.status}`);
        url = j.wave_launch_url; session = j.id;
      } else {
        const rep = await fetchImpl('https://api-checkout.cinetpay.com/v2/payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            apikey: r.cinetpay.apikey, site_id: r.cinetpay.siteId, transaction_id: ref, amount: montant, currency: 'XOF',
            description: 'Formule Mondial Code', notify_url: `${r.publicUrl}/api/paiements/cinetpay/notification`, return_url: retour,
            channels: 'MOBILE_MONEY', lang: 'fr', customer_name: u.nom, customer_surname: u.prenom, customer_phone_number: u.telephone,
          }),
        });
        const j = await rep.json();
        if (String(j.code) !== '201' || !j.data?.payment_url) throw new Error(`CinetPay ${j.code}`);
        url = j.data.payment_url; session = j.data.payment_token ?? null;
      }
    } catch (e) {
      return res.status(502).json({ erreur: 'Le service de paiement ne répond pas. Réessayez dans un instant ou utilisez le paiement avec référence.' });
    }
    const p = await store.update((data) => {
      const x = { ref, commandeId: c.id, eleveId: req.user.id, moyen: b.moyen, montant, statut: 'en_attente', session, creeLe: now() };
      (data.paiementsEnLigne ??= []).push(x);
      data.paiementsEnLigne = data.paiementsEnLigne.slice(-5000);
      return x;
    });
    res.status(201).json({ ...vue(p), url });
  });

  app.get('/api/moi/paiements-en-ligne/:ref', eleve, (req, res) => {
    const p = (db().paiementsEnLigne ?? []).find((x) => x.ref === req.params.ref && x.eleveId === req.user.id);
    if (!p) return res.status(404).json({ erreur: 'Paiement introuvable.' });
    res.json(vue(p));
  });

  // ——— Wave : webhook signé ———
  app.post('/api/paiements/wave/webhook', async (req, res) => {
    if (!r.wave || !signatureWaveOk(req.get('wave-signature'), req.rawBody, r.wave.secret)) return res.status(401).json({ erreur: 'Signature invalide.' });
    const ev = req.body ?? {};
    if (ev.type !== 'checkout.session.completed') return res.json({ ok: true });
    const d = ev.data ?? {};
    if (d.payment_status !== 'succeeded' || !d.client_reference) return res.json({ ok: true });
    await confirmer(d.client_reference, { montant: d.amount, devise: d.currency, transaction: d.transaction_id ?? d.id });
    res.json({ ok: true });
  });

  // ——— CinetPay (Orange Money) : notification vérifiée ———
  app.get('/api/paiements/cinetpay/notification', (_req, res) => res.send('OK'));
  app.post('/api/paiements/cinetpay/notification', express.urlencoded({ extended: false, limit: '20kb' }), async (req, res) => {
    const corps = req.body ?? {};
    if (!r.cinetpay) return res.status(401).json({ erreur: 'Paiement non configuré.' });
    const jeton = req.get('x-token') ?? '';
    if (!jeton || !egal(jeton, jetonCinetPay(corps, r.cinetpay.secret)) || String(corps.cpm_site_id) !== String(r.cinetpay.siteId)) return res.status(401).json({ erreur: 'Jeton invalide.' });
    const ref = String(corps.cpm_trans_id ?? '');
    const p = (db().paiementsEnLigne ?? []).find((x) => x.ref === ref);
    if (!p || p.statut === 'paye') return res.send('OK');
    // On ne croit pas la notification : on demande l'état du paiement à CinetPay.
    try {
      const rep = await fetchImpl('https://api-checkout.cinetpay.com/v2/payment/check', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apikey: r.cinetpay.apikey, site_id: r.cinetpay.siteId, transaction_id: ref }),
      });
      const j = await rep.json();
      if (j.data?.status === 'ACCEPTED') await confirmer(ref, { montant: j.data.amount, devise: j.data.currency, transaction: j.data.operator_id ?? ref });
      else if (j.data?.status === 'REFUSED') await store.update((data) => { const x = data.paiementsEnLigne.find((y) => y.ref === ref); if (x && x.statut === 'en_attente') x.statut = 'refuse'; });
    } catch {
      return res.status(502).send('Vérification impossible');
    }
    res.send('OK');
  });

  // ——— Page de retour, après le paiement ———
  app.get('/paiement/retour', (req, res) => {
    const ok = req.query.echec === undefined;
    res.type('html').send(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mondial Code</title><body style="font-family:sans-serif;text-align:center;padding:48px 24px;color:#0B1233"><h1 style="color:#2952FF">${ok ? 'Merci' : 'Paiement non terminé'}</h1><p>${ok ? 'Votre paiement est en cours de confirmation. Revenez dans l’appli Mondial Code : votre reçu y apparaît dans quelques secondes.' : 'Le paiement n’a pas abouti. Revenez dans l’appli Mondial Code pour réessayer.'}</p></body></html>`);
  });

  // ——— Espace admin ———
  app.get('/api/gestion/paiements-en-ligne', caisse, (_req, res) => {
    const noms = new Map(db().utilisateurs.map((u) => [u.id, `${u.prenom} ${u.nom}`]));
    res.json({ actif, liste: (db().paiementsEnLigne ?? []).slice(-300).reverse().map((p) => ({ ...vue(p), eleve: noms.get(p.eleveId) ?? 'Compte supprimé' })) });
  });

  return { actif, confirmer };
}
