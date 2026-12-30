// Compte administrateur de l'hébergeur : création, puis reprise du mot de passe après un oubli.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStore } from '../src/store.js';
import { assurerAdmin } from '../src/admin-initial.js';
import { verifyPassword } from '../src/auth.js';

test('admin créé, puis mot de passe repris des réglages, sans toucher aux autres comptes', async () => {
  process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'admin-initial-'));
  const store = await createStore({ demo: false });
  assert.equal(await assurerAdmin(store, '0101010101', 'ancien-mot-de-passe'), 'cree');
  assert.equal(await assurerAdmin(store, '0101010101', 'ancien-mot-de-passe'), 'inchange');
  await store.update((d) => { d.utilisateurs.push({ id: 'e1', role: 'eleve', prenom: 'Awa', nom: 'Koné', telephone: '0707070707', motDePasse: 'x', actif: true }); });
  const avant = store.data.utilisateurs.find((u) => u.telephone === '0101010101');
  const jv = avant.jv ?? 0;
  assert.equal(await assurerAdmin(store, '0101010101', 'nouveau-mot-de-passe'), 'mot de passe repris');
  const apres = store.data.utilisateurs.find((u) => u.telephone === '0101010101');
  assert.ok(verifyPassword('nouveau-mot-de-passe', apres.motDePasse));
  assert.ok(!verifyPassword('ancien-mot-de-passe', apres.motDePasse));
  assert.equal(apres.jv, jv + 1, 'les anciennes connexions sont coupées');
  assert.equal(apres.id, avant.id);
  assert.equal(store.data.utilisateurs.length, 2, 'l\'élève est gardé');
  assert.ok(store.data.journal.at(-1).action.includes('repris'));
  // Compte désactivé ou rôle retiré par erreur : rendu administrateur et actif.
  await store.update((d) => { const u = d.utilisateurs.find((x) => x.telephone === '0101010101'); u.actif = false; u.role = 'support'; });
  assert.equal(await assurerAdmin(store, '0101010101', 'nouveau-mot-de-passe'), 'mot de passe repris');
  const r = store.data.utilisateurs.find((u) => u.telephone === '0101010101');
  assert.equal(r.role, 'admin'); assert.equal(r.actif, true);
  await store.flush?.();
});
