// Compte administrateur réglé sur l'hébergeur (ADMIN_TELEPHONE et ADMIN_MOT_DE_PASSE).
// Au démarrage : il est créé s'il n'existe pas ; s'il existe, il reprend le mot de passe réglé sur l'hébergeur
// quand celui-ci a changé. C'est la façon de retrouver l'accès si le mot de passe est oublié :
// on tape un nouveau mot de passe sur l'hébergeur, le serveur redémarre, les anciennes connexions sont coupées.
import { randomUUID } from 'node:crypto';
import { hashPassword, verifyPassword } from './auth.js';

/** @returns {Promise<'cree' | 'mot de passe repris' | 'inchange'>} */
export async function assurerAdmin(store, telephone, motDePasse, now = () => new Date().toISOString()) {
  return store.update((d) => {
    const u = d.utilisateurs.find((x) => x.telephone === telephone);
    if (!u) {
      d.utilisateurs.push({ id: randomUUID(), role: 'admin', prenom: 'Admin', nom: 'Mondial Code', telephone, motDePasse: hashPassword(motDePasse), actif: true, creeLe: now() });
      return 'cree';
    }
    if (verifyPassword(motDePasse, u.motDePasse) && u.role === 'admin' && u.actif !== false) return 'inchange';
    u.motDePasse = hashPassword(motDePasse);
    u.role = 'admin';
    u.actif = true;
    u.aChanger = false;
    u.jv = (u.jv ?? 0) + 1;
    (d.journal ??= []).push({ at: now(), par: null, action: "mot de passe administrateur repris des réglages de l'hébergeur", cible: u.id });
    d.journal = d.journal.slice(-2000);
    return 'mot de passe repris';
  });
}
