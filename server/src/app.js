// API de l'appli Code.
// Public : santé, réglages, auto-écoles actives et leurs offres.
// Élève : inscription, connexion, profil, progression, demandes d'inscription ou de leçon, suppression du compte.
// Gestion : administrateur (tout) et compte d'auto-école (ses demandes et ses élèves seulement).
import { randomUUID, randomInt } from 'node:crypto';
import { readFile, writeFile, mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readUser, requireRole, signToken, verifyPassword, hashPassword, motDePasseFaible, ROLES_EQUIPE } from './auth.js';
import { validate, rules, ValidationError } from './validate.js';
import { installerExtras } from './extras.js';
import { installerSuivi, notifierEleve } from './suivi.js';
import { installerPaiementAuto } from './paiement-auto.js';
import { installerAchatsStores } from './achats-stores.js';
import { installerPush } from './push.js';
import { installerAffiches } from './affiches.js';
import { installerEspaceMoniteur } from './espace-moniteur.js';
import { installerCalendrier, etatCalendrier } from './calendrier.js';

const maintenant = () => new Date().toISOString();
const tel = (v) => {
  const d = String(v ?? '').replace(/\D/g, '');
  return d.length === 13 && d.startsWith('225') ? d.slice(3) : d;
};
const STATUTS = ['nouvelle', 'confirmee', 'refusee', 'annulee'];

/** Cours livrés avec l'appli : utilisés tant que l'espace admin ne les a pas modifiés. */
let _coursDefaut;
const coursDefaut = () => (_coursDefaut ??= JSON.parse(readFileSync(fileURLToPath(new URL('./data/cours-defaut.json', import.meta.url)), 'utf8'))
  .map((c, i) => ({ ...c, couleur: null, ordre: i + 1, actif: true, lessons: c.lessons.map((l, j) => ({ ...l, ordre: j + 1, actif: true })) })));

/** Rubriques de l'appli dont l'image peut être changée depuis l'espace admin. */
export const RUBRIQUES = [
  { cle: 'banniere', nom: 'Bannière publicitaire', ou: 'En haut de toutes les rubriques (format large, 4 fois plus large que haut)' },
  { cle: 'promo', nom: 'Offre promotionnelle', ou: 'Onglet Offres, grand encart du haut' },
  { cle: 'offres', nom: 'Nos offres', ou: 'Onglet Offres et page Nos offres' },
  { cle: 'examen', nom: 'Examen blanc', ou: 'Onglet Code' },
  { cle: 'series', nom: 'Séries de quiz', ou: 'Onglet Code' },
  { cle: 'theorie', nom: 'Cours de théorie', ou: 'Onglet Code' },
  { cle: 'panneaux', nom: 'Panneaux de signalisation', ou: 'Onglet Code' },
  { cle: 'erreurs', nom: 'Mes erreurs', ou: 'Onglet Code' },
  { cle: 'stats', nom: 'Mes statistiques', ou: 'Onglet Code' },
  { cle: 'vehicule', nom: 'Commander un véhicule', ou: 'Onglet Conduite' },
  { cle: 'autoecoles', nom: 'Offres des auto-écoles', ou: 'Onglet Conduite' },
  { cle: 'livret', nom: "Livret d'apprentissage", ou: 'Onglet Conduite' },
  { cle: 'heures', nom: 'Mes heures de conduite', ou: 'Onglet Conduite' },
  { cle: 'notes', nom: 'Mes notes', ou: 'Onglet Profil et Conduite' },
  { cle: 'theme-circulation', nom: 'Questions : Circulation routière', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-conducteur', nom: 'Questions : Le conducteur', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-route', nom: 'Questions : La route', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-usagers', nom: 'Questions : Les autres usagers', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-divers', nom: 'Questions : Notions diverses', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-secours', nom: 'Questions : Premiers secours', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-vehicule', nom: 'Questions : Prendre et quitter son véhicule', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-mecanique', nom: 'Questions : Mécanique et équipements', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-securite', nom: 'Questions : Sécurité du passager et du véhicule', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-environnement', nom: 'Questions : Environnement', ou: 'Quiz, questions sans panneau' },
];
const TYPES_IMAGE = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
/** Vérifie que le contenu est bien une image du type annoncé (signature des premiers octets). */
const signatureOk = (buf, type) => (type === 'image/jpeg' && buf[0] === 0xff && buf[1] === 0xd8)
  || (type === 'image/png' && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
  || (type === 'image/webp' && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP');
/** Formules proposées dans l'appli. versements : paiement en plusieurs fois possible (premier versement d'abord). */
export const FORMULES = [
  { id: 'code-conduite', nom: 'Code + conduite', prix: 35000, details: ['Formation au code et à la conduite', 'Ouverture et suivi de ton dossier', 'Plus rien d\'autre à payer à l\'auto-école'] },
  { id: 'abcde', nom: 'Catégories A, B, C, D et E', prix: 110000, versements: [50000, 30000, 30000], details: ['Toutes les catégories de permis', 'Formation code et conduite'] },
  { id: 'ab', nom: 'Catégories A et B', prix: 85000, details: ['Permis moto et voiture', 'Formation code et conduite'] },
  { id: 'a', nom: 'Catégorie A', prix: 65000, details: ['Permis moto', 'Formation code et conduite'] },
];
const MOYENS = ['Wave', 'Orange Money', 'MTN MoMo', 'Moov Money', 'Espèces', 'Carte bancaire', 'Autre'];
const listeCourte = (max, len = 120) => (v) => (v === undefined || (Array.isArray(v) && v.length <= max && v.every((x) => typeof x === 'string' && x.length <= len)) ? null : `liste de ${max} textes au plus`);
const listeObjets = (max) => (v) => (v === undefined || (Array.isArray(v) && v.length <= max && v.every((x) => x && typeof x === 'object' && !Array.isArray(x) && JSON.stringify(x).length <= 300)) ? null : `liste de ${max} éléments au plus`);
/** Point GPS envoyé par l'appli : latitude et longitude en degrés. */
const point = ({ required = true } = {}) => (v) => {
  if (v === undefined || v === null) return required ? 'requis' : null;
  return v && typeof v === 'object' && typeof v.lat === 'number' && typeof v.lng === 'number' && Math.abs(v.lat) <= 90 && Math.abs(v.lng) <= 180 ? null : 'point { lat, lng } attendu';
};
/** Distance de route estimée : distance à vol d'oiseau × 1,3 (les rues ne vont pas en ligne droite). */
export const distanceKm = (a, b) => {
  const r = (x) => (x * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * 1.3 * 10) / 10;
};
/** Prix du trajet : prise en charge + prix au kilomètre, arrondi à la centaine de FCFA supérieure. */
export const prixTrajet = (km, c) => Math.ceil(((c.prixPriseEnCharge ?? 1000) + km * (c.prixKm ?? 300)) / 100) * 100;
const lienOk = (v) => (v === '' || v === undefined || (typeof v === 'string' && v.length <= 500 && /^https:\/\/[^\s]+$/.test(v)) ? null : 'adresse https://');

/** Ce qu'on renvoie d'un compte : jamais le mot de passe. */
export const publicUser = (u) => u && ({
  id: u.id, role: u.role, prenom: u.prenom, nom: u.nom, telephone: u.telephone, categorie: u.categorie ?? 'B',
  autoEcoleId: u.autoEcoleId ?? null, dateExamen: u.dateExamen ?? null, creeLe: u.creeLe, aChanger: !!u.aChanger, moniteurId: u.moniteurId ?? null,
  acces: u.role === 'eleve' ? !!u.acces : undefined,
});

/** Mot de passe provisoire lisible : 3 groupes de 4 caractères sans lettres ambiguës. */
const provisoire = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; return Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => a[randomInt(a.length)]).join('')).join('-'); };

export const publicEcole = (a) => ({
  id: a.id, nom: a.nom, commune: a.commune, adresse: a.adresse, telephone: a.telephone ?? '', note: a.note ?? 0, avis: a.avis ?? 0,
  categories: a.categories ?? [], creneaux: a.creneaux ?? [], offres: (a.offres ?? []).filter((o) => o.actif !== false),
});

