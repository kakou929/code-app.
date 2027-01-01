// Données dans un fichier JSON (DATA_DIR/db.json) : écritures en série et atomiques, sauvegarde datée chaque jour.
// C'est le seul module à remplacer pour passer plus tard à PostgreSQL.
import { readFile, writeFile, rename, mkdir, readdir, unlink, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SEED_DIR = path.join(here, '..', 'data');

export const emptyDb = () => ({ utilisateurs: [], autoEcoles: [], demandes: [], progressions: {}, config: { telephoneAide: '2250788005332', emailAide: '', lienPaiement: '', prixFormule: 35000, fraisVisite: 21100, fraisPermis: 12500, formules: null, waveNumero: '', waveLien: '', orangeNumero: '' }, images: {}, commandes: [], inscriptionsPromo: [], compteurRecus: 0, journal: [], notifications: [], messages: [], attestations: [], compteurAttestations: 0, moniteurs: [], vehicules: [], notes: [], alertes: [], achatsStores: [], appareils: [], affiches: [], lecons: [] });

export async function createStore({ file, demo = false, dataDir = process.env.DATA_DIR } = {}) {
  const dbFile = file ?? path.join(dataDir ?? path.join(here, '..', 'donnees'), 'db.json');
  let data;
  if (existsSync(dbFile)) { const lu = JSON.parse(await readFile(dbFile, 'utf8')); data = { ...emptyDb(), ...lu, config: { ...emptyDb().config, ...(lu.config ?? {}) } }; }
  else {
    data = emptyDb();
    if (demo) data.autoEcoles = JSON.parse(await readFile(path.join(SEED_DIR, 'demo-auto-ecoles.json'), 'utf8'));
    if (demo) Object.assign(data, JSON.parse(await readFile(path.join(SEED_DIR, 'demo-parc.json'), 'utf8')));
  }

  let queue = Promise.resolve();
  async function persist() {
    await mkdir(path.dirname(dbFile), { recursive: true });
    const tmp = `${dbFile}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(data));
    await rename(tmp, dbFile);
  }
  if (!existsSync(dbFile)) await persist();

  async function sauvegarder(garder = 30) {
    await queue;
    const dir = path.join(path.dirname(dbFile), 'sauvegardes');
    await mkdir(dir, { recursive: true });
    const nom = `db-${new Date().toISOString().slice(0, 10)}.json`;
    await copyFile(dbFile, path.join(dir, nom));
    const f = (await readdir(dir)).filter((x) => /^db-\d{4}-\d{2}-\d{2}\.json$/.test(x)).sort();
    for (const x of f.slice(0, Math.max(0, f.length - garder))) await unlink(path.join(dir, x));
    return nom;
  }

  return {
    get data() { return data; },
    file: dbFile,
    /** Dossier des images des rubriques, à côté de la base. */
    imagesDir: path.join(path.dirname(dbFile), 'images'),
    sauvegarder,
    flush: () => queue,
    update(fn) {
      const run = queue.then(async () => {
        const r = await fn(data);
        await persist();
        return r;
      });
      queue = run.catch(() => {});
      return run;
    },
  };
}
