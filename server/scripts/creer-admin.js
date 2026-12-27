// Crée un compte administrateur : npm run creer-admin -- 0700000000 "mot de passe long"
import { createStore } from '../src/store.js';
import { hashPassword } from '../src/auth.js';
import { randomUUID } from 'node:crypto';
const [telephone, mdp] = process.argv.slice(2);
const t = (telephone ?? '').replace(/\D/g, '');
if (t.length !== 10 || !mdp || mdp.length < 10) {
  console.error('Usage : npm run creer-admin -- <téléphone à 10 chiffres> <mot de passe de 10 caractères ou plus>');
  process.exit(1);
}
const store = await createStore();
if (store.data.utilisateurs.some((u) => u.telephone === t)) { console.error('Ce numéro a déjà un compte.'); process.exit(1); }
await store.update((d) => { d.utilisateurs.push({ id: randomUUID(), role: 'admin', prenom: 'Admin', nom: 'Code', telephone: t, motDePasse: hashPassword(mdp), actif: true, creeLe: new Date().toISOString() }); });
console.log('Administrateur créé.');