const mdp = (v) => (typeof v === 'string' && v.length >= 8 && v.length <= 100 ? null : '8 caractères au moins');
const offreSchema = {
  id: rules.text(60, { required: false }),
  titre: rules.text(80),
  prix: rules.int(0, 5_000_000),
  prixAvant: rules.int(0, 5_000_000, { required: false }),
  heures: rules.int(0, 200),
  details: (v) => (v === undefined || (Array.isArray(v) && v.length <= 12 && v.every((x) => typeof x === 'string' && x.length <= 120)) ? null : 'liste de textes'),
  finLe: rules.date({ required: false }),
  actif: rules.bool({ required: false }),
};
const ecoleSchema = {
  nom: rules.text(80),
  commune: rules.text(60),
  adresse: rules.text(160, { required: false }),
  telephone: rules.phoneCI({ required: false }),
  note: (v) => (v === undefined || (typeof v === 'number' && v >= 0 && v <= 5) ? null : 'entre 0 et 5'),
  avis: rules.int(0, 1_000_000, { required: false }),
  categories: (v) => (v === undefined || (Array.isArray(v) && v.every((c) => ['A', 'B', 'C', 'D', 'E'].includes(c))) ? null : 'catégories A à E'),
  creneaux: (v) => (v === undefined || (Array.isArray(v) && v.length <= 20 && v.every((c) => /^([01]\d|2[0-3]):[0-5]\d$/.test(c))) ? null : 'heures au format HH:MM'),
  actif: rules.bool({ required: false }),
  offres: (v) => {
    if (v === undefined) return null;
    if (!Array.isArray(v) || v.length > 20) return 'liste d\'offres';
    for (const o of v) {
      // Date de fin : vide = pas de fin ; JJ/MM/AAAA (saisie à la française) ramené à AAAA-MM-JJ.
      if (o && typeof o === 'object') {
        if (o.finLe === '' || o.finLe === null) delete o.finLe;
        const fr = typeof o.finLe === 'string' ? /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(o.finLe.trim()) : null;
        if (fr) o.finLe = `${fr[3]}-${fr[2].padStart(2, '0')}-${fr[1].padStart(2, '0')}`;
      }
      try { validate(o, offreSchema); } catch (e) { return 'offre invalide : ' + JSON.stringify(e.details); }
    }
    return null;
  },
};

