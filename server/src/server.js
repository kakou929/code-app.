import { createApp } from './app.js';
import { reglagesPaiement } from './paiement-auto.js';
import { reglagesAchats } from './achats-stores.js';
import { reglagesPush } from './push.js';
import { tickCalendrier } from './calendrier.js';
import { createStore } from './store.js';
import { assurerAdmin } from './admin-initial.js';

const port = Number(process.env.PORT ?? 4000);
const jwtSecret = process.env.JWT_SECRET;
const prod = process.env.NODE_ENV === 'production';
if (!jwtSecret || jwtSecret.length < 32) {
  console.error('JWT_SECRET manquant ou trop court (32 caractères au moins). Exemple : JWT_SECRET=$(openssl rand -hex 32) npm start');
  process.exit(1);
}
if (prod && process.env.DEMO === '1') {
  console.error('DEMO=1 est interdit en production : il chargerait des auto-écoles d\'exemple.');
  process.exit(1);
}
const store = await createStore({ demo: process.env.DEMO === '1' });

// Compte administrateur réglé sur l'hébergeur : créé s'il n'existe pas, et son mot de passe est repris
// des réglages quand il y a changé (c'est ainsi qu'on retrouve l'accès après un oubli).
const adminTel = (process.env.ADMIN_TELEPHONE ?? '').replace(/\D/g, '');
const adminMdp = process.env.ADMIN_MOT_DE_PASSE;
if (adminTel && adminMdp) {
  if (adminMdp.length < 10) { console.error('ADMIN_MOT_DE_PASSE : 10 caractères au moins.'); process.exit(1); }
  const r = await assurerAdmin(store, adminTel, adminMdp);
  if (r === 'cree') console.log('Compte administrateur créé.');
  if (r === 'mot de passe repris') console.log('Mot de passe administrateur repris des réglages ; les anciennes connexions de ce compte sont coupées.');
}

const corsOrigins = (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const app = createApp({ store, jwtSecret, corsOrigins, trustProxy: Number(process.env.TRUST_PROXY ?? 0), forceHttps: process.env.FORCE_HTTPS === '1', paiement: reglagesPaiement(), achats: reglagesAchats(), push: reglagesPush(), staticDir: process.env.STATIC_DIR || null, adminDir: process.env.ADMIN_DIR || null });
const server = app.listen(port, () => console.log(`API Code sur le port ${port} (données : ${store.file})`));

const sauvegarde = () => store.sauvegarder().then((n) => console.log(`Sauvegarde ${n}`)).catch((e) => console.error('Sauvegarde impossible', e));
sauvegarde();
const timer = setInterval(sauvegarde, 24 * 60 * 60 * 1000);
// Programme du jour et jour des examens : vérifié tous les quarts d'heure, envoyé une fois par jour et par élève.
const calendrier = () => tickCalendrier(store).catch((e) => console.error('Calendrier', e));
calendrier();
const timerCal = setInterval(calendrier, 15 * 60 * 1000);
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => { clearInterval(timer); clearInterval(timerCal); server.close(async () => { await store.flush(); process.exit(0); }); });
}
