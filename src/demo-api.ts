// Serveur simulé pour l'aperçu web (EXPO_PUBLIC_DEMO=1). Il reprend les adresses et les règles du vrai serveur
// (server/src/app.js), mais garde tout dans le navigateur. Jamais utilisé dans l'appli publiée.
import { AUTO_ECOLES } from './data/partners';

type U = { id: string; role: 'eleve'; prenom: string; nom: string; telephone: string; categorie: 'A' | 'B' | 'C'; autoEcoleId: string | null; dateExamen: string | null; creeLe: string; mdp: string };
type D = { id: string; eleveId: string; type: string; autoEcoleId: string; offreId?: string; date: string; creneau: string; message: string; statut: string; reponse: string; creeLe: string; majLe: string };

const db = { users: [] as U[], demandes: [] as D[], progressions: {} as Record<string, unknown>, jetons: {} as Record<string, string> };
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const now = () => new Date().toISOString();
const tel = (v: unknown) => { const d = String(v ?? '').replace(/\D/g, ''); return d.length === 13 && d.startsWith('225') ? d.slice(3) : d; };
const pub = ({ mdp: _m, ...u }: U) => u;

class E extends Error { constructor(m: string, public status: number) { super(m); } }

export async function demoApi(method: string, path: string, body: unknown, jeton?: string | null): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 250));
  const b = (body ?? {}) as Record<string, any>;
  const me = jeton ? db.users.find((u) => u.id === db.jetons[jeton]) : undefined;
  const need = () => { if (!me) throw new E('Connexion requise.', 401); return me; };
  const key = `${method} ${path.replace(/\/[0-9a-z]{12,}(?=\/|$)/, '/:id')}`;
  switch (key) {
    case 'GET /config': return { telephoneAide: '', emailAide: '' };
    case 'GET /auto-ecoles': return AUTO_ECOLES;
    case 'POST /auth/inscription': {
      const t = tel(b.telephone);
      if (!b.prenom?.trim() || !b.nom?.trim()) throw new E('Prénom et nom requis.', 400);
      if (t.length !== 10) throw new E('Téléphone : numéro ivoirien à 10 chiffres attendu', 400);
      if ((b.motDePasse ?? '').length < 8) throw new E('Mot de passe : 8 caractères au moins', 400);
      if (db.users.some((u) => u.telephone === t)) throw new E('Un compte existe déjà avec ce numéro. Connectez-vous.', 409);
      const u: U = { id: uid(), role: 'eleve', prenom: b.prenom.trim(), nom: b.nom.trim(), telephone: t, categorie: b.categorie ?? 'B', autoEcoleId: null, dateExamen: null, creeLe: now(), mdp: b.motDePasse };
      db.users.push(u);
      const j = uid() + uid(); db.jetons[j] = u.id;
      return { jeton: j, utilisateur: pub(u) };
    }
    case 'POST /auth/connexion': {
      const u = db.users.find((x) => x.telephone === tel(b.telephone) && x.mdp === b.motDePasse);
      if (!u) throw new E('Numéro ou mot de passe incorrect. (Dans l\'aperçu, les comptes sont effacés quand on ferme la page.)', 401);
      const j = uid() + uid(); db.jetons[j] = u.id;
      return { jeton: j, utilisateur: pub(u) };
    }
    case 'GET /moi': return pub(need());
    case 'PATCH /moi': {
      const u = need();
      for (const k of ['prenom', 'nom', 'categorie', 'autoEcoleId', 'dateExamen'] as const) if (k in b) (u as any)[k] = b[k];
      return pub(u);
    }
    case 'DELETE /moi': {
      const u = need();
      db.users = db.users.filter((x) => x.id !== u.id);
      db.demandes = db.demandes.filter((d) => d.eleveId !== u.id);
      delete db.progressions[u.id];
      return null;
    }
    case 'GET /moi/progression': return db.progressions[need().id] ?? null;
    case 'PUT /moi/progression': { const u = need(); const p = { ...b, majLe: now() }; db.progressions[u.id] = p; return { majLe: p.majLe }; }
    case 'GET /moi/demandes': { const u = need(); return db.demandes.filter((d) => d.eleveId === u.id).sort((x, y) => y.creeLe.localeCompare(x.creeLe)); }
    case 'POST /moi/demandes': {
      const u = need();
      const d: D = { id: uid() + uid(), eleveId: u.id, type: b.type, autoEcoleId: b.autoEcoleId, offreId: b.offreId, date: b.date, creneau: b.creneau, message: b.message ?? '', ...(b.type === 'vehicule' ? { boite: b.boite, duree: b.duree, lieu: b.lieu ?? '' } : {}), statut: 'nouvelle', reponse: '', creeLe: now(), majLe: now() };
      db.demandes.push(d);
      // Aperçu seulement : l'auto-école d'exemple « répond » au bout de 20 secondes, pour montrer le suivi.
      setTimeout(() => { if (d.statut === 'nouvelle') { d.statut = 'confirmee'; d.reponse = 'Rendez-vous confirmé (réponse de démonstration).'; d.majLe = now(); } }, 20000);
      return d;
    }
    case 'POST /moi/demandes/:id/annuler': {
      const u = need();
      const id = path.split('/')[3];
      const d = db.demandes.find((x) => x.id === id && x.eleveId === u.id);
      if (!d) throw new E('Demande introuvable.', 404);
      d.statut = 'annulee'; d.majLe = now();
      return d;
    }
  }
  throw new E('Adresse inconnue.', 404);
}