export function createApp({ store, jwtSecret, corsOrigins = [], trustProxy = 0, staticDir = null, adminDir = null, forceHttps = false, paiement = { publicUrl: '', wave: null, cinetpay: null }, achats = null, achatsUrls = {}, push = null, pushOptions = {}, fetchImpl = fetch, now: horloge = null }) {
  const now = horloge ?? maintenant;
  const app = express();
  if (trustProxy) app.set('trust proxy', trustProxy);
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: { directives: { 'script-src': ["'self'", "'unsafe-inline'"], 'script-src-attr': ["'unsafe-inline'"] } } }));
  // L'appli mobile n'envoie pas d'en-tête Origin ; seuls les sites web listés dans CORS_ORIGINS sont acceptés.
  app.use(cors({ origin: (origin, cb) => cb(null, !origin || corsOrigins.includes(origin) || corsOrigins.includes('*')) }));
  // HTTPS obligatoire en production (FORCE_HTTPS=1, derrière l'hébergeur avec TRUST_PROXY=1).
  // Contrôle de santé de l'hébergeur : appelé en interne, sans https, et ne renvoie aucune donnée.
  app.get('/api/sante', (_req, res) => res.json({ ok: true }));
  if (forceHttps) app.use((req, res, next) => (req.secure ? next() : res.status(403).json({ erreur: 'Connexion sécurisée (https) requise.' })));
  // Limite générale : 300 appels par minute et par adresse, contre les robots et les attaques par saturation.
  app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false, message: { erreur: 'Trop de demandes. Réessayez dans une minute.' } }));
  // Le corps brut est gardé pour les webhooks de paiement, dont la signature porte sur les octets reçus.
  app.use(express.json({ limit: '300kb', verify: (req, _res, buf) => { if (req.originalUrl.startsWith('/api/paiements/')) req.rawBody = buf; } }));
  app.use(readUser(jwtSecret));

  const limiteConnexion = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { erreur: 'Trop d\'essais. Réessayez dans quelques minutes.' } });
  const db = () => store.data;
  let extras = null;
  let affiches = null;
  let espaceMoniteur = null;
  let auto = null;
  /** Formules : la première suit le prix réglé dans l'espace admin. */
  const formules = () => FORMULES.map((f) => (f.id === 'code-conduite' ? { ...f, prix: db().config.prixFormule ?? f.prix } : f));
  const commandeVue = (c) => {
    const paye = c.versements.reduce((s, v) => s + v.montant, 0);
    const prochain = c.echeancier.find((_, i) => i >= c.versements.length) ?? Math.max(0, c.total - paye);
    return { ...c, paye, reste: Math.max(0, c.total - paye), prochain: paye >= c.total ? 0 : Math.min(prochain, c.total - paye), statut: paye >= c.total ? 'payee' : paye > 0 ? 'en_cours' : 'en_attente' };
  };
  const moi = (req) => db().utilisateurs.find((u) => u.id === req.user?.id && u.actif !== false);
  const journal = (data, req, action, cible) => { data.journal.push({ at: now(), par: req.user?.id ?? null, action, cible }); data.journal = data.journal.slice(-2000); };

  // Un compte désactivé ou supprimé, ou dont le mot de passe a changé, perd l'accès immédiatement,
  // même avec un jeton encore valide. Le rôle est relu à chaque appel : un rôle retiré l'est tout de suite.
  app.use('/api', (req, res, next) => {
    if (req.user) {
      const u = moi(req);
      if (!u || (u.jv ?? 0) !== req.user.v) req.user = null;
      else req.user.role = u.role;
    }
    next();
  });

  // ——— Public ———
  app.get('/api/config', (_req, res) => res.json({ telephoneAide: db().config.telephoneAide ?? '', emailAide: db().config.emailAide ?? '', lienPaiement: db().config.lienPaiement ?? '', prixFormule: db().config.prixFormule ?? 35000, formules: formules(), prixPriseEnCharge: db().config.prixPriseEnCharge ?? 1000, prixKm: db().config.prixKm ?? 300, prixLecon: db().config.prixLecon ?? 5000,
    fraisVisite: db().config.fraisVisite ?? 21100, fraisPermis: db().config.fraisPermis ?? 12500,
    paiement: { wave: { numero: db().config.waveNumero ?? '', lien: db().config.waveLien ?? '' }, orange: { numero: db().config.orangeNumero ?? '' } }, paiementAuto: auto?.actif ?? { wave: false, orange: false },
    banniere: { active: db().config.banniereActive === true, texte: db().config.banniereTexte ?? '', lien: db().config.banniereLien ?? '' } }));

  // ——— Cours de théorie : modifiables depuis l'espace admin, sinon ceux livrés avec l'appli ———
  const ICONES_COURS = ['danger', 'priority', 'speed', 'firstAid', 'driver', 'road', 'traffic', 'rain', 'shield', 'key', 'doc', 'cours', 'conduite', 'bus', 'flag', 'pin', 'clock', 'bulb', 'star', 'users'];
  const TYPES_BLOCS = ['p', 'list', 'tip', 'warn', 'signs', 'loi'];
  const tousLesCours = () => db().cours ?? coursDefaut();
  const cleImageOk = (cle) => RUBRIQUES.some((r) => r.cle === cle)
    || (/^cours-[a-z0-9-]{1,60}$/.test(cle) && tousLesCours().some((c) => `cours-${c.id}` === cle))
    || (/^lecon-[a-z0-9-]{1,60}$/.test(cle) && tousLesCours().some((c) => c.lessons.some((l) => `lecon-${l.id}` === cle)))
    || !!extras?.cleImage(cle)
    || !!affiches?.cleImage(cle)
    || !!espaceMoniteur?.cleImage(cle);
  const parOrdre = (a, b) => (a.ordre ?? 0) - (b.ordre ?? 0);
  const coursPublics = () => {
    const img = listeImages();
    return tousLesCours().filter((c) => c.actif !== false).sort(parOrdre).map((c) => ({
      ...c, image: img[`cours-${c.id}`] ?? null,
      lessons: c.lessons.filter((l) => l.actif !== false).sort(parOrdre).map((l) => ({ ...l, image: img[`lecon-${l.id}`] ?? null })),
    }));
  };
  /** Vérifie la liste complète des cours envoyée par l'espace admin. Renvoie un message d'erreur ou null. */
  const erreurCours = (cours) => {
    if (!Array.isArray(cours) || cours.length === 0 || cours.length > 60) return 'Il faut entre 1 et 60 cours.';
    const ids = new Set();
    const idOk = (id) => typeof id === 'string' && /^[a-z0-9-]{1,60}$/.test(id) && !ids.has(id) && ids.add(id);
    const txt = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
    for (const c of cours) {
      if (!idOk(c?.id)) return `Cours : identifiant invalide ou en double (${c?.id ?? '?'}).`;
      if (!txt(c.titre, 120)) return `Cours ${c.id} : titre obligatoire (120 caractères au plus).`;
      if (!ICONES_COURS.includes(c.icon)) return `Cours ${c.id} : icône inconnue.`;
      if (c.couleur != null && c.couleur !== '' && !/^#[0-9a-fA-F]{6}$/.test(c.couleur)) return `Cours ${c.id} : couleur attendue au format #RRGGBB.`;
      if (!Number.isInteger(c.ordre ?? 0) || typeof (c.actif ?? true) !== 'boolean') return `Cours ${c.id} : ordre ou état invalide.`;
      if (!Array.isArray(c.lessons) || c.lessons.length > 40) return `Cours ${c.id} : 40 leçons au plus.`;
      for (const l of c.lessons) {
        if (!idOk(l?.id)) return `Leçon : identifiant invalide ou en double (${l?.id ?? '?'}).`;
        if (!txt(l.titre, 120)) return `Leçon ${l.id} : titre obligatoire.`;
        if (!Number.isInteger(l.minutes) || l.minutes < 1 || l.minutes > 120) return `Leçon ${l.id} : durée entre 1 et 120 minutes.`;
        if (!Number.isInteger(l.ordre ?? 0) || typeof (l.actif ?? true) !== 'boolean') return `Leçon ${l.id} : ordre ou état invalide.`;
        if (!Array.isArray(l.blocks) || l.blocks.length > 40) return `Leçon ${l.id} : 40 blocs au plus.`;
        for (const b of l.blocks) {
          if (!TYPES_BLOCS.includes(b?.t)) return `Leçon ${l.id} : type de bloc inconnu.`;
          if (['p', 'tip', 'warn', 'loi'].includes(b.t) && !txt(b.text, 3000)) return `Leçon ${l.id} : un bloc de texte est vide ou trop long.`;
          if (b.t === 'list' && (!Array.isArray(b.items) || b.items.length === 0 || b.items.length > 30 || !b.items.every((x) => txt(x, 500)))) return `Leçon ${l.id} : une liste est vide ou trop longue.`;
          if (b.t === 'signs' && (!Array.isArray(b.ids) || b.ids.length === 0 || b.ids.length > 20 || !b.ids.every((x) => typeof x === 'string' && /^[a-z0-9-]{1,60}$/.test(x)))) return `Leçon ${l.id} : liste de panneaux invalide.`;
        }
      }
    }
    return null;
  };
  const nettoyerCours = (cours) => cours.map((c, i) => ({
    id: c.id, titre: c.titre.trim(), icon: c.icon, couleur: c.couleur || null, ordre: c.ordre ?? i + 1, actif: c.actif ?? true,
    lessons: c.lessons.map((l, j) => ({
      id: l.id, titre: l.titre.trim(), minutes: l.minutes, ordre: l.ordre ?? j + 1, actif: l.actif ?? true,
      blocks: l.blocks.map((b) => (b.t === 'list' ? { t: b.t, items: b.items.map((x) => x.trim()) } : b.t === 'signs' ? { t: b.t, ids: b.ids } : { t: b.t, text: b.text.trim() })),
    })),
  }));

  app.get('/api/cours', (_req, res) => res.json({ cours: coursPublics(), majLe: db().coursMajLe ?? null }));
  app.get('/api/gestion/cours', requireRole('admin', 'gestionnaire'), (_req, res) => {
    const img = listeImages();
    res.json({ icones: ICONES_COURS, personnalises: db().cours != null, cours: tousLesCours().map((c) => ({ ...c, image: img[`cours-${c.id}`] ?? null, lessons: c.lessons.map((l) => ({ ...l, image: img[`lecon-${l.id}`] ?? null })) })) });
  });
  app.put('/api/gestion/cours', requireRole('admin', 'gestionnaire'), async (req, res) => {
    const err = erreurCours(req.body?.cours);
    if (err) return res.status(400).json({ erreur: err });
    const cours = nettoyerCours(req.body.cours);
    await store.update((data) => { data.cours = cours; data.coursMajLe = now(); journal(data, req, 'cours modifiés', null); });
    res.json({ ok: true, majLe: db().coursMajLe });
  });

  // Images des rubriques : liste des adresses (relatives au serveur) et fichiers.
  const listeImages = () => Object.fromEntries(Object.entries(db().images ?? {}).map(([cle, i]) => [cle, `/api/images/${cle}?v=${i.v}`]));
  app.get('/api/images', (_req, res) => res.json(listeImages()));
  app.get('/api/images/:cle', async (req, res) => {
    const i = db().images?.[req.params.cle];
    if (!i || !cleImageOk(req.params.cle)) return res.status(404).json({ erreur: 'Image inconnue.' });
    try {
      const buf = await readFile(path.join(store.imagesDir, `${req.params.cle}.${TYPES_IMAGE[i.type]}`));
      res.set('Content-Type', i.type).set('Cross-Origin-Resource-Policy', 'cross-origin').set('Cache-Control', 'public, max-age=31536000, immutable').set('X-Content-Type-Options', 'nosniff').send(buf);
    } catch { res.status(404).json({ erreur: 'Image introuvable.' }); }
  });
  app.get('/api/auto-ecoles', (_req, res) => res.json(db().autoEcoles.filter((a) => a.actif !== false).map(publicEcole)));

  // ——— Comptes élèves ———
  app.post('/api/auth/inscription', limiteConnexion, async (req, res) => {
    const b = validate(req.body, { prenom: rules.text(60), nom: rules.text(60), telephone: rules.phoneCI(), motDePasse: mdp, categorie: rules.oneOf(['A', 'B', 'C'], { required: false }) });
    const telephone = tel(b.telephone);
    if (motDePasseFaible(b.motDePasse, telephone)) throw new ValidationError({ motDePasse: 'trop facile à deviner, choisissez-en un autre' });
    if (db().utilisateurs.some((u) => u.telephone === telephone)) return res.status(409).json({ erreur: 'Un compte existe déjà avec ce numéro. Connectez-vous.' });
    const user = await store.update((data) => {
      const u = { id: randomUUID(), role: 'eleve', prenom: b.prenom, nom: b.nom, telephone, categorie: b.categorie ?? 'B', motDePasse: hashPassword(b.motDePasse), actif: true, creeLe: now() };
      data.utilisateurs.push(u);
      notifierEleve(data, now, u.id, `Bienvenue sur Mondial Code, ${b.prenom} !`, "Ton compte est prêt. Après ta visite médicale, renseigne sa date dans « Mon calendrier » : nous calculons tes dates d'examen et t'envoyons chaque jour ton programme pour réussir le code puis la conduite.", 'bienvenue');
      return u;
    });
    res.status(201).json({ jeton: signToken(user, jwtSecret), utilisateur: publicUser(user) });
  });

  // Inscription à la promotion 35 000 F, sans compte : l'équipe rappelle la personne.
  const limitePromo = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { erreur: 'Trop d\'inscriptions depuis ce téléphone. Réessayez plus tard.' } });
  const STATUTS_PROMO = ['a_rappeler', 'rappele', 'inscrit', 'annule'];
  app.post('/api/promo/inscriptions', limitePromo, async (req, res) => {
    const b = validate(req.body, { prenom: rules.text(60), nom: rules.text(60), telephone: rules.phoneCI(), commune: rules.text(80), categorie: rules.oneOf(['A', 'B', 'C'], { required: false }), message: rules.text(500, { required: false }) });
    const telephone = tel(b.telephone);
    // Un élève connecté : l'inscription est liée à son compte Mondial Code.
    const eleve = req.user?.role === 'eleve' ? moi(req) : null;
    const deja = (db().inscriptionsPromo ?? []).find((i) => i.statut !== 'annule' && (i.telephone === telephone || (eleve && i.eleveId === eleve.id)));
    if (deja) return res.status(409).json({ erreur: deja.statut === 'inscrit' ? 'Vous êtes déjà inscrit à la promotion.' : 'Vous êtes déjà inscrit à la promotion. Nous allons vous rappeler.', statut: deja.statut });
    const ins = await store.update((data) => {
      const i = { id: randomUUID(), prenom: b.prenom, nom: b.nom, telephone, commune: b.commune, categorie: b.categorie ?? 'B', message: b.message ?? '', offre: 'Code + conduite', prix: data.config.prixFormule ?? 35000, statut: 'a_rappeler', creeLe: now(), ...(eleve ? { eleveId: eleve.id } : {}) };
      (data.inscriptionsPromo ??= []).push(i);
      return i;
    });
    res.status(201).json({ id: ins.id, statut: ins.statut, prix: ins.prix });
  });

  // L'élève connecté est-il déjà inscrit à la promotion (par son compte ou par son numéro) ?
  app.get('/api/moi/promo', requireRole('eleve'), (req, res) => {
    const u = moi(req);
    const i = (db().inscriptionsPromo ?? []).find((x) => x.statut !== 'annule' && (x.eleveId === u.id || x.telephone === u.telephone));
    res.json(i ? { inscrit: true, statut: i.statut, le: i.creeLe } : { inscrit: false });
  });

  // Blocage par compte : 5 mots de passe faux en 15 minutes bloquent ce numéro 15 minutes, d'où que viennent les essais.
  const echecs = new Map();
  const bloque = (t) => { const e = echecs.get(t); return e && e.n >= 5 && Date.now() - e.depuis < 15 * 60 * 1000; };
  const echec = (t) => { const e = echecs.get(t); if (!e || Date.now() - e.depuis > 15 * 60 * 1000) echecs.set(t, { n: 1, depuis: Date.now() }); else e.n += 1; if (echecs.size > 50000) echecs.clear(); };
  app.post('/api/auth/connexion', limiteConnexion, (req, res) => {
    const b = validate(req.body, { telephone: rules.text(30), motDePasse: rules.text(100) });
    const t = tel(b.telephone);
    if (bloque(t)) return res.status(429).json({ erreur: 'Trop d\'essais pour ce numéro. Réessayez dans 15 minutes.' });
    const u = db().utilisateurs.find((x) => x.telephone === t && x.actif !== false);
    const ok = verifyPassword(b.motDePasse, u?.motDePasse);
    if (!u || !ok) { echec(t); return res.status(401).json({ erreur: 'Numéro ou mot de passe incorrect.' }); }
    echecs.delete(t);
    store.update((data) => { const x = data.utilisateurs.find((y) => y.id === u.id); if (x) x.derniereConnexion = now(); if (u.role !== 'eleve') journal(data, { user: { id: u.id } }, 'connexion', u.id); }).catch(() => {});
    res.json({ jeton: signToken(u, jwtSecret), utilisateur: publicUser(u) });
  });

  app.get('/api/moi', requireRole(), (req, res) => res.json(publicUser(moi(req))));

  app.patch('/api/moi', requireRole(), async (req, res) => {
    const b = validate(req.body, {
      prenom: rules.text(60, { required: false }), nom: rules.text(60, { required: false }),
      categorie: rules.oneOf(['A', 'B', 'C'], { required: false }), dateExamen: (v) => (v === null ? null : rules.date({ required: false })(v)),
      autoEcoleId: (v) => (v === null || v === undefined || db().autoEcoles.some((a) => a.id === v) ? null : 'auto-école inconnue'),
    });
    const u = await store.update((data) => {
      const x = data.utilisateurs.find((y) => y.id === req.user.id);
      Object.assign(x, b);
      if (req.body.dateExamen === null) x.dateExamen = null;
      if (req.body.autoEcoleId === null) x.autoEcoleId = null;
      return x;
    });
    res.json(publicUser(u));
  });

  app.post('/api/moi/mot-de-passe', requireRole(), async (req, res) => {
    const b = validate(req.body, { actuel: rules.text(100), nouveau: mdp });
    if (!verifyPassword(b.actuel, moi(req).motDePasse)) return res.status(400).json({ erreur: 'Mot de passe actuel incorrect.' });
    if (b.nouveau === b.actuel) return res.status(400).json({ erreur: 'Choisissez un mot de passe différent de l\'actuel.' });
    if (motDePasseFaible(b.nouveau, moi(req).telephone)) throw new ValidationError({ nouveau: 'trop facile à deviner, choisissez-en un autre' });
    // Les autres sessions sont coupées ; celle-ci reçoit un nouveau jeton.
    const x = await store.update((data) => { const y = data.utilisateurs.find((z) => z.id === req.user.id); y.motDePasse = hashPassword(b.nouveau); y.aChanger = false; y.jv = (y.jv ?? 0) + 1; return y; });
    res.json({ ok: true, jeton: signToken(x, jwtSecret) });
  });

  /** Suppression du compte élève et de ses données (droit à l'effacement). */
  // ——— Formules et paiements (élève) ———
  app.post('/api/moi/commandes', requireRole('eleve'), async (req, res) => {
    const b = validate(req.body, { formuleId: rules.oneOf(FORMULES.map((f) => f.id)), mode: rules.oneOf(['1x', '3x']) });
    const f = formules().find((x) => x.id === b.formuleId);
    if (b.mode === '3x' && !f.versements) throw new ValidationError({ mode: 'paiement en 3 fois non proposé pour cette formule' });
    const u = moi(req);
    if (db().commandes.some((x) => x.eleveId === u.id && x.versements.length > 0 && commandeVue(x).reste > 0)) return res.status(409).json({ erreur: 'Vous avez déjà une formule en cours de paiement.' });
    const c = await store.update((data) => {
      // Une commande sans versement est remplacée par la nouvelle.
      data.commandes = data.commandes.filter((x) => !(x.eleveId === u.id && x.versements.length === 0));
      const n = { id: randomUUID(), eleveId: u.id, eleveNom: `${u.prenom} ${u.nom}`, eleveTelephone: u.telephone, formuleId: f.id, formule: f.nom, total: f.prix,
        mode: b.mode, echeancier: b.mode === '3x' ? f.versements : [f.prix], versements: [], creeLe: now() };
      data.commandes.push(n);
      return n;
    });
    res.status(201).json(commandeVue(c));
  });
  app.get('/api/moi/paiements', requireRole('eleve'), (req, res) => res.json({
    acces: !!moi(req)?.acces,
    commandes: db().commandes.filter((c) => c.eleveId === req.user.id).sort((a, b) => b.creeLe.localeCompare(a.creeLe)).map(commandeVue),
  }));

  app.delete('/api/moi', requireRole('eleve'), async (req, res) => {
    await store.update((data) => {
      data.utilisateurs = data.utilisateurs.filter((u) => u.id !== req.user.id);
      data.demandes = data.demandes.filter((d) => d.eleveId !== req.user.id);
      delete data.progressions[req.user.id];
      data.messages = (data.messages ?? []).filter((m) => m.eleveId !== req.user.id);
      data.attestations = (data.attestations ?? []).filter((x) => x.eleveId !== req.user.id);
      data.notifications = (data.notifications ?? []).filter((n) => n.eleveId !== req.user.id);
      data.notes = (data.notes ?? []).filter((n) => n.eleveId !== req.user.id);
      for (const n of data.notifications) if (n.lues) delete n.lues[req.user.id];
      // Les reçus déjà émis sont gardés (comptabilité), sans lien vers le compte supprimé.
      data.commandes = data.commandes.filter((c) => !(c.eleveId === req.user.id && c.versements.length === 0)).map((c) => (c.eleveId === req.user.id ? { ...c, eleveId: null } : c));
    });
    res.status(204).end();
  });

  // Progression : l'appli envoie son état complet et un résumé lisible par l'auto-école.
  app.get('/api/moi/progression', requireRole('eleve'), (req, res) => res.json(db().progressions[req.user.id] ?? null));
  app.put('/api/moi/progression', requireRole('eleve'), async (req, res) => {
    const { etat, resume } = req.body ?? {};
    if (!etat || typeof etat !== 'object' || Array.isArray(etat)) throw new ValidationError({ etat: 'objet attendu' });
    const r = validate(resume ?? {}, {
      preparation: rules.int(0, 100), vues: rules.int(0, 100000), reussies: rules.int(0, 100000), examens: rules.int(0, 100000),
      dernierExamen: rules.int(0, 100, { required: false }), lecons: rules.int(0, 1000), heuresConduite: (v) => (typeof v === 'number' && v >= 0 && v < 10000 ? null : 'nombre'),
      tempsMinutes: rules.int(0, 10_000_000, { required: false }),
      panneauxVus: listeCourte(300), leconsVues: listeCourte(300),
      examensListe: listeObjets(200), seriesListe: listeObjets(200), themes: listeObjets(60),
    });
    const p = await store.update((data) => (data.progressions[req.user.id] = { etat, resume: r, majLe: now() }));
    res.json({ majLe: p.majLe });
  });

  // Demandes d'inscription, de leçon ou de véhicule (voiture école avec moniteur).
  app.get('/api/moi/demandes', requireRole('eleve'), (req, res) => res.json(db().demandes.filter((d) => d.eleveId === req.user.id).sort((a, b) => b.creeLe.localeCompare(a.creeLe)).map(({ position, ...d }) => ({ ...d, ...extras.detailsPourEleve(d) }))));
  app.post('/api/moi/demandes', requireRole('eleve'), async (req, res) => {
    const b = validate(req.body, { type: rules.oneOf(['inscription', 'lecon', 'vehicule']), autoEcoleId: rules.text(60), offreId: rules.text(60, { required: false }), date: rules.date(), creneau: rules.time(), message: rules.text(500, { required: false }),
      boite: rules.oneOf(['manuelle', 'automatique'], { required: false }), duree: rules.int(1, 4, { required: false }), lieu: rules.text(200, { required: false }),
      depart: point({ required: false }), arrivee: point({ required: false }) });
    if (b.type === 'vehicule' && (!b.boite || !b.duree)) throw new ValidationError({ ...(b.boite ? {} : { boite: 'requis' }), ...(b.duree ? {} : { duree: 'requis' }) });
    if (b.type !== 'vehicule') { delete b.boite; delete b.duree; delete b.lieu; delete b.depart; delete b.arrivee; }
    if (b.depart) b.depart = { lat: b.depart.lat, lng: b.depart.lng };
    if (b.arrivee) b.arrivee = { lat: b.arrivee.lat, lng: b.arrivee.lng };
    // Le prix du trajet est toujours recalculé ici, à partir des points choisis.
    if (b.depart && b.arrivee) { b.distanceKm = distanceKm(b.depart, b.arrivee); b.prixTrajet = prixTrajet(b.distanceKm, db().config); }
    const a = db().autoEcoles.find((x) => x.id === b.autoEcoleId && x.actif !== false);
    if (!a) return res.status(404).json({ erreur: 'Auto-école introuvable.' });
    if (b.offreId && !(a.offres ?? []).some((o) => o.id === b.offreId)) return res.status(404).json({ erreur: 'Offre introuvable.' });
    if (b.date < now().slice(0, 10)) throw new ValidationError({ date: 'date passée' });
    const ouvertes = db().demandes.filter((d) => d.eleveId === req.user.id && d.statut === 'nouvelle').length;
    if (ouvertes >= 10) return res.status(429).json({ erreur: 'Vous avez déjà 10 demandes en attente.' });
    const d = await store.update((data) => {
      const x = { id: randomUUID(), eleveId: req.user.id, ...b, message: b.message ?? '', statut: 'nouvelle', reponse: '', creeLe: now(), majLe: now() };
      data.demandes.push(x);
      return x;
    });
    res.status(201).json(d);
  });
  // Suivi du véhicule en direct : position partagée par le moniteur depuis l'espace admin.
  app.get('/api/moi/demandes/:id/suivi', requireRole('eleve'), (req, res) => {
    const d = db().demandes.find((x) => x.id === req.params.id && x.eleveId === req.user.id && x.type === 'vehicule');
    if (!d) return res.status(404).json({ erreur: 'Commande introuvable.' });
    res.json({ statut: d.statut, depart: d.depart ?? null, arrivee: d.arrivee ?? null, position: d.position ?? null, reponse: d.reponse ?? '' });
  });
  app.post('/api/moi/demandes/:id/annuler', requireRole('eleve'), async (req, res) => {
    const d = db().demandes.find((x) => x.id === req.params.id && x.eleveId === req.user.id);
    if (!d) return res.status(404).json({ erreur: 'Demande introuvable.' });
    const r = await store.update((data) => { const x = data.demandes.find((y) => y.id === d.id); x.statut = 'annulee'; x.majLe = now(); return x; });
    res.json(r);
  });

  // ——— Gestion ———
  // Droits de l'équipe : admin (tout), gestionnaire (auto-écoles, offres, demandes, élèves),
  // support (demandes et élèves), ecole (ses demandes, ses élèves et sa fiche seulement).
  const gestion = requireRole('admin', 'gestionnaire', 'support', 'ecole');
  const catalogue = requireRole('admin', 'gestionnaire');
  const equipe = requireRole('admin', 'gestionnaire', 'support');

  app.get('/api/gestion/inscriptions-promo', equipe, (_req, res) => {
    res.json([...(db().inscriptionsPromo ?? [])].sort((a, b) => b.creeLe.localeCompare(a.creeLe)));
  });

  app.patch('/api/gestion/inscriptions-promo/:id', equipe, async (req, res) => {
    const b = validate(req.body, { statut: rules.oneOf(STATUTS_PROMO), note: rules.text(500, { required: false }) });
    const r = await store.update((data) => {
      const i = (data.inscriptionsPromo ?? []).find((x) => x.id === req.params.id);
      if (!i) return null;
      i.statut = b.statut; if (b.note !== undefined) i.note = b.note; i.majLe = now();
      journal(data, req, `inscription promo : ${b.statut}`, i.id);
      return i;
    });
    if (!r) return res.status(404).json({ erreur: 'Inscription introuvable.' });
    res.json(r);
  });
  const admin = requireRole('admin');
  // Tant que le mot de passe provisoire n'est pas changé, l'équipe n'accède qu'à son compte.
  app.use('/api/gestion', (req, res, next) => (moi(req)?.aChanger ? res.status(403).json({ erreur: 'Changez d\'abord votre mot de passe provisoire.', code: 'MOT_DE_PASSE_A_CHANGER' }) : next()));
  const monEcole = (req) => (req.user.role === 'ecole' ? moi(req).autoEcoleId : null);
  extras = installerExtras(app, { store, db, now, journal, moi, monEcole, listeImages: () => listeImages() });
  affiches = installerAffiches(app, { store, db, now, journal, listeImages: () => listeImages() });
  espaceMoniteur = installerEspaceMoniteur(app, { store, db, now, journal, tel, provisoire, publicUser, monEcole });
  installerSuivi(app, { store, db, now, journal, moi, monEcole, commandeVue, enregistrerVersement: (...a) => enregistrerVersement(...a) });
  installerCalendrier(app, { store, db, now, journal, monEcole });
  auto = installerPaiementAuto(app, { store, db, now, journal, commandeVue, enregistrerVersement: (...a) => enregistrerVersement(...a), reglages: paiement, fetchImpl });
  installerAchatsStores(app, { store, db, now, journal, reglages: achats, fetchImpl, urls: achatsUrls });
  app.locals.push = installerPush(app, { store, db, now, reglages: push, fetchImpl, ...pushOptions });

  /** Courbes du tableau de bord : 14 derniers jours et répartition de la préparation. */
  function series(eleves, commandes, resumes) {
    const jours = Array.from({ length: 14 }, (_, i) => new Date(Date.now() - (13 - i) * 86400000).toISOString().slice(0, 10));
    const inscriptions = jours.map((j) => ({ jour: j, n: eleves.filter((u) => (u.creeLe ?? '').slice(0, 10) === j).length }));
    const versements = commandes ? commandes.flatMap((c) => c.versements ?? []) : null;
    const encaissements = versements ? jours.map((j) => ({ jour: j, n: versements.filter((v) => (v.le ?? '').slice(0, 10) === j).reduce((s, v) => s + v.montant, 0) })) : null;
    const tranches = [[0, 25, 'Moins de 25'], [25, 50, '25 à 49'], [50, 85, '50 à 84'], [85, 101, '85 et plus']];
    const preparation = tranches.map(([a, b, l]) => ({ tranche: l, n: resumes.filter((r) => r.preparation >= a && r.preparation < b).length }));
    return { inscriptionsParJour: inscriptions, encaissementsParJour: encaissements, repartitionPreparation: preparation };
  }

  app.get('/api/gestion/resume', gestion, (req, res) => {
    const e = monEcole(req);
    const dem = db().demandes.filter((d) => !e || d.autoEcoleId === e);
    const eleves = db().utilisateurs.filter((u) => u.role === 'eleve' && (!e || u.autoEcoleId === e));
    const semaine = new Date(Date.now() - 7 * 86400000).toISOString();
    const resumes = eleves.map((u) => db().progressions[u.id]?.resume).filter(Boolean);
    const parStatut = Object.fromEntries(STATUTS.map((s) => [s, dem.filter((d) => d.statut === s).length]));
    res.json({
      demandesNouvelles: parStatut.nouvelle, demandes: dem.length, parStatut, eleves: eleves.length,
      inscritsSemaine: eleves.filter((u) => u.creeLe >= semaine).length,
      preparationMoyenne: resumes.length ? Math.round(resumes.reduce((s, r) => s + r.preparation, 0) / resumes.length) : null,
      prets: resumes.filter((r) => r.preparation >= 85).length,
      tempsMoyenMinutes: resumes.length ? Math.round(resumes.reduce((s, r) => s + (r.tempsMinutes ?? 0), 0) / resumes.length) : null,
      examensPasses: resumes.reduce((s, r) => s + (r.examens ?? 0), 0),
      paiementsEnAttente: e ? null : db().commandes.filter((c) => commandeVue(c).statut === 'en_attente').length,
      encaisse: e ? null : db().commandes.reduce((s, c) => s + commandeVue(c).paye, 0),
      autoEcoles: e ? 1 : db().autoEcoles.filter((a) => a.actif !== false).length,
      equipe: e ? null : db().utilisateurs.filter((u) => u.role !== 'eleve' && u.actif !== false).length,
      promoARappeler: e ? null : (db().inscriptionsPromo ?? []).filter((i) => i.statut === 'a_rappeler').length,
      messagesNonLus: (() => { const ids = new Set(eleves.map((u) => u.id)); return (db().messages ?? []).filter((m) => m.de === 'eleve' && !m.lu && ids.has(m.eleveId)).length; })(),
      attestations: (db().attestations ?? []).filter((x) => eleves.some((u) => u.id === x.eleveId)).length,
      paiementsDeclares: e ? null : db().commandes.reduce((s, c) => s + (c.declarations ?? []).filter((d) => d.statut === 'a_verifier').length, 0),
      examens7Jours: (() => { const a = now().slice(0, 10); return eleves.reduce((s, u) => { const c = etatCalendrier(u.calendrier, a); return s + [c.joursAvantCode, c.joursAvantConduite].filter((j) => j !== null && j >= 0 && j <= 7).length; }, 0); })(),
      alertesNonLues: (db().alertes ?? []).filter((x) => !x.lue && (!e || x.autoEcoleId === e)).length,
      leconsAValider: (db().lecons ?? []).filter((l) => l.statut === 'a_valider' && (!e || l.autoEcoleId === e)).length,
      noteMoyenne: (() => { const ids = new Set(eleves.map((u) => u.id)); const l = (db().notes ?? []).filter((n) => ids.has(n.eleveId) && typeof n.note === 'number'); return l.length ? Math.round((l.reduce((a, n) => a + n.note, 0) / l.length) * 10) / 10 : null; })(),
      ...series(eleves, e ? null : db().commandes, resumes),
      dernieresDemandes: dem.sort((a, b) => b.creeLe.localeCompare(a.creeLe)).slice(0, 5).map((d) => ({ id: d.id, type: d.type, statut: d.statut, date: d.date, creneau: d.creneau, autoEcole: db().autoEcoles.find((a) => a.id === d.autoEcoleId)?.nom ?? '', eleve: (() => { const u = db().utilisateurs.find((x) => x.id === d.eleveId); return u ? `${u.prenom} ${u.nom}` : ''; })() })),
    });
  });

  app.get('/api/gestion/demandes', gestion, (req, res) => {
    const e = monEcole(req);
    const users = new Map(db().utilisateurs.map((u) => [u.id, u]));
    res.json(db().demandes.filter((d) => !e || d.autoEcoleId === e).sort((a, b) => b.creeLe.localeCompare(a.creeLe)).map((d) => {
      const u = users.get(d.eleveId);
      const a = db().autoEcoles.find((x) => x.id === d.autoEcoleId);
      return { ...d, eleve: u ? { prenom: u.prenom, nom: u.nom, telephone: u.telephone } : null, autoEcole: a?.nom ?? '', offre: a?.offres?.find((o) => o.id === d.offreId)?.titre ?? '', ...extras.detailsPourEleve(d) };
    }));
  });

  app.patch('/api/gestion/demandes/:id', gestion, async (req, res) => {
    const b = validate(req.body, { statut: rules.oneOf(['confirmee', 'refusee', 'nouvelle']), reponse: rules.text(300, { required: false }), moniteurId: rules.text(60, { required: false }), vehiculeId: rules.text(60, { required: false }) });
    const e = monEcole(req);
    const d = db().demandes.find((x) => x.id === req.params.id && (!e || x.autoEcoleId === e));
    if (!d) return res.status(404).json({ erreur: 'Demande introuvable.' });
    if (d.statut === 'annulee') return res.status(409).json({ erreur: 'L\'élève a annulé cette demande.' });
    const aff = extras.affectation(d, { moniteurId: 'moniteurId' in req.body ? req.body.moniteurId : undefined, vehiculeId: 'vehiculeId' in req.body ? req.body.vehiculeId : undefined });
    const r = await store.update((data) => {
      const x = data.demandes.find((y) => y.id === d.id);
      x.statut = b.statut; x.reponse = b.reponse ?? ''; x.majLe = now();
      Object.assign(x, aff);
      journal(data, req, `demande ${b.statut}`, d.id);
      return x;
    });
    res.json(r);
  });

  app.put('/api/gestion/demandes/:id/position', gestion, async (req, res) => {
    const b = validate(req.body, { lat: (v) => (typeof v === 'number' && Math.abs(v) <= 90 ? null : 'latitude'), lng: (v) => (typeof v === 'number' && Math.abs(v) <= 180 ? null : 'longitude') });
    const e = monEcole(req);
    const d = db().demandes.find((x) => x.id === req.params.id && x.type === 'vehicule' && (!e || x.autoEcoleId === e));
    if (!d) return res.status(404).json({ erreur: 'Commande de véhicule introuvable.' });
    if (d.statut !== 'confirmee') return res.status(409).json({ erreur: 'Confirmez d\'abord la commande.' });
    // Mise à jour en mémoire, enregistrée sur le disque au plus toutes les 30 secondes (le moniteur envoie sa position souvent).
    d.position = { lat: b.lat, lng: b.lng, le: now(), par: req.user.id };
    if (!d.positionSauvee || Date.now() - d.positionSauvee > 30000) { d.positionSauvee = Date.now(); await store.update(() => {}); }
    res.json({ ok: true });
  });

  app.get('/api/gestion/eleves', gestion, (req, res) => {
    const e = monEcole(req);
    res.json(db().utilisateurs.filter((u) => u.role === 'eleve' && (!e || u.autoEcoleId === e)).map((u) => ({ ...publicUser(u), resume: db().progressions[u.id]?.resume ?? null, majLe: db().progressions[u.id]?.majLe ?? null })));
  });

  app.get('/api/gestion/eleves/:id', gestion, (req, res) => {
    const e = monEcole(req);
    const u = db().utilisateurs.find((x) => x.id === req.params.id && x.role === 'eleve' && (!e || x.autoEcoleId === e));
    if (!u) return res.status(404).json({ erreur: 'Élève introuvable.' });
    const p = db().progressions[u.id];
    res.json({
      ...publicUser(u), autoEcole: db().autoEcoles.find((a) => a.id === u.autoEcoleId)?.nom ?? null,
      resume: p?.resume ?? null, majLe: p?.majLe ?? null,
      demandes: db().demandes.filter((d) => d.eleveId === u.id).length,
      commandes: e ? [] : db().commandes.filter((c) => c.eleveId === u.id).map(commandeVue),
    });
  });

  // ——— Paiements (administrateur et gestionnaire) ———
  /** Enregistre un versement : reçu numéroté, formule active dès le premier, notification « Paiement reçu » à l'élève. */
  const enregistrerVersement = (data, req, c, { montant, moyen, reference }) => {
    data.compteurRecus = (data.compteurRecus ?? 0) + 1;
    const v = { recu: `MC-${new Date().getFullYear()}-${String(data.compteurRecus).padStart(5, '0')}`, montant, moyen, reference: reference ?? '', le: now(), par: req.user.id };
    c.versements.push(v);
    const u = data.utilisateurs.find((x) => x.id === c.eleveId);
    if (u) u.acces = true;
    const reste = commandeVue(c).reste;
    const f = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} F`;
    if (c.eleveId) notifierEleve(data, now, c.eleveId, 'Paiement reçu', `Nous avons bien reçu ${f(montant)} (${moyen}). Reçu ${v.recu}. ${reste > 0 ? `Reste à payer : ${f(reste)}.` : 'Votre formule est entièrement payée.'}`, 'paiement');
    journal(data, req, `versement ${v.recu} (${montant} FCFA)`, c.eleveId);
    return v;
  };
  const caisse = requireRole('admin', 'gestionnaire');
  app.get('/api/gestion/paiements', caisse, (_req, res) => res.json(db().commandes.slice().sort((a, b) => b.creeLe.localeCompare(a.creeLe)).map(commandeVue)));
  app.post('/api/gestion/paiements/:id/versements', caisse, async (req, res) => {
    const b = validate(req.body, { montant: rules.int(1, 5_000_000), moyen: rules.oneOf(MOYENS), reference: rules.text(80, { required: false }) });
    const c0 = db().commandes.find((c) => c.id === req.params.id);
    if (!c0) return res.status(404).json({ erreur: 'Commande introuvable.' });
    if (b.montant > commandeVue(c0).reste) throw new ValidationError({ montant: `${commandeVue(c0).reste} FCFA au plus (reste à payer)` });
    const r = await store.update((data) => {
      const c = data.commandes.find((x) => x.id === req.params.id);
      const v = enregistrerVersement(data, req, c, b);
      return { commande: commandeVue(c), versement: v };
    });
    res.status(201).json(r);
  });

  app.get('/api/gestion/auto-ecoles', gestion, (req, res) => { const e = monEcole(req); res.json(db().autoEcoles.filter((a) => !e || a.id === e)); });
  app.post('/api/gestion/auto-ecoles', catalogue, async (req, res) => {
    const b = validate(req.body, ecoleSchema);
    const a = await store.update((data) => {
      const x = { id: randomUUID().slice(0, 8), adresse: '', telephone: '', note: 0, avis: 0, categories: ['B'], creneaux: ['08:00', '10:00', '15:00'], actif: true, ...b, telephone: b.telephone ? tel(b.telephone) : '', offres: (b.offres ?? []).map((o) => ({ ...o, id: o.id || randomUUID().slice(0, 8) })) };
      data.autoEcoles.push(x);
      journal(data, req, 'auto-école créée', x.id);
      return x;
    });
    res.status(201).json(a);
  });
  app.put('/api/gestion/auto-ecoles/:id', requireRole('admin', 'gestionnaire', 'ecole'), async (req, res) => {
    const e = monEcole(req);
    if (!db().autoEcoles.some((x) => x.id === req.params.id) || (e && e !== req.params.id)) return res.status(404).json({ erreur: 'Auto-école introuvable.' });
    const b = validate(req.body, ecoleSchema);
    if (e) delete b.actif; // une auto-école ne se masque pas elle-même
    const a = await store.update((data) => {
      const x = data.autoEcoles.find((y) => y.id === req.params.id);
      Object.assign(x, b, { telephone: b.telephone ? tel(b.telephone) : '' });
      if (b.offres) x.offres = b.offres.map((o) => ({ ...o, id: o.id || randomUUID().slice(0, 8) }));
      journal(data, req, 'auto-école modifiée', x.id);
      return x;
    });
    res.json(a);
  });

  app.put('/api/gestion/config', admin, async (req, res) => {
    const b = validate(req.body, {
      telephoneAide: (v) => (v === '' ? null : rules.phoneCI()(v)),
      emailAide: rules.text(120, { required: false }),
      lienPaiement: lienOk,
      prixFormule: rules.int(0, 5_000_000, { required: false }),
      prixPriseEnCharge: rules.int(0, 1_000_000, { required: false }),
      prixKm: rules.int(0, 100_000, { required: false }),
      prixLecon: rules.int(0, 200_000, { required: false }),
      fraisVisite: rules.int(0, 1_000_000, { required: false }),
      fraisPermis: rules.int(0, 1_000_000, { required: false }),
      waveNumero: (v) => (v === '' || v === undefined ? v : rules.phoneCI()(v)),
      waveLien: lienOk,
      orangeNumero: (v) => (v === '' || v === undefined ? v : rules.phoneCI()(v)),
      banniereActive: rules.bool({ required: false }),
      banniereTexte: rules.text(240, { required: false }),
      banniereLien: lienOk,
    });
    const c = await store.update((data) => {
      data.config.telephoneAide = b.telephoneAide ? `225${tel(b.telephoneAide)}` : '';
      data.config.emailAide = b.emailAide ?? '';
      if (b.lienPaiement !== undefined) data.config.lienPaiement = b.lienPaiement;
      if (b.prixFormule !== undefined) data.config.prixFormule = b.prixFormule;
      if (b.prixPriseEnCharge !== undefined) data.config.prixPriseEnCharge = b.prixPriseEnCharge;
      if (b.prixKm !== undefined) data.config.prixKm = b.prixKm;
      if (b.prixLecon !== undefined) data.config.prixLecon = b.prixLecon;
      if (b.fraisVisite !== undefined) data.config.fraisVisite = b.fraisVisite;
      if (b.fraisPermis !== undefined) data.config.fraisPermis = b.fraisPermis;
      if (b.waveNumero !== undefined) data.config.waveNumero = b.waveNumero ? tel(b.waveNumero) : '';
      if (b.waveLien !== undefined) data.config.waveLien = b.waveLien;
      if (b.orangeNumero !== undefined) data.config.orangeNumero = b.orangeNumero ? tel(b.orangeNumero) : '';
      if (b.banniereActive !== undefined) data.config.banniereActive = b.banniereActive;
      if (b.banniereTexte !== undefined) data.config.banniereTexte = b.banniereTexte;
      if (b.banniereLien !== undefined) data.config.banniereLien = b.banniereLien;
      journal(data, req, 'réglages modifiés', null);
      return data.config;
    });
    res.json(c);
  });

  // ——— Images des rubriques (administrateur et gestionnaire) ———
  app.get('/api/gestion/images', catalogue, (_req, res) => {
    const l = listeImages();
    res.json(RUBRIQUES.map((r) => ({ ...r, image: l[r.cle] ?? null, majLe: db().images?.[r.cle]?.majLe ?? null })));
  });
  app.put('/api/gestion/images/:cle', catalogue, express.raw({ type: Object.keys(TYPES_IMAGE), limit: '2mb' }), async (req, res) => {
    const cle = req.params.cle;
    if (!cleImageOk(cle)) return res.status(404).json({ erreur: 'Rubrique inconnue.' });
    const type = req.get('Content-Type')?.split(';')[0];
    if (!TYPES_IMAGE[type] || !Buffer.isBuffer(req.body) || req.body.length === 0) return res.status(400).json({ erreur: 'Envoyez une image JPEG, PNG ou WebP.' });
    if (!signatureOk(req.body, type)) return res.status(400).json({ erreur: 'Ce fichier n\'est pas une image valide.' });
    await mkdir(store.imagesDir, { recursive: true });
    for (const ext of Object.values(TYPES_IMAGE)) await unlink(path.join(store.imagesDir, `${cle}.${ext}`)).catch(() => {});
    await writeFile(path.join(store.imagesDir, `${cle}.${TYPES_IMAGE[type]}`), req.body);
    await store.update((data) => {
      data.images ??= {};
      data.images[cle] = { type, v: Date.now().toString(36), majLe: now() };
      journal(data, req, `image changée : ${cle}`, null);
    });
    res.json({ cle, image: listeImages()[cle] });
  });
  app.delete('/api/gestion/images/:cle', catalogue, async (req, res) => {
    const cle = req.params.cle;
    if (!cleImageOk(cle)) return res.status(404).json({ erreur: 'Rubrique inconnue.' });
    for (const ext of Object.values(TYPES_IMAGE)) await unlink(path.join(store.imagesDir, `${cle}.${ext}`)).catch(() => {});
    await store.update((data) => { if (data.images) delete data.images[cle]; journal(data, req, `image d'origine remise : ${cle}`, null); });
    res.json({ cle, image: null });
  });

  // ——— Équipe (administrateur) ———
  const membre = (u) => ({ ...publicUser(u), actif: u.actif !== false, derniereConnexion: u.derniereConnexion ?? null, autoEcole: db().autoEcoles.find((a) => a.id === u.autoEcoleId)?.nom ?? null });
  const adminsActifs = () => db().utilisateurs.filter((u) => u.role === 'admin' && u.actif !== false).length;

  app.get('/api/gestion/equipe', admin, (_req, res) => res.json(db().utilisateurs.filter((u) => u.role !== 'eleve' && u.role !== 'moniteur').map(membre)));

  app.post('/api/gestion/equipe', admin, async (req, res) => {
    const b = validate(req.body, { prenom: rules.text(60), nom: rules.text(60), telephone: rules.phoneCI(), role: rules.oneOf(ROLES_EQUIPE), autoEcoleId: rules.text(60, { required: false }) });
    if (b.role === 'ecole' && !db().autoEcoles.some((a) => a.id === b.autoEcoleId)) throw new ValidationError({ autoEcoleId: 'auto-école requise pour ce rôle' });
    if (db().utilisateurs.some((u) => u.telephone === tel(b.telephone))) return res.status(409).json({ erreur: 'Ce numéro a déjà un compte.' });
    const mdp = provisoire();
    const u = await store.update((data) => {
      const x = { id: randomUUID(), ...b, telephone: tel(b.telephone), autoEcoleId: b.role === 'ecole' ? b.autoEcoleId : null, motDePasse: hashPassword(mdp), aChanger: true, actif: true, creeLe: now() };
      data.utilisateurs.push(x);
      journal(data, req, `membre ajouté (${b.role})`, x.id);
      return x;
    });
    res.status(201).json({ membre: membre(u), motDePasseProvisoire: mdp });
  });

  app.patch('/api/gestion/equipe/:id', admin, async (req, res) => {
    const b = validate(req.body, { role: rules.oneOf(ROLES_EQUIPE, { required: false }), autoEcoleId: rules.text(60, { required: false }), actif: rules.bool({ required: false }) });
    const u = db().utilisateurs.find((x) => x.id === req.params.id && x.role !== 'eleve');
    if (!u) return res.status(404).json({ erreur: 'Membre introuvable.' });
    if (u.id === req.user.id && (b.actif === false || (b.role && b.role !== 'admin'))) return res.status(400).json({ erreur: 'Vous ne pouvez pas retirer vos propres droits d\'administrateur.' });
    const perdAdmin = u.role === 'admin' && u.actif !== false && ((b.role && b.role !== 'admin') || b.actif === false);
    if (perdAdmin && adminsActifs() <= 1) return res.status(400).json({ erreur: 'Il faut garder au moins un administrateur actif.' });
    const role = b.role ?? u.role;
    const ecole = role === 'ecole' ? (b.autoEcoleId ?? u.autoEcoleId) : null;
    if (role === 'ecole' && !db().autoEcoles.some((a) => a.id === ecole)) throw new ValidationError({ autoEcoleId: 'auto-école requise pour ce rôle' });
    const r = await store.update((data) => {
      const x = data.utilisateurs.find((y) => y.id === u.id);
      if (b.role) x.role = b.role;
      x.autoEcoleId = ecole;
      if (b.actif !== undefined) x.actif = b.actif;
      if ((b.role && b.role !== u.role) || b.actif === false) x.jv = (x.jv ?? 0) + 1;
      const quoi = [b.role && b.role !== u.role ? `rôle ${u.role} → ${b.role}` : '', b.actif === false ? 'désactivé' : '', b.actif === true && u.actif === false ? 'réactivé' : ''].filter(Boolean).join(', ') || 'modifié';
      journal(data, req, `membre ${quoi}`, x.id);
      return x;
    });
    res.json(membre(r));
  });

  app.post('/api/gestion/equipe/:id/reinitialiser', admin, async (req, res) => {
    const u = db().utilisateurs.find((x) => x.id === req.params.id && x.role !== 'eleve');
    if (!u) return res.status(404).json({ erreur: 'Membre introuvable.' });
    const mdp = provisoire();
    await store.update((data) => { const x = data.utilisateurs.find((y) => y.id === u.id); x.motDePasse = hashPassword(mdp); x.aChanger = true; x.jv = (x.jv ?? 0) + 1; journal(data, req, 'mot de passe réinitialisé', u.id); });
    res.json({ motDePasseProvisoire: mdp });
  });

  app.get('/api/gestion/journal', admin, (_req, res) => {
    const noms = new Map(db().utilisateurs.map((u) => [u.id, `${u.prenom} ${u.nom}`]));
    res.json(db().journal.slice(-300).reverse().map((j) => ({ ...j, parNom: noms.get(j.par) ?? (j.par === 'paiement-automatique' ? 'Paiement automatique' : 'Compte supprimé'), cibleNom: noms.get(j.cible) ?? db().autoEcoles.find((a) => a.id === j.cible)?.nom ?? null })));
  });

  // Espace admin (build de admin/, servi à /admin/ si ADMIN_DIR est fourni) et version web de l'appli.
  if (adminDir) app.use('/admin', express.static(adminDir));
  if (staticDir) app.use(express.static(staticDir));

  app.use('/api', (_req, res) => res.status(404).json({ erreur: 'Adresse inconnue.' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof ValidationError) return res.status(400).json({ erreur: 'Données invalides.', details: err.details });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ erreur: 'JSON invalide.' });
    if (err.type === 'entity.too.large') return res.status(413).json({ erreur: 'Données trop volumineuses.' });
    console.error(err);
    res.status(500).json({ erreur: 'Erreur du serveur.' });
  });
  return app;
}

export { STATUTS };
